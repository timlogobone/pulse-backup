

# Dados Reais de Investimento por Região

## Visão Geral

Implementar a coleta de dados reais de investimento por estado/região das plataformas de anúncios (Meta e Google), eliminando as estimativas proporcionais e garantindo precisão nos relatórios.

---

## Análise das APIs

### Meta Ads Marketing API
A API de Insights do Meta suporta o breakdown `region` que retorna o investimento real por estado:

| Breakdown | Descrição |
|-----------|-----------|
| `region` | Estados brasileiros onde os anúncios foram exibidos |
| `country` | País (Brasil) |

**Métricas disponíveis por região:**
- `spend` - Gasto real
- `impressions` - Impressões
- `clicks` - Cliques
- `reach` - Alcance
- `actions` - Conversões

### Google Ads API
O Google Ads possui o recurso `geographic_view` que fornece métricas por localização:

| Campo | Descrição |
|-------|-----------|
| `geo_target_constant` | Código da região geográfica |
| `segments.geo_target_region` | Nome da região (estado) |
| `metrics.cost_micros` | Custo em micros (dividir por 1.000.000) |
| `metrics.impressions` | Impressões |
| `metrics.clicks` | Cliques |
| `metrics.conversions` | Conversões |

---

## Arquitetura da Solução

```text
┌────────────────────────┐      ┌────────────────────────┐
│  Meta Ads API          │      │  Google Ads API        │
│  (breakdown=region)    │      │  (geographic_view)     │
└──────────┬─────────────┘      └──────────┬─────────────┘
           │                               │
           ▼                               ▼
┌────────────────────────────────────────────────────────┐
│            Edge Functions (modificadas)                 │
│  sync-meta-ads  │  sync-google_ads                     │
│  → fetchRegionalInsights()                             │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│              ads_spend_by_region (nova tabela)          │
│  account_id | date | region (UF) | provider | spend    │
│  + impressions, clicks, reach, conversions             │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│              useRegionalAdsPerformance                  │
│  (busca dados reais da nova tabela)                    │
└────────────────────────────────────────────────────────┘
```

---

## 1. Nova Tabela: `ads_spend_by_region`

```sql
CREATE TABLE public.ads_spend_by_region (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  region TEXT NOT NULL, -- UF: SP, RJ, MG, etc.
  provider TEXT NOT NULL, -- 'meta_ads', 'google_ads', 'tiktok_ads'
  
  -- Métricas de investimento
  spend NUMERIC DEFAULT 0,
  impressions BIGINT DEFAULT 0,
  clicks BIGINT DEFAULT 0,
  reach BIGINT DEFAULT 0,
  conversions BIGINT DEFAULT 0,
  conversion_value NUMERIC DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  
  -- Índices compostos para queries eficientes
  UNIQUE(account_id, date, region, provider)
);

-- Índices para performance
CREATE INDEX idx_ads_spend_region_account_date 
  ON ads_spend_by_region(account_id, date);
CREATE INDEX idx_ads_spend_region_provider 
  ON ads_spend_by_region(account_id, provider);

-- RLS Policy
ALTER TABLE ads_spend_by_region ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their org's ads spend by region"
  ON ads_spend_by_region FOR SELECT
  USING (
    account_id IN (
      SELECT a.id FROM accounts a
      JOIN orgs o ON o.id = a.org_id
      JOIN org_users ou ON ou.org_id = o.id
      WHERE ou.user_id = auth.uid()
    )
  );
```

---

## 2. Modificações na Edge Function: `sync-meta-ads`

### Nova função para buscar dados regionais:

