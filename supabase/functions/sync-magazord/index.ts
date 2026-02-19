import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface SyncProgress {
  current_page: number;
  total_orders: number;
  status_message: string;
}

interface DailyAggregation {
  revenue_captured: number;
  revenue_products_captured: number;
  shipping_captured: number;
  discount_captured: number;
  orders_captured: number;
  revenue_billed: number;
  revenue_products_billed: number;
  shipping_billed: number;
  discount_billed: number;
  orders_billed: number;
  orders_invoiced: number;
  products_count: number;
  orders_with_coupon: number;
}

// Magazord paid statuses (normalized, no accents)
const PAID_STATUSES = new Set([
  "aprovado",
  "aprovado e integrado",
  "nota fiscal emitida",
  "transporte",
  "entregue",
  "concluido",
  "faturado",
  "pago",
  "enviado",
  "despachado",
  "credito e cadastro aprovados",
  "credito",
]);

const INVOICED_STATUSES = new Set([
  "nota fiscal emitida",
  "transporte",
  "entregue",
  "concluido",
  "faturado",
  "enviado",
  "despachado",
]);

function normalizeStatus(status: string): string {
  return status
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function isPaid(status: string): boolean {
  return PAID_STATUSES.has(normalizeStatus(status));
}

function isInvoiced(status: string): boolean {
  return INVOICED_STATUSES.has(normalizeStatus(status));
}

// Update sync progress
async function updateProgress(
  supabase: SupabaseClient,
  accountId: string,
  progress: SyncProgress
): Promise<void> {
  await supabase
    .from("account_integrations")
    .update({ sync_progress: progress } as Record<string, unknown>)
    .eq("account_id", accountId)
    .eq("provider", "magazord");
}

// Fetch with retry and backoff
async function fetchWithRetry(
  url: string,
  authHeader: string,
  maxRetries = 3
): Promise<Response> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      });

      if (response.ok) return response;

      if (response.status === 429) {
        console.log("Rate limited, waiting 30s...");
        await new Promise((r) => setTimeout(r, 30000));
        lastError = new Error("HTTP 429");
        continue;
      }

      if (response.status >= 500) {
        lastError = new Error(`HTTP ${response.status}`);
        console.log(`Server error ${response.status}, retrying...`);
      } else {
        const errorText = await response.text();
        throw new Error(`Magazord API error: ${response.status} - ${errorText.substring(0, 200)}`);
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Magazord API error:")) throw error;
      lastError = error instanceof Error ? error : new Error(String(error));
    }

    if (attempt < maxRetries) {
      const delay = 1000 * Math.pow(2, attempt - 1);
      await new Promise((r) => setTimeout(r, delay));
    }
  }

  throw lastError || new Error("Max retries exceeded");
}

// Fetch customer data from Magazord pessoa endpoint (with cache)
interface PessoaData {
  email: string;
  name: string;
  state: string;
  city: string;
}

const pessoaCache = new Map<string, PessoaData>();

