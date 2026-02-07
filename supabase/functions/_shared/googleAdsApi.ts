// Shared helpers for Google Ads API (Lovable Cloud functions)

export type GoogleAdsStreamResult = {
  segments?: {
    date?: string;
    geoTargetRegion?: string;
    geoTargetState?: string;
  };
  metrics?: {
    costMicros?: string;
    impressions?: string;
    clicks?: string;
    conversions?: string;
    conversionsValue?: string;
  };
  geographicView?: {
    countryCriterionId?: string;
    locationType?: string;
  };
};

export function sanitizeCustomerId(customerId: string): string {
  return (customerId || "").replace(/\D/g, "");
}

export function removeAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const STATE_NAME_TO_UF: Record<string, string> = {
  acre: "AC",
  alagoas: "AL",
  amapa: "AP",
  amazonas: "AM",
  bahia: "BA",
  ceara: "CE",
  "distrito federal": "DF",
  "espirito santo": "ES",
  goias: "GO",
  maranhao: "MA",
  "mato grosso": "MT",
  "mato grosso do sul": "MS",
  "minas gerais": "MG",
  para: "PA",
  paraiba: "PB",
  parana: "PR",
  pernambuco: "PE",
  piaui: "PI",
  "rio de janeiro": "RJ",
  "rio grande do norte": "RN",
  "rio grande do sul": "RS",
  rondonia: "RO",
  roraima: "RR",
  "santa catarina": "SC",
  "sao paulo": "SP",
  sergipe: "SE",
  tocantins: "TO",
};

export function normalizeGeoNameToUf(name: string | null | undefined): string | null {
  if (!name) return null;
  const normalized = removeAccents(name)
    .toLowerCase()
    .trim()
    .replace(/^state of /i, "")
    .replace(/ state$/i, "")
    .replace(/\s+\(state\)$/i, "")
    .trim();

  // UF already
  if (normalized.length === 2) return normalized.toUpperCase();

  return STATE_NAME_TO_UF[normalized] || null;
}

export async function googleAdsSearchStream(params: {
  accessToken: string;
  customerId: string;
  developerToken: string;
  query: string;
  loginCustomerId?: string;
}): Promise<GoogleAdsStreamResult[]> {
  const { accessToken, customerId, developerToken, query, loginCustomerId } = params;

  const url = `https://googleads.googleapis.com/v23/customers/${customerId}/googleAds:searchStream`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "developer-token": developerToken,
    "Content-Type": "application/json",
  };
  if (loginCustomerId) headers["login-customer-id"] = loginCustomerId;

  const resp = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ query }),
  });

  const text = await resp.text();
  if (!resp.ok) {
    throw new Error(`Google Ads API error ${resp.status}: ${text.substring(0, 500)}`);
  }

  // searchStream REST returns a JSON array of response chunks
  const chunks = JSON.parse(text);
  const results: GoogleAdsStreamResult[] = [];

  for (const chunk of Array.isArray(chunks) ? chunks : []) {
    if (Array.isArray(chunk?.results)) {
      results.push(...chunk.results);
    }
  }

  return results;
}

export async function googleAdsSearch(params: {
  accessToken: string;
  customerId: string;
  developerToken: string;
  query: string;
  pageSize?: number;
  loginCustomerId?: string;
}): Promise<any[]> {
  const { accessToken, customerId, developerToken, query, pageSize = 10000, loginCustomerId } = params;

  const url = `https://googleads.googleapis.com/v23/customers/${customerId}/googleAds:search`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "developer-token": developerToken,
    "Content-Type": "application/json",
  };
  if (loginCustomerId) headers["login-customer-id"] = loginCustomerId;

  const resp = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, page_size: pageSize }),
  });

  const text = await resp.text();
  if (!resp.ok) {
    throw new Error(`Google Ads API error ${resp.status}: ${text.substring(0, 500)}`);
  }

  const json = JSON.parse(text);
  return Array.isArray(json?.results) ? json.results : [];
}

export async function lookupGeoTargetConstantNames(params: {
  accessToken: string;
  customerId: string;
  developerToken: string;
  resourceNames: string[];
  loginCustomerId?: string;
}): Promise<Record<string, { name: string; countryCode?: string; targetType?: string }>> {
  const { accessToken, customerId, developerToken, resourceNames, loginCustomerId } = params;

  const out: Record<string, { name: string; countryCode?: string; targetType?: string }> = {};

  // Chunk to avoid huge WHERE IN
  const CHUNK = 200;
  for (let i = 0; i < resourceNames.length; i += CHUNK) {
    const batch = resourceNames.slice(i, i + CHUNK).filter(Boolean);
    if (batch.length === 0) continue;

    const inList = batch.map((s) => `'${s.replace(/'/g, "\\'")}'`).join(", ");
    const query = `
      SELECT
        geo_target_constant.resource_name,
        geo_target_constant.name,
        geo_target_constant.country_code,
        geo_target_constant.target_type
      FROM geo_target_constant
      WHERE geo_target_constant.resource_name IN (${inList})
    `;

    const results = await googleAdsSearch({
      accessToken,
      customerId,
      developerToken,
      query,
      pageSize: 10000,
      loginCustomerId,
    });

    for (const r of results) {
      const g = r?.geoTargetConstant;
      if (!g?.resourceName || !g?.name) continue;
      out[g.resourceName] = {
        name: g.name,
        countryCode: g.countryCode,
        targetType: g.targetType,
      };
    }
  }

  return out;
}