```typescript
// Fetch insights with region breakdown
async function fetchRegionalInsights(
  accessToken: string,
  adAccountId: string,
  startDate: string,
  endDate: string
): Promise<MetaRegionalInsight[]> {
  const formattedId = adAccountId.startsWith("act_") 
    ? adAccountId 
    : `act_${adAccountId}`;
    
  const url = new URL(`https://graph.facebook.com/v24.0/${formattedId}/insights`);
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set("fields", "date_start,spend,impressions,clicks,reach,actions,action_values");
  url.searchParams.set("time_increment", "1");
  url.searchParams.set("time_range", JSON.stringify({
    since: startDate,
    until: endDate,
  }));
  url.searchParams.set("level", "account");
  url.searchParams.set("breakdowns", "region"); // Breakdown por região
  url.searchParams.set("limit", "5000");
  
  const response = await fetch(url.toString());
  const data = await response.json();
  
  return data.data || [];
}
```

### Mapeamento de região Meta para UF:

```typescript
// Meta retorna nomes como "Sao Paulo, Brazil" ou "São Paulo"
const META_REGION_TO_UF: Record<string, string> = {
  "sao paulo": "SP",
  "são paulo": "SP",
  "rio de janeiro": "RJ",
  "minas gerais": "MG",
  "bahia": "BA",
  "parana": "PR",
  "paraná": "PR",
  "rio grande do sul": "RS",
  "santa catarina": "SC",
  "pernambuco": "PE",
  "ceara": "CE",
  "ceará": "CE",
  "goias": "GO",
  "goiás": "GO",
  "distrito federal": "DF",
  "espirito santo": "ES",
  "espírito santo": "ES",
  // ... todos os 27 estados
};

function normalizeMetaRegion(region: string): string | null {
  const normalized = region
    .toLowerCase()
    .replace(", brazil", "")
    .replace(", brasil", "")
    .trim();
  
  return META_REGION_TO_UF[normalized] || null;
}
```

---

## 3. Modificações na Edge Function: `sync-google_ads`

### Opção A: Via GA4 Data API (atual, sem Developer Token)

Se o Google Ads está linkado ao GA4, podemos buscar dados geográficos via GA4:

```typescript
async function fetchGoogleAdsRegionalDataViaGA4(
  accessToken: string,
  propertyId: string,
  startDate: string,
  endDate: string
) {
  const response = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: [
          { name: "date" },
          { name: "region" }, // Estado brasileiro
        ],
        metrics: [
          { name: "advertiserAdCost" }, // Custo do Google Ads
          { name: "advertiserAdClicks" },
          { name: "advertiserAdImpressions" },
          { name: "purchaseRevenue" },
          { name: "ecommercePurchases" },
        ],
        dimensionFilter: {
          andGroup: {
            expressions: [
              {
                filter: {
                  fieldName: "country",
                  stringFilter: { matchType: "EXACT", value: "Brazil" },
                },
              },
              {
                filter: {
                  fieldName: "sessionGoogleAdsAccountName",
                  stringFilter: { matchType: "FULL_REGEXP", value: ".+" },
                },
              },
            ],
          },
        },
      }),
    }
  );
  
  return response.json();
}
```

### Opção B: Google Ads API Direta (requer Developer Token - futuro)

Para usar a API direta do Google Ads, seria necessário um Developer Token aprovado:

```typescript
// Query GAQL para geographic_view
const query = `
  SELECT
    geographic_view.country_criterion_id,
    geographic_view.location_type,
    segments.date,
    segments.geo_target_region,
    metrics.cost_micros,
    metrics.impressions,
    metrics.clicks,
    metrics.conversions,
    metrics.conversions_value
  FROM geographic_view
  WHERE segments.date BETWEEN '${startDate}' AND '${endDate}'
    AND geographic_view.country_criterion_id = 2076  -- Brazil
`;
```

---

## 4. Atualização do Hook: `useRegionalAdsPerformance`

### Buscar dados reais da nova tabela:

```typescript
// Fetch real spend data by region
const { data: regionalSpendData, isLoading: spendLoading } = useQuery({
  queryKey: ["regional-spend", currentAccount?.id, startDate, endDate],
  queryFn: async () => {
    if (!currentAccount?.id) return [];
    
    const { data, error } = await supabase
      .from("ads_spend_by_region")
      .select("*")
      .eq("account_id", currentAccount.id)
      .gte("date", startDate.toISOString().split("T")[0])
      .lte("date", endDate.toISOString().split("T")[0]);
    
    if (error) throw error;
    return data || [];
  },
  enabled: !!currentAccount?.id,
});