async function fetchPessoaData(
  baseUrl: string,
  authHeader: string,
  pessoaId: string
): Promise<PessoaData> {
  const empty: PessoaData = { email: "", name: "", state: "", city: "" };
  if (!pessoaId || pessoaId === "undefined" || pessoaId === "null") return empty;
  
  const cached = pessoaCache.get(pessoaId);
  if (cached !== undefined) return cached;

  try {
    const url = `${baseUrl}/v2/site/pessoa/${pessoaId}`;
    const response = await fetchWithRetry(url, authHeader, 2);
    const raw = await response.json();
    // Magazord may wrap: {status, data: {...}} or return directly
    const data = (raw?.data && typeof raw.data === "object" && !Array.isArray(raw.data)) ? raw.data : raw;

    // Log first pessoa for debugging
    if (pessoaCache.size === 0) {
      console.log(`[PESSOA SAMPLE] Keys: ${Object.keys(data || {}).join(", ")}`);
      console.log(`[PESSOA SAMPLE] Data (600 chars): ${JSON.stringify(data).substring(0, 600)}`);
    }
    
    const email = String(
      data?.email || data?.pessoaEmail || data?.emailPrincipal || 
      data?.contato?.email || data?.emails?.[0]?.email || ""
    ).trim().toLowerCase();

    const name = String(data?.nome || data?.razaoSocial || data?.nomeFantasia || "").trim();

    // Address: try pessoaEndereco array first, then top-level fields
    const enderecos = data?.pessoaEndereco || data?.enderecos || data?.addresses || [];
    let state = "";
    let city = "";
    if (Array.isArray(enderecos) && enderecos.length > 0) {
      const addr = enderecos[0];
      state = String(addr?.estadoSigla || addr?.uf || addr?.estado || addr?.state || "").trim();
      city = String(addr?.cidade || addr?.city || addr?.municipio || "").trim();
    }
    // Fallback to top-level address fields
    if (!state) state = String(data?.uf || data?.estadoSigla || data?.estado || "").trim();
    if (!city) city = String(data?.cidade || data?.municipio || "").trim();
    
    const result: PessoaData = { email, name, state, city };
    pessoaCache.set(pessoaId, result);
    return result;
  } catch (e) {
    console.log(`[PESSOA] Failed to fetch data for pessoaId ${pessoaId}: ${(e as Error).message}`);
    pessoaCache.set(pessoaId, empty);
    return empty;
  }
}

// Order item type extracted from detail response
type OrderItem = { quantidade: number; nome: string; sku: string; categoria: string; preco: number; total: number };


// Fetch individual order details (coupon, address) with cache
const orderDetailCache = new Map<string, Record<string, unknown>>();

interface OrderDetail {
  items: OrderItem[];
  couponCode: string;
  hasCoupon: boolean;
  address: { state: string; city: string };
}

async function fetchOrderDetail(
  baseUrl: string,
  authHeader: string,
  orderId: string,
  _numericId?: string
): Promise<OrderDetail> {
  const defaultResult: OrderDetail = { items: [], couponCode: "", hasCoupon: false, address: { state: "", city: "" } };
  if (!orderId || orderId === "undefined") return defaultResult;

  const cached = orderDetailCache.get(orderId);
  if (cached) return cached as unknown as OrderDetail;

  try {
    const detailResponse = await fetchWithRetry(`${baseUrl}/v2/site/pedido/${orderId}`, authHeader, 2);
    const raw = await detailResponse.json();
    const data = (raw?.data && typeof raw.data === "object" && !Array.isArray(raw.data)) ? raw.data : raw;

    // Log first order detail for debugging
    if (orderDetailCache.size === 0) {
      console.log(`[ORDER DETAIL SAMPLE] Keys: ${Object.keys(data || {}).join(", ")}`);
    }

    // Extract items from arrayPedidoRastreio[].pedidoItem[]
    // Magazord nests product items inside the shipping/tracking array
    let items: OrderItem[] = [];
    const rastreios = data?.arrayPedidoRastreio;
    if (Array.isArray(rastreios)) {
      for (const rastreio of rastreios) {
        const pedidoItems = (rastreio as Record<string, unknown>)?.pedidoItem;
        if (Array.isArray(pedidoItems)) {
          for (const pi of pedidoItems) {
            const item = pi as Record<string, unknown>;
            items.push({
              quantidade: Number(item.quantidade ?? 1),
              nome: String(item.produtoNome || item.produtoTitulo || item.descricao || ""),
              sku: String(item.produtoDerivacaoCodigo || item.codigoPai || ""),
              categoria: String(item.marcaNome || item.categoria || ""),
              preco: Number(item.valorUnitario ?? 0),
              total: Number(item.valorItem ?? 0),
            });
          }
        }
      }
    }

    if (orderDetailCache.size === 0) {
      console.log(`[ORDER DETAIL] Items extracted from arrayPedidoRastreio: ${items.length}`);
      if (items.length > 0) {
        console.log(`[ORDER DETAIL] First item: ${JSON.stringify(items[0])}`);
      }
    }

    // Extract coupon
    const cupomCode = String(
      data?.cupomCodigo || data?.cuponCodigo || data?.cupomDescontoNome || data?.cupomDesconto || 
      data?.cupom?.codigo || data?.cupom?.nome || data?.coupon_code || data?.coupon || ""
    ).trim();

    const hasCoupon = !!cupomCode;

    // Extract address
    const state = String(
      data?.estadoSigla || data?.estadosigla || 
      data?.enderecoEntrega?.uf || data?.endereco?.uf || ""
    );
    const city = String(
      data?.cidadeNome || data?.cidade || 
      data?.enderecoEntrega?.cidade || data?.endereco?.cidade || ""
    );

    const result: OrderDetail = {
      items,
      couponCode: cupomCode,
      hasCoupon,
      address: { state, city },
    };

    orderDetailCache.set(orderId, result as unknown as Record<string, unknown>);
    return result;
  } catch (e) {
    console.log(`[ORDER DETAIL] Failed for order ${orderId}: ${(e as Error).message}`);
    return defaultResult;
  }
}