// Aggregate by state and provider
const spendByState = useMemo(() => {
  const map = new Map<string, {
    meta: number;
    google: number;
    tiktok: number;
    total: number;
    impressions: number;
    clicks: number;
  }>();
  
  for (const row of regionalSpendData || []) {
    const state = row.region;
    if (!map.has(state)) {
      map.set(state, { meta: 0, google: 0, tiktok: 0, total: 0, impressions: 0, clicks: 0 });
    }
    const current = map.get(state)!;
    
    if (row.provider === "meta_ads") {
      current.meta += row.spend || 0;
    } else if (row.provider === "google_ads") {
      current.google += row.spend || 0;
    } else if (row.provider === "tiktok_ads") {
      current.tiktok += row.spend || 0;
    }
    
    current.total = current.meta + current.google + current.tiktok;
    current.impressions += row.impressions || 0;
    current.clicks += row.clicks || 0;
  }
  
  return map;
}, [regionalSpendData]);
```

---

## 5. Arquivos a Criar/Modificar

| Arquivo | Ação | Descrição |
|---------|------|-----------|
| `supabase/migrations/xxx_create_ads_spend_by_region.sql` | Criar | Nova tabela com índices e RLS |
| `supabase/functions/sync-meta-ads/index.ts` | Modificar | Adicionar `fetchRegionalInsights()` e salvar na nova tabela |
| `supabase/functions/sync-google_ads/index.ts` | Modificar | Adicionar busca regional via GA4 e salvar na nova tabela |
| `src/hooks/useRegionalAdsPerformance.ts` | Modificar | Buscar dados reais da `ads_spend_by_region` |
| `src/integrations/supabase/types.ts` | Auto-gerado | Tipos atualizados após migration |

---

## 6. Fluxo de Sincronização

```text
1. Usuário clica "Sincronizar" ou Cron dispara
          │
          ▼
2. sync-meta-ads / sync-google_ads executam
          │
          ├─── Busca dados NACIONAIS (como hoje) → kpi_daily
          │
          └─── Busca dados REGIONAIS (novo) → ads_spend_by_region
          │
          ▼
3. Dados salvos com granularidade diária + UF
          │
          ▼
4. useRegionalAdsPerformance agrega por período selecionado
          │
          ▼
5. Tabela mostra investimento REAL por estado
```

---

## Resultado Esperado

Após a implementação:

| UF | Vendas | Invest. Meta (real) | Invest. Google (real) | Invest. Total | ROAS |
|----|--------|---------------------|----------------------|---------------|------|
| SP | R$ 100.000 | R$ 8.540,23 | R$ 3.210,45 | R$ 11.750,68 | 8.51x |
| RJ | R$ 45.000 | R$ 4.120,89 | R$ 1.890,12 | R$ 6.011,01 | 7.49x |
| MG | R$ 32.000 | R$ 2.890,00 | R$ 980,50 | R$ 3.870,50 | 8.27x |

Os valores serão **dados reais** das plataformas, não estimativas.

---

## Considerações Técnicas

### Limitações conhecidas

1. **Meta Ads**: O breakdown `region` pode não ter 100% de cobertura para todas as impressões (algumas podem aparecer como "Unknown")

2. **Google Ads via GA4**: Requer que o Google Ads esteja linkado ao GA4. Se não estiver, não conseguiremos dados regionais

3. **TikTok Ads**: A API do TikTok também suporta breakdown geográfico, mas será implementado em fase futura

### Volume de dados

- Cada estado × cada dia × cada plataforma = 1 registro
- 27 estados × 90 dias × 2 plataformas = ~4.860 registros por trimestre
- Impacto mínimo no banco de dados