// Fetch orders from Magazord API with pagination
async function fetchMagazordOrders(
  baseUrl: string,
  authHeader: string,
  dateFrom: string,
  dateTo: string,
  supabase: SupabaseClient,
  accountId: string
): Promise<Record<string, unknown>[]> {
  const allOrders: Record<string, unknown>[] = [];
  let page = 1;
  const limit = 100;

  console.log(`Fetching Magazord orders from ${dateFrom} to ${dateTo}`);

  await updateProgress(supabase, accountId, {
    current_page: 0,
    total_orders: 0,
    status_message: `Iniciando busca de pedidos...`,
  });

  while (true) {
    // Build URL manually to avoid URLSearchParams encoding brackets
    const fetchUrl = `${baseUrl}/v2/site/pedido?dataHora[gte]=${dateFrom}&dataHora[lte]=${dateTo}&page=${page}&limit=${limit}`;

    console.log(`[PAGE ${page}] Fetching: ${fetchUrl}`);

    const response = await fetchWithRetry(fetchUrl, authHeader);
    const rawText = await response.text();

    console.log(`[PAGE ${page}] Response status: ${response.status}, content-type: ${response.headers.get("content-type")}`);
    console.log(`[PAGE ${page}] Raw response (first 500 chars): ${rawText.substring(0, 500)}`);

    let data: unknown;
    try {
      data = JSON.parse(rawText);
    } catch (_e) {
      console.error(`[PAGE ${page}] Failed to parse JSON response`);
      break;
    }

    if (data && typeof data === "object" && !Array.isArray(data)) {
      console.log(`[PAGE ${page}] Response keys: ${Object.keys(data as Record<string, unknown>).join(", ")}`);
      const d = data as Record<string, unknown>;
      if (d.total !== undefined) console.log(`[PAGE ${page}] total: ${d.total}`);
      if (d.totalPages !== undefined) console.log(`[PAGE ${page}] totalPages: ${d.totalPages}`);
    }

    const extractOrders = (d: unknown): Record<string, unknown>[] => {
      if (Array.isArray(d)) return d;
      if (!d || typeof d !== "object") return [];
      const obj = d as Record<string, unknown>;
      if (obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)) {
        const inner = obj.data as Record<string, unknown>;
        if (Array.isArray(inner.items)) return inner.items as Record<string, unknown>[];
        if (Array.isArray(inner.pedidos)) return inner.pedidos as Record<string, unknown>[];
        if (Array.isArray(inner.content)) return inner.content as Record<string, unknown>[];
        if (Array.isArray(inner.results)) return inner.results as Record<string, unknown>[];
      }
      if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[];
      if (Array.isArray(obj.items)) return obj.items as Record<string, unknown>[];
      if (Array.isArray(obj.pedidos)) return obj.pedidos as Record<string, unknown>[];
      if (Array.isArray(obj.content)) return obj.content as Record<string, unknown>[];
      if (Array.isArray(obj.results)) return obj.results as Record<string, unknown>[];
      return [];
    };

    const orders = extractOrders(data);
    console.log(`[PAGE ${page}] Parsed ${orders.length} orders from response`);

    if (orders.length === 0) break;

    if (page === 1 && orders.length > 0) {
      console.log(`[SAMPLE] First order keys: ${Object.keys(orders[0]).join(", ")}`);
      console.log(`[SAMPLE] First order (500 chars): ${JSON.stringify(orders[0]).substring(0, 500)}`);
    }

    // Filter by date range client-side
    let allAfterDateRange = true;
    const filtered = orders.filter((o) => {
      const dateRaw = String(
        o.dataHora || o.dataPedido || o.data_pedido || o.data || o.dataCriacao || o.created_at || ""
      );
      const dateStr = dateRaw.split("T")[0].split(" ")[0];
      if (dateStr <= dateTo) allAfterDateRange = false;
      return dateStr >= dateFrom && dateStr <= dateTo;
    });

    console.log(`[PAGE ${page}] After date filter: ${filtered.length} of ${orders.length}`);
    allOrders.push(...filtered);

    await updateProgress(supabase, accountId, {
      current_page: page,
      total_orders: allOrders.length,
      status_message: `Página ${page}: ${allOrders.length} pedidos encontrados`,
    });

    if (orders.length < limit) break;
    if (allAfterDateRange && allOrders.length > 0) {
      console.log(`[PAGE ${page}] All orders after ${dateTo}, stopping pagination`);
      break;
    }

    page++;
    await new Promise((r) => setTimeout(r, 300));
  }

  console.log(`Total orders fetched: ${allOrders.length}`);
  return allOrders;
}

// Extract order date string (YYYY-MM-DD)
function extractDate(order: Record<string, unknown>): string | null {
  const raw = String(
    order.dataHora || order.dataPedido || order.data_pedido || order.data || order.dataCriacao || order.created_at || ""
  );
  if (!raw) return null;

  let date = raw.split("T")[0].split(" ")[0];

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(date)) {
    const [d, m, y] = date.split("/");
    date = `${y}-${m}-${d}`;
  }

  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

function num(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return isNaN(value) ? 0 : value;
  if (typeof value === "string") {
    let s = value.replace(/[R$\s]/g, "");
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return num(obj.total ?? obj.valor ?? obj.value ?? 0);
  }
  return 0;
}

// Extract values from order
function extractValues(order: Record<string, unknown>) {
  const vt = order.valorTotal || order.valor_total;
  if (vt && typeof vt === "object") {
    const obj = vt as Record<string, unknown>;
    return {
      total: num(obj.total ?? obj.valor),
      subtotal: num(obj.subtotal ?? obj.valorProdutos ?? obj.valor_produtos),
      shipping: num(obj.frete ?? obj.shipping ?? obj.valorFrete),
      discount: num(obj.desconto ?? obj.discount ?? obj.valorDesconto),
    };
  }

  return {
    total: num(order.valorTotal ?? order.valor_total ?? order.total ?? order.valor),
    subtotal: num(order.valorProduto ?? order.valorProdutos ?? order.valor_produtos ?? order.subtotal),
    shipping: num(order.valorFrete ?? order.valor_frete ?? order.frete ?? order.shipping),
    discount: num(order.valorDesconto ?? order.valor_desconto ?? order.desconto ?? order.discount),
  };
}

function extractStatus(order: Record<string, unknown>): string {
  const s = order.pedidoSituacaoDescricao || order.situacaoNome || order.situacao || order.status || order.situacaoPedido;
  if (!s) return "";
  if (typeof s === "string") return s;
  if (typeof s === "object") {
    const obj = s as Record<string, unknown>;
    return String(obj.nome || obj.descricao || obj.name || obj.description || "");
  }
  return String(s);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  console.log("=== SYNC-MAGAZORD STARTED ===");

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const isServiceRole = authHeader.includes(SUPABASE_SERVICE_ROLE_KEY);

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    let supabaseClient: SupabaseClient;
    if (isServiceRole) {
      supabaseClient = supabaseAdmin;
    } else {
      supabaseClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(
        authHeader.replace("Bearer ", "")
      );
      if (claimsError || !claimsData?.claims) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: corsHeaders,
        });
      }
    }

    const body = await req.json();
    const accountId = body.account_id || body.accountId;
    const dateFrom = body.date_from || body.dateFrom;
    const dateTo = body.date_to || body.dateTo;
    const triggeredBy = body.triggeredBy || "manual";

    if (!accountId) {
      throw new Error("account_id is required");
    }

    console.log(`Account: ${accountId}, Range: ${dateFrom} to ${dateTo}, By: ${triggeredBy}`);

    // Get integration credentials
    const { data: integration, error: intError } = await supabaseAdmin
      .from("account_integrations")
      .select("credentials, settings, status")
      .eq("account_id", accountId)
      .eq("provider", "magazord")
      .single();

    if (intError || !integration) {
      throw new Error("Magazord integration not found for this account");
    }

    const creds = integration.credentials as Record<string, string>;
    const settings = integration.settings as Record<string, string>;

    if (!creds?.api_user || !creds?.api_password) {
      throw new Error("Magazord API credentials not configured");
    }
    if (!settings?.store_url) {
      throw new Error("Magazord store URL not configured");
    }

    const mgzAuth = `Basic ${btoa(`${creds.api_user}:${creds.api_password}`)}`;
    const baseUrl = settings.store_url.replace(/\/+$/, "");
    const revenueSource = settings.revenue_source || "total";
    const ordersSource = settings.orders_source || "paid";

    // Update status to syncing
    await supabaseAdmin
      .from("account_integrations")
      .update({ status: "syncing", updated_at: new Date().toISOString() })
      .eq("account_id", accountId)
      .eq("provider", "magazord");

    // Determine date range
    const effectiveDateFrom = dateFrom || new Date(Date.now() - 3 * 86400000).toISOString().split("T")[0];
    const effectiveDateTo = dateTo || new Date().toISOString().split("T")[0];

    // Fetch orders (list endpoint)
    const orders = await fetchMagazordOrders(
      baseUrl,
      mgzAuth,
      effectiveDateFrom,
      effectiveDateTo,
      supabaseAdmin,
      accountId
    );

    // Aggregate by date
    const aggregations = new Map<string, DailyAggregation>();
    let upsertedOrders = 0;
    let upsertErrors = 0;

    // Log first order for debugging
    if (orders.length > 0) {
      const first = orders[0];
      console.log(`[DEBUG] First order keys: ${Object.keys(first).join(", ")}`);
      console.log(`[DEBUG] First order sample: ${JSON.stringify(first).substring(0, 800)}`);
      console.log(`[DEBUG] extractDate: ${extractDate(first)}, extractStatus: ${extractStatus(first)}`);
      const v = extractValues(first);
      console.log(`[DEBUG] extractValues: total=${v.total}, subtotal=${v.subtotal}, shipping=${v.shipping}, discount=${v.discount}`);
    }

    // Fetch order details in parallel batches for items/coupon/address enrichment
    console.log(`[DETAIL] Fetching details for ${orders.length} orders...`);
    await updateProgress(supabaseAdmin, accountId, {
      current_page: 0,
      total_orders: orders.length,
      status_message: `Enriquecendo ${orders.length} pedidos com detalhes...`,
    });

    const DETAIL_BATCH_SIZE = 5;
    const orderDetails = new Map<string, OrderDetail>();
    
    for (let i = 0; i < orders.length; i += DETAIL_BATCH_SIZE) {
      const batch = orders.slice(i, i + DETAIL_BATCH_SIZE);
      const detailPromises = batch.map(async (order) => {
        const orderId = String(order.id || "");
        // Use numeric 'id' for /itens endpoint, 'codigo' for /pedido detail
        const codigoForDetail = String(order.codigo || order.codigoPedido || orderId);
        if (!codigoForDetail && !orderId) return;
        const detail = await fetchOrderDetail(baseUrl, mgzAuth, codigoForDetail, orderId);
        orderDetails.set(orderId || codigoForDetail, detail);
      });
      await Promise.all(detailPromises);
      
      if (i % 20 === 0 && i > 0) {
        await updateProgress(supabaseAdmin, accountId, {
          current_page: 0,
          total_orders: orders.length,
          status_message: `Detalhes: ${i}/${orders.length} pedidos processados`,
        });
      }
      // Small delay between batches to avoid rate limiting
      await new Promise((r) => setTimeout(r, 200));
    }

    console.log(`[DETAIL] Fetched details for ${orderDetails.size} orders`);

    for (const order of orders) {
      const date = extractDate(order);
      if (!date) continue;

      const status = extractStatus(order);
      const values = extractValues(order);
      const paid = isPaid(status);
      const invoiced = isInvoiced(status);

      const externalId = String(order.id || order.codigo || order.codigoPedido || order.pedidoId || "");
      
      // Get enriched detail data
      const detail = orderDetails.get(externalId);
      
      if (externalId) {
        // revenue_products = total - shipping (not subtotal/valorProduto)
        const revenueProducts = Math.max(0, values.total - values.shipping);
        
        // Resolve customer data from pessoa endpoint
        let customerEmail = String(order.pessoaEmail || order.emailCliente || order.customer_email || "").trim();
        let customerName = String(order.pessoaNome || order.nomeCliente || order.customer_name || "").trim();
        let pessoaState = "";
        let pessoaCity = "";
        
        const pessoaId = String(order.pessoaId || order.pessoa_id || "");
        if (pessoaId && pessoaId !== "undefined" && pessoaId !== "null") {
          const pessoa = await fetchPessoaData(baseUrl, mgzAuth, pessoaId);
          if (!customerEmail && pessoa.email) customerEmail = pessoa.email;
          if (!customerName && pessoa.name) customerName = pessoa.name;
          pessoaState = pessoa.state;
          pessoaCity = pessoa.city;
        }

        // Enrich raw_data with detail info + pessoa data for frontend consumption
        const enrichedRawData = { ...(order as Record<string, unknown>) };
        
        // Pessoa address has priority (most reliable source)
        if (pessoaState) enrichedRawData._enderecoUf = pessoaState;
        if (pessoaCity) enrichedRawData._enderecoCidade = pessoaCity;
        
        if (detail) {
          if (detail.items.length > 0) {
            enrichedRawData._items = detail.items;
          }
          if (detail.couponCode) {
            enrichedRawData._cupomCodigo = detail.couponCode;
          }
          // hasCoupon only when there's an actual coupon code
          enrichedRawData._hasCoupon = !!detail.couponCode;
          // Fallback address from order detail if pessoa didn't have it
          if (!pessoaState && detail.address.state) {
            enrichedRawData._enderecoUf = detail.address.state;
          }
          if (!pessoaCity && detail.address.city) {
            enrichedRawData._enderecoCidade = detail.address.city;
          }
        } else {
          // No detail available, check list-level coupon code fields
          const listCupom = String(order.cupomCodigo || order.cuponCodigo || order.cupomDescontoNome || "").trim();
          enrichedRawData._hasCoupon = !!listCupom;
          if (listCupom) enrichedRawData._cupomCodigo = listCupom;
        }
        
        const { error: orderErr } = await supabaseAdmin
          .from("ecommerce_orders")
          .upsert(
            {
              account_id: accountId,
              external_id: externalId,
              provider: "magazord",
              order_number: String(order.codigo || order.numeroPedido || order.numero || order.order_number || externalId),
              order_date: date,
              status: normalizeStatus(status),
              status_raw: status,
              is_paid: paid,
              total: values.total,
              subtotal: revenueProducts, // Store as total - shipping (net product value)
              shipping: values.shipping,
              discount: values.discount,
              customer_name: customerName,
              customer_email: customerEmail,
              raw_data: enrichedRawData as unknown as Record<string, unknown>,
            },
            { onConflict: "account_id,provider,external_id" }
          );

        if (orderErr) {
          upsertErrors++;
          if (upsertErrors <= 3) {
            console.error(`[UPSERT ERROR] order ${externalId}: ${orderErr.message} | code: ${orderErr.code}`);
          }
        } else {
          upsertedOrders++;
        }
      }

      // Aggregate
      if (!aggregations.has(date)) {
        aggregations.set(date, {
          revenue_captured: 0, revenue_products_captured: 0, shipping_captured: 0, discount_captured: 0, orders_captured: 0,
          revenue_billed: 0, revenue_products_billed: 0, shipping_billed: 0, discount_billed: 0, orders_billed: 0, orders_invoiced: 0,
          products_count: 0, orders_with_coupon: 0,
        });
      }

      const agg = aggregations.get(date)!;
      // revenue_products = total - shipping (matches Magazord dashboard definition)
      const revenueProductsCalc = Math.max(0, values.total - values.shipping);

      // Captured = ALL orders (including cancelled) to match Magazord dashboard
      agg.orders_captured++;
      agg.revenue_captured += values.total;
      agg.revenue_products_captured += revenueProductsCalc;
      agg.shipping_captured += values.shipping;
      agg.discount_captured += values.discount;

      // Billed
      if (paid) {
        agg.orders_billed++;
        agg.revenue_billed += values.total;
        agg.revenue_products_billed += revenueProductsCalc;
        agg.shipping_billed += values.shipping;
        agg.discount_billed += values.discount;
      }
      if (invoiced) agg.orders_invoiced++;

      // Products count from detail endpoint
      if (detail && detail.items.length > 0) {
        for (const item of detail.items) {
          agg.products_count += item.quantidade || 1;
        }
      }

      // Coupon detection: only when there's an actual coupon code
      const orderHasCoupon = detail ? !!detail.couponCode : !!(String(order.cupomCodigo || order.cuponCodigo || order.cupomDescontoNome || "").trim());
      if (orderHasCoupon) {
        agg.orders_with_coupon++;
      }
    }

    // Upsert kpi_daily
    for (const [date, agg] of aggregations) {
      const kpi: Record<string, unknown> = {
        account_id: accountId,
        date,
        revenue: revenueSource === "products" ? agg.revenue_products_billed : agg.revenue_billed,
        revenue_captured: revenueSource === "products" ? agg.revenue_products_captured : agg.revenue_captured,
        revenue_products: agg.revenue_products_billed,
        revenue_products_captured: agg.revenue_products_captured,
        orders_paid: agg.orders_billed,
        orders_captured: agg.orders_captured,
        orders_invoiced: agg.orders_invoiced,
        shipping_cost: agg.shipping_billed,
        discount_amount: agg.discount_billed,
        products_count: agg.products_count,
        orders_with_coupon: agg.orders_with_coupon,
      };

      await supabaseAdmin
        .from("kpi_daily")
        .upsert(kpi, { onConflict: "account_id,date" });
    }

    // Update integration status
    await supabaseAdmin
      .from("account_integrations")
      .update({
        status: "connected",
        last_sync_at: new Date().toISOString(),
        last_error: null,
        sync_progress: null,
        updated_at: new Date().toISOString(),
      })
      .eq("account_id", accountId)
      .eq("provider", "magazord");

    const duration = Date.now() - startTime;

    // Log sync
    await supabaseAdmin.from("sync_logs").insert({
      account_id: accountId,
      provider: "magazord",
      status: "success",
      records_synced: upsertedOrders,
      triggered_by: triggeredBy,
      date_range: { from: effectiveDateFrom, to: effectiveDateTo },
      duration_ms: duration,
    });

    console.log(`=== SYNC-MAGAZORD COMPLETED: ${upsertedOrders} orders in ${duration}ms ===`);

    return new Response(
      JSON.stringify({
        success: true,
        records_synced: upsertedOrders,
        days_aggregated: aggregations.size,
        duration_ms: duration,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("SYNC-MAGAZORD ERROR:", errorMessage);

    try {
      const body = await req.clone().json().catch(() => ({}));
      const accountId = body.account_id || body.accountId;
      if (accountId) {
        const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
        await supabaseAdmin
          .from("account_integrations")
          .update({
            status: "error",
            last_error: errorMessage,
            sync_progress: null,
            updated_at: new Date().toISOString(),
          })
          .eq("account_id", accountId)
          .eq("provider", "magazord");

        await supabaseAdmin.from("sync_logs").insert({
          account_id: accountId,
          provider: "magazord",
          status: "error",
          error_message: errorMessage,
          triggered_by: "manual",
          duration_ms: Date.now() - startTime,
        });
      }
    } catch (e) {
      console.error("Failed to update error status:", e);
    }

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
