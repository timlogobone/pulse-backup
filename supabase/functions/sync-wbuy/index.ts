import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Wbuy API can return fields in different formats depending on version
interface WbuyOrderRaw {
  [key: string]: unknown;
}

interface DailyAggregation {
  // Captured = ALL orders (paid + pending)
  revenue_captured: number;
  revenue_products_captured: number;
  shipping_captured: number;
  discount_captured: number;
  orders_captured: number;
  
  // Billed = Only PAID orders
  revenue_billed: number;
  revenue_products_billed: number;
  shipping_billed: number;
  discount_billed: number;
  orders_billed: number;
  orders_invoiced: number;
  
  // Product metrics
  products_count: number;        // Total products sold (sum of qtd)
  orders_with_coupon: number;    // Orders that have a coupon code
}

interface SyncProgress {
  current_page: number;
  total_orders: number;
  status_message: string;
}

// ===== RATE LIMIT CONTROL =====
// Wbuy API allows 100 requests per 60 seconds per credential
// We use 90 as a safety margin
const MAX_REQUESTS_PER_MINUTE = 90;
let requestCount = 0;
let lastResetTime = Date.now();

async function checkRateLimit(): Promise<void> {
  const now = Date.now();
  const timeSinceReset = now - lastResetTime;
  
  // If more than 60 seconds have passed, reset counter
  if (timeSinceReset >= 60000) {
    requestCount = 0;
    lastResetTime = now;
    return;
  }
  
  // If we're at the limit, wait for the remaining time + buffer
  if (requestCount >= MAX_REQUESTS_PER_MINUTE) {
    const waitTime = 60000 - timeSinceReset + 2000; // 60s - elapsed + 2s buffer
    console.log(`⏳ Rate limit reached (${requestCount} requests). Waiting ${Math.round(waitTime/1000)}s...`);
    await new Promise(resolve => setTimeout(resolve, waitTime));
    requestCount = 0;
    lastResetTime = Date.now();
  }
}

function incrementRequestCount(): void {
  requestCount++;
}
// ===== END RATE LIMIT CONTROL =====

// Helper to get field value regardless of case format
function getOrderField(order: WbuyOrderRaw, ...fieldNames: string[]): unknown {
  for (const field of fieldNames) {
    if (order[field] !== undefined) return order[field];
  }
  return undefined;
}

function getNumericField(order: WbuyOrderRaw, ...fieldNames: string[]): number {
  const value = getOrderField(order, ...fieldNames);
  if (value === null || value === undefined) return 0;
  
  // Se for um objeto, tentar extrair campo numérico comum (Wbuy pode retornar {valor: 123.45})
  if (typeof value === "object" && value !== null) {
    const obj = value as Record<string, unknown>;
    const numericValue = obj.valor ?? obj.value ?? obj.total ?? obj.amount;
    if (numericValue !== undefined) {
      const num = Number(numericValue);
      return isNaN(num) ? 0 : num;
    }
    return 0;
  }
  
  // Se for string, remover formatação BR (R$ 1.234,50 -> 1234.50)
  if (typeof value === "string") {
    const cleaned = value.replace(/[R$\s.]/g, "").replace(",", ".");
    const num = Number(cleaned);
    return isNaN(num) ? 0 : num;
  }
  
  const num = Number(value);
  return isNaN(num) ? 0 : num;
}

// Helper para converter strings/números Wbuy para número
// Suporta formato BR: "R$ 1.234,50" -> 1234.50 e "520" -> 520
function parseWbuyNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  
  // Se já for número, retorna diretamente
  if (typeof value === "number") {
    return isNaN(value) ? 0 : value;
  }
  
  // String formatada "R$ 1.234,50" ou "520" ou "22.75"
  if (typeof value === "string") {
    let str = value.trim();
    
    // Remove R$ e espaços
    str = str.replace(/[R$\s]/g, "");
    
    // Detecta formato brasileiro: usa vírgula como decimal
    // Ex: "1.234,50" -> pontos são milhares, vírgula é decimal
    if (str.includes(",")) {
      // Remove pontos de milhar e troca vírgula por ponto
      str = str.replace(/\./g, "").replace(",", ".");
    }
    // Se não tem vírgula mas tem ponto, assume formato US/internacional
    // Ex: "22.75" -> ponto é decimal (já correto)
    
    const num = parseFloat(str);
    return isNaN(num) ? 0 : num;
  }
  
  const num = Number(value);
  return isNaN(num) ? 0 : num;
}

// Interface para valores extraídos do pedido Wbuy
interface WbuyOrderValues {
  total: number;
  subtotal: number;
  frete: number;
  desconto: number;
}

// Função específica para extrair TODOS os valores monetários do objeto valor_total
// A API Wbuy retorna: { subtotal: "520", desconto: "0", frete: "22.75", total: "542.75" }
function extractWbuyOrderValues(order: WbuyOrderRaw): WbuyOrderValues {
  const valorTotal = order.valor_total;
  
  // Se valor_total é um objeto (formato mais comum na API Wbuy)
  if (valorTotal && typeof valorTotal === "object") {
    const obj = valorTotal as Record<string, unknown>;
    return {
      total: parseWbuyNumber(obj.total ?? obj.valor ?? obj.value),
      subtotal: parseWbuyNumber(obj.subtotal ?? obj.valor_produtos ?? obj.produtos),
      frete: parseWbuyNumber(obj.frete ?? obj.shipping ?? obj.valor_frete),
      desconto: parseWbuyNumber(obj.desconto ?? obj.discount ?? obj.valor_desconto),
    };
  }
  
  // Fallback: buscar campos separados no root do objeto
  return {
    total: parseWbuyNumber(order.valor_total ?? order.total ?? order.value),
    subtotal: parseWbuyNumber(order.valor_produtos ?? order.subtotal ?? order.produtos),
    frete: parseWbuyNumber(order.valor_frete ?? order.frete ?? order.shipping),
    desconto: parseWbuyNumber(order.valor_desconto ?? order.desconto ?? order.discount),
  };
}

function getStringField(order: WbuyOrderRaw, ...fieldNames: string[]): string {
  const value = getOrderField(order, ...fieldNames);
  return typeof value === "string" ? value : "";
}

// Extract status from Wbuy's nested status object
function getOrderStatus(order: WbuyOrderRaw): string {
  const statusField = order.status;
  
  // If status is an object (most common Wbuy format)
  if (statusField && typeof statusField === "object") {
    const statusObj = statusField as Record<string, unknown>;
    // Try to extract the status name from various possible fields
    const nome = statusObj.nome || statusObj.name || statusObj.descricao || statusObj.description || "";
    return typeof nome === "string" ? nome.toLowerCase().trim() : "";
  }
  
  // If it's a direct string
  if (typeof statusField === "string") {
    return statusField.toLowerCase().trim();
  }
  
  return "";
}

// Normalize status string: remove accents, extra spaces, lowercase
function normalizeStatus(status: string): string {
  return status
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remove accents
    .replace(/\s+/g, " "); // Normalize spaces
}

// Update sync progress in the database
async function updateSyncProgress(
  supabaseAdmin: SupabaseClient,
  accountId: string,
  progress: SyncProgress
): Promise<void> {
  await supabaseAdmin
    .from("account_integrations")
    .update({ sync_progress: progress } as Record<string, unknown>)
    .eq("account_id", accountId)
    .eq("provider", "wbuy");
}

// Fetch a single page with retry logic
async function fetchPageWithRetry(
  url: string,
  token: string,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): Promise<Response> {
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Check rate limit BEFORE making request
      await checkRateLimit();
      incrementRequestCount();
      
      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      
      if (response.ok) {
        return response;
      }
      
      // If it's a rate limit error, wait 60 seconds and retry
      if (response.status === 429) {
        console.log(`⚠️ Got 429 Too Many Requests. Waiting 65 seconds...`);
        await new Promise(resolve => setTimeout(resolve, 65000));
        requestCount = 0;
        lastResetTime = Date.now();
        lastError = new Error(`HTTP 429: Too Many Requests`);
        continue;
      }
      
      // If it's a server error, retry with backoff
      if (response.status >= 500) {
        const errorText = await response.text();
        lastError = new Error(`HTTP ${response.status}: ${errorText}`);
        console.log(`Attempt ${attempt}/${maxRetries} failed with ${response.status}, retrying...`);
      } else {
        // Client error (4xx except 429), don't retry
        const errorText = await response.text();
        throw new Error(`Wbuy API error: ${response.status} - ${errorText}`);
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Wbuy API error:")) {
        throw error; // Don't retry client errors
      }
      lastError = error instanceof Error ? error : new Error(String(error));
      console.log(`Attempt ${attempt}/${maxRetries} failed with network error, retrying...`);
    }
    
    if (attempt < maxRetries) {
      // Exponential backoff: 1s, 2s, 4s...
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      console.log(`Waiting ${delay}ms before retry...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError || new Error("Max retries exceeded");
}

// Fetch orders for a specific date range chunk (with pagination)
async function fetchWbuyOrdersForChunk(
  token: string,
  dateFrom: string,
  dateTo: string
): Promise<WbuyOrderRaw[]> {
  const chunkOrders: WbuyOrderRaw[] = [];
  let offset = 0;
  const pageSize = 100;
  
  while (true) {
    const url = new URL("https://sistema.sistemawbuy.com.br/api/v1/order/");
    url.searchParams.set("periodo_inicial", dateFrom);
    url.searchParams.set("periodo_final", dateTo);
    url.searchParams.set("limit", `${offset},${pageSize}`);
    
    // Fetch with automatic retry and rate limit handling
    const response = await fetchPageWithRetry(url.toString(), token);
    const data = await response.json();
    
    // Wbuy may return data in different structures
    const orders = data.data || data.pedidos || data.orders || data || [];
    
    if (!Array.isArray(orders) || orders.length === 0) {
      break;
    }
    
    chunkOrders.push(...orders);
    
    if (orders.length < pageSize) {
      break;
    }
    
    offset += pageSize;
    
    // Small delay between pages (rate limit is handled by checkRateLimit)
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  
  return chunkOrders;
}

// Main function: Fetch orders in 14-day chunks to overcome API limitations
async function fetchWbuyOrders(
  apiUser: string,
  apiPassword: string,
  dateFrom: string,
  dateTo: string,
  supabaseAdmin: SupabaseClient,
  accountId: string
): Promise<WbuyOrderRaw[]> {
  // Reset rate limit counter at start of sync
  requestCount = 0;
  lastResetTime = Date.now();
  
  const token = btoa(`${apiUser}:${apiPassword}`);
  const allOrders: WbuyOrderRaw[] = [];
  const chunkSizeDays = 14; // Fetch 2 weeks at a time to reduce API calls
  
  const startDate = new Date(dateFrom);
  const endDate = new Date(dateTo);
  
  // Calculate total number of chunks for progress
  const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const totalChunks = Math.ceil(totalDays / chunkSizeDays);
  let currentChunk = 0;
  
  console.log(`Starting Wbuy fetch from ${dateFrom} to ${dateTo} (${totalDays} days in ${totalChunks} chunks of ${chunkSizeDays} days)`);
  
  // Update initial progress
  await updateSyncProgress(supabaseAdmin, accountId, {
    current_page: 0,
    total_orders: 0,
    status_message: `Iniciando sincronização de ${totalDays} dias...`
  });
  
  let currentStart = new Date(startDate);
  
  // Track orders by date range for diagnostics
  const chunkStats: { range: string; orders: number }[] = [];
  
  while (currentStart <= endDate) {
    currentChunk++;
    
    // Calculate chunk end date (14 days from start, or endDate if sooner)
    const currentEnd = new Date(currentStart);
    currentEnd.setDate(currentEnd.getDate() + chunkSizeDays - 1);
    if (currentEnd > endDate) {
      currentEnd.setTime(endDate.getTime());
    }
    
    const chunkFrom = currentStart.toISOString().split("T")[0];
    const chunkTo = currentEnd.toISOString().split("T")[0];
    
    console.log(`\n=== Chunk ${currentChunk}/${totalChunks}: ${chunkFrom} to ${chunkTo} ===`);
    
    // Update progress
    await updateSyncProgress(supabaseAdmin, accountId, {
      current_page: currentChunk,
      total_orders: allOrders.length,
      status_message: `Buscando período ${currentChunk}/${totalChunks}: ${chunkFrom} a ${chunkTo} (${requestCount} req)`
    });
    
    // Fetch all orders for this chunk
    const chunkOrders = await fetchWbuyOrdersForChunk(token, chunkFrom, chunkTo);
    
    console.log(`Chunk ${currentChunk} fetched ${chunkOrders.length} orders (total requests: ${requestCount})`);
    chunkStats.push({ range: `${chunkFrom} to ${chunkTo}`, orders: chunkOrders.length });
    
    // Log first order of each chunk for debugging
    if (chunkOrders.length > 0 && currentChunk <= 3) {
      console.log(`First order date in chunk: ${chunkOrders[0].data || "unknown"}`);
    }
    
    allOrders.push(...chunkOrders);
    
    // Move to next chunk (day after current end)
    currentStart = new Date(currentEnd);
    currentStart.setDate(currentStart.getDate() + 1);
    
    // Small delay between chunks
    if (currentStart <= endDate) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  console.log(`\n=== FETCH SUMMARY ===`);
  console.log(`Total orders fetched: ${allOrders.length}`);
  console.log(`Total API requests: ${requestCount}`);
  console.log(`Date range: ${dateFrom} to ${dateTo}`);
  console.log(`Chunks processed: ${totalChunks}`);
  
  // Log chunk breakdown
  for (const stat of chunkStats) {
    console.log(`  ${stat.range}: ${stat.orders} orders`);
  }
  
  // Update final progress
  await updateSyncProgress(supabaseAdmin, accountId, {
    current_page: totalChunks,
    total_orders: allOrders.length,
    status_message: `Processando ${allOrders.length} pedidos...`
  });
  
  return allOrders;
}

function aggregateOrdersByDate(orders: WbuyOrderRaw[]): Map<string, DailyAggregation> {
  const aggregations = new Map<string, DailyAggregation>();
  let skippedNoDate = 0;
  let skippedInvalidDate = 0;
  let skippedStatus = 0;
  let processed = 0;

  // Status tracking for diagnostics
  const statusCounts = new Map<string, number>();

  for (const order of orders) {
    // Try multiple possible field names for date
    const dateRaw = getStringField(order, 
      "data_pedido", "dataPedido", "data", "created_at", "createdAt", 
      "data_criacao", "dataCriacao", "date", "data_compra", "dataCompra"
    );
    
    if (!dateRaw) {
      skippedNoDate++;
      if (skippedNoDate <= 3) {
        console.log("Order missing date. Keys:", Object.keys(order).slice(0, 10).join(", "));
      }
      continue;
    }

    // Extract date part (YYYY-MM-DD) - handle various formats
    let date = dateRaw.split(" ")[0].split("T")[0];
    
    // Handle DD/MM/YYYY format
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(date)) {
      const [day, month, year] = date.split("/");
      date = `${year}-${month}-${day}`;
    }
    
    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      skippedInvalidDate++;
      if (skippedInvalidDate <= 3) {
        console.log("Invalid date format:", dateRaw, "->", date);
      }
      continue;
    }

    if (!aggregations.has(date)) {
      aggregations.set(date, {
        // Captured = ALL orders
        revenue_captured: 0,
        revenue_products_captured: 0,
        shipping_captured: 0,
        discount_captured: 0,
        orders_captured: 0,
        // Billed = Only PAID orders
        revenue_billed: 0,
        revenue_products_billed: 0,
        shipping_billed: 0,
        discount_billed: 0,
        orders_billed: 0,
        orders_invoiced: 0,
        // Product metrics
        products_count: 0,
        orders_with_coupon: 0,
      });
    }

    const agg = aggregations.get(date)!;
    
    // Extract and normalize status
    const rawStatus = getOrderStatus(order);
    const status = normalizeStatus(rawStatus);
    
    // Track status counts for diagnostics
    statusCounts.set(rawStatus, (statusCounts.get(rawStatus) || 0) + 1);
    
    // Debug log for first few orders
    if (processed + skippedStatus < 5) {
      console.log("Order status:", rawStatus, "| Normalized:", status);
    }

    // Extract all values from the nested valor_total object
    const orderValues = extractWbuyOrderValues(order);
    const valorTotal = orderValues.total;
    const valorProdutos = orderValues.subtotal;
    const valorFrete = orderValues.frete;
    const valorDesconto = orderValues.desconto;

    // ===== STATUS CLASSIFICATION =====
    // CANCELLED statuses - identify but DO NOT skip (Wbuy counts ALL orders as "realizados")
    const cancelledKeywords = [
      "cancelado", "cancelled", "canceled", "estornado", "reembolsado", 
      "devolvido", "refunded", "chargeback", "fraude", "fraud"
    ];
    
    const isCancelled = cancelledKeywords.some(keyword => status.includes(normalizeStatus(keyword)));
    
    // Log cancelled orders but don't skip - they count as "captured/realizados"
    if (isCancelled && skippedStatus < 10) {
      console.log("⚠ Cancelled order (still counted as captured):", rawStatus);
    }
    if (isCancelled) {
      skippedStatus++; // Track for logging purposes only
    }
    
    // ===== ALL VALID ORDERS ARE CAPTURED =====
    // Count as "captured" regardless of payment status
    processed++;
    agg.orders_captured++;
    agg.revenue_captured += valorTotal;
    agg.revenue_products_captured += valorProdutos > 0 ? valorProdutos : valorTotal - valorFrete;
    agg.shipping_captured += valorFrete;
    agg.discount_captured += valorDesconto;
    
    // ===== PRODUCT COUNT =====
    // Sum quantity of all products in the order
    const produtos = (order.produtos || order.items || order.products || []) as Array<Record<string, unknown>>;
    const productsInOrder = produtos.reduce((sum, p) => {
      const qty = Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
      return sum + qty;
    }, 0);
    agg.products_count += productsInOrder > 0 ? productsInOrder : 1; // At least 1 product per order
    
    // ===== COUPON CHECK =====
    // Check if order has a coupon code
    const cupom = order.cupom as Record<string, unknown> | undefined;
    const hasCoupon = !!(cupom?.cupom || cupom?.codigo || cupom?.code || order.coupon_code || order.codigo_cupom);
    if (hasCoupon) {
      agg.orders_with_coupon++;
    }
    
    // ===== PAID STATUS LIST =====
    // Only count as "billed" if payment is confirmed
    const paidStatusKeywords = [
      // Concluded/Completed orders
      "concluido", "concluído", "pedido concluido", "pedido concluído",
      "completo", "complete", "completed", "finalizado",
      
      // Payment confirmed statuses
      "pago", "paid", "aprovado", "confirmado", 
      "pagamento efetuado", "pagamento aprovado", "pedido pago", "aprovado pelo gateway",
      "processing",
      
      // Anti-fraud approval
      "aprovado pelo antifraude", "aprovado antifraude", "antifraude aprovado",
      
      // Awaiting/production statuses (payment already confirmed)
      "aguardando faturamento", "aguardando producao", "aguardando produção",
      "aguardando envio", "aguardando separacao", "aguardando separação",
      
      // Post-payment statuses (still count as paid)
      "faturado", "enviado", "entregue", "shipped", "delivered",
      "nota fiscal emitida", "nf emitida",
      "em_separacao", "em separação", "separação", "em separacao",
      "em produção", "em producao", "producao", "produção",
      "em transporte", "saiu para entrega",
      "aguardando retirada", "pronto para envio", "pronto envio",
      
      // Partial refunds still count as sale
      "reembolso parcial", "reembolsado parcial",
      
      // Pickup/Expedition statuses (payment confirmed, awaiting pickup/shipping)
      "disponivel para retirada", "disponível para retirada",
      "em expedicao", "em expedição", "expedição", "expedicao"
    ];
    
    const isPaid = paidStatusKeywords.some(keyword => status.includes(normalizeStatus(keyword)));
    
    // Debug log for first 5 orders
    if (processed <= 5) {
      console.log(`Order #${processed}: Status="${rawStatus}" | isPaid=${isPaid} | Total=${valorTotal}`);
    }
    
    if (isPaid) {
      agg.orders_billed++;
      agg.revenue_billed += valorTotal;
      agg.revenue_products_billed += valorProdutos > 0 ? valorProdutos : valorTotal - valorFrete;
      agg.shipping_billed += valorFrete;
      agg.discount_billed += valorDesconto;
      
      const isInvoiced = [
        "faturado", "enviado", "entregue", "completed", "shipped", "delivered",
        "nota fiscal emitida", "nf emitida",
        "em transporte", "saiu para entrega",
        "concluido", "concluído", "pedido concluido", "pedido concluído"
      ].some(s => status.includes(normalizeStatus(s)));
      
      if (isInvoiced) {
        agg.orders_invoiced++;
      }
    }
  }

  // Calculate totals for summary
  let totalCaptured = 0;
  let totalBilled = 0;
  for (const agg of aggregations.values()) {
    totalCaptured += agg.orders_captured;
    totalBilled += agg.orders_billed;
  }

  console.log(`\n=== AGGREGATION SUMMARY ===`);
  console.log(`✓ Total orders captured (realizados): ${totalCaptured} across ${aggregations.size} days`);
  console.log(`✓ Total orders billed (contabilizados/pagos): ${totalBilled}`);
  console.log(`✓ Cancelled orders (included in captured): ${skippedStatus}`);
  console.log(`⊘ Skipped: ${skippedNoDate} no date, ${skippedInvalidDate} invalid date`);
  
  // Log top 10 status counts for diagnostics
  console.log(`\n=== STATUS BREAKDOWN (top 10) ===`);
  const sortedStatuses = [...statusCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  for (const [status, count] of sortedStatuses) {
    console.log(`  "${status}": ${count}`);
  }
  
  return aggregations;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  
  try {
    // Validate authorization
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase clients
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Service client for data operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Check if this is a service role call (from queue processor) or user call
    const token = authHeader.replace("Bearer ", "");
    const isServiceRoleCall = token === supabaseServiceKey;
    
    if (!isServiceRoleCall) {
      // User client for auth validation
      const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });

      // Validate user token
      const { data: userData, error: userError } = await supabaseUser.auth.getUser();
      if (userError || !userData?.user) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }
    // If it's a service role call, we trust it (internal system call)

    // Parse request body
    const body = await req.json().catch(() => ({}));
    const { account_id, date_from, date_to } = body;

    if (!account_id) {
      return new Response(
        JSON.stringify({ error: "account_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update integration status to syncing and clear previous progress
    await supabaseAdmin
      .from("account_integrations")
      .update({ 
        status: "syncing", 
        last_error: null,
        sync_progress: { current_page: 0, total_orders: 0, status_message: "Preparando sincronização..." }
      } as Record<string, unknown>)
      .eq("account_id", account_id)
      .eq("provider", "wbuy");

    // Fetch integration credentials
    const { data: integration, error: integrationError } = await supabaseAdmin
      .from("account_integrations")
      .select("*")
      .eq("account_id", account_id)
      .eq("provider", "wbuy")
      .maybeSingle();

    if (integrationError || !integration) {
      throw new Error("Wbuy integration not found");
    }

    const credentials = integration.credentials || {};
    const settings = integration.settings || {};
    
    if (!credentials.api_user || !credentials.api_password) {
      throw new Error("Wbuy API credentials not configured");
    }

    // Determine date range
    const syncFromDate = date_from || integration.sync_from_date || 
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const syncToDate = date_to || new Date().toISOString().split("T")[0];

    console.log(`Syncing Wbuy orders from ${syncFromDate} to ${syncToDate}`);

    // Fetch orders from Wbuy API (with progress updates and retry)
    const orders = await fetchWbuyOrders(
      credentials.api_user,
      credentials.api_password,
      syncFromDate,
      syncToDate,
      supabaseAdmin,
      account_id
    );

    console.log(`Fetched ${orders.length} orders from Wbuy`);

    // Aggregate by date
    const aggregations = aggregateOrdersByDate(orders);

    // Update progress for processing phase
    await updateSyncProgress(supabaseAdmin, account_id, {
      current_page: -1,
      total_orders: orders.length,
      status_message: `Salvando ${aggregations.size} dias de dados...`
    });

    // Prepare records for upsert
    const records: Record<string, unknown>[] = [];
    for (const [date, agg] of aggregations) {
      // Determine which revenue to use for display based on settings
      const revenueSource = settings.revenue_source || "total";

      // revenue = billed (paid orders only) - for backwards compatibility
      // revenue_captured = ALL orders (paid + pending)
      const revenueBilled = revenueSource === "products" ? agg.revenue_products_billed : agg.revenue_billed;
      const revenueCaptured = revenueSource === "products" ? agg.revenue_products_captured : agg.revenue_captured;

      records.push({
        account_id,
        date,
        // Billed data (paid orders) - backwards compatible with existing "revenue" column
        revenue: revenueBilled,
        revenue_products: agg.revenue_products_billed,
        shipping_cost: agg.shipping_billed,
        discount_amount: agg.discount_billed,
        orders_paid: agg.orders_billed,
        orders_invoiced: agg.orders_invoiced,
        
        // Captured data (ALL orders including pending and cancelled - "realizados")
        revenue_captured: revenueCaptured,
        revenue_products_captured: agg.revenue_products_captured,
        orders_captured: agg.orders_captured,
        
        // Product metrics
        products_count: agg.products_count,
        orders_with_coupon: agg.orders_with_coupon,
      });
    }

    // Upsert to kpi_daily
    if (records.length > 0) {
      const { error: upsertError } = await supabaseAdmin
        .from("kpi_daily")
        .upsert(records, { onConflict: "account_id,date" });

      if (upsertError) {
        throw new Error(`Failed to upsert KPI data: ${upsertError.message}`);
      }
    }

    // ===== SAVE INDIVIDUAL ORDERS FOR AUDITING =====
    const orderRecords: Record<string, unknown>[] = [];
    for (const order of orders) {
      const dateRaw = getStringField(order, 
        "data_pedido", "dataPedido", "data", "created_at", "createdAt", 
        "data_criacao", "dataCriacao", "date", "data_compra", "dataCompra"
      );
      if (!dateRaw) continue;

      const orderValues = extractWbuyOrderValues(order);
      const rawStatus = getOrderStatus(order);
      const status = normalizeStatus(rawStatus);
      const paidStatusKeywords = [
        "concluido", "concluído", "pedido concluido", "pedido concluído",
        "completo", "complete", "completed", "finalizado",
        "pago", "paid", "aprovado", "confirmado", 
        "pagamento efetuado", "pagamento aprovado", "pedido pago", "aprovado pelo gateway",
        "processing",
        "aprovado pelo antifraude", "aprovado antifraude", "antifraude aprovado",
        "aguardando faturamento", "aguardando producao", "aguardando produção",
        "aguardando envio", "aguardando separacao", "aguardando separação",
        "faturado", "enviado", "entregue", "shipped", "delivered",
        "nota fiscal emitida", "nf emitida",
        "em_separacao", "em separação", "separação", "em separacao",
        "em produção", "em producao", "producao", "produção",
        "em transporte", "saiu para entrega",
        "aguardando retirada", "pronto para envio", "pronto envio",
        "reembolso parcial", "reembolsado parcial",
        "disponivel para retirada", "disponível para retirada",
        "em expedicao", "em expedição", "expedição", "expedicao"
      ];
      const isPaid = paidStatusKeywords.some(keyword => status.includes(normalizeStatus(keyword)));

      const orderId = getStringField(order, "id", "pedido_id", "order_id", "codigo", "code");
      const orderNumber = getStringField(order, "numero", "number", "order_number", "numero_pedido");
      
      // Extract customer info from nested cliente object (Wbuy structure)
      const cliente = order.cliente as Record<string, unknown> || {};
      const customerName = (cliente.nome as string) || getStringField(order, "cliente_nome", "customer_name", "nome_cliente", "nome");
      const customerEmail = (cliente.email as string) || getStringField(order, "cliente_email", "customer_email", "email_cliente", "email");

      if (!orderId) continue;

      // Parse date to ISO format
      let orderDate = dateRaw;
      if (/^\d{2}\/\d{2}\/\d{4}/.test(dateRaw)) {
        const [day, month, yearTime] = dateRaw.split("/");
        const [year, time] = yearTime.split(" ");
        orderDate = `${year}-${month}-${day}${time ? `T${time}` : "T00:00:00"}`;
      }

      orderRecords.push({
        account_id,
        external_id: orderId,
        order_number: orderNumber || null,
        order_date: orderDate,
        status,
        status_raw: rawStatus || null,
        is_paid: isPaid,
        total: orderValues.total,
        subtotal: orderValues.subtotal,
        shipping: orderValues.frete,
        discount: orderValues.desconto,
        customer_name: customerName || null,
        customer_email: customerEmail || null,
        provider: "wbuy",
        raw_data: order,
      });
    }

    // Upsert individual orders
    if (orderRecords.length > 0) {
      console.log(`Saving ${orderRecords.length} individual orders...`);
      // Process in batches of 500 to avoid payload limits
      const batchSize = 500;
      for (let i = 0; i < orderRecords.length; i += batchSize) {
        const batch = orderRecords.slice(i, i + batchSize);
        const { error: orderUpsertError } = await supabaseAdmin
          .from("ecommerce_orders")
          .upsert(batch, { onConflict: "account_id,provider,external_id" });

        if (orderUpsertError) {
          console.error(`Failed to upsert orders batch ${i / batchSize + 1}:`, orderUpsertError.message);
        }
      }
      console.log(`✓ Individual orders saved successfully`);
    }

    const duration = Date.now() - startTime;

    // Update integration status and clear progress
    await supabaseAdmin
      .from("account_integrations")
      .update({
        status: "connected",
        last_sync_at: new Date().toISOString(),
        last_error: null,
        sync_progress: null,
      } as Record<string, unknown>)
      .eq("account_id", account_id)
      .eq("provider", "wbuy");

    // Log sync
    await supabaseAdmin.from("sync_logs").insert({
      account_id,
      provider: "wbuy",
      status: "success",
      records_synced: records.length,
      duration_ms: duration,
      date_range: { from: syncFromDate, to: syncToDate },
      triggered_by: "manual",
    });

    return new Response(
      JSON.stringify({
        success: true,
        records_synced: records.length,
        date_range: { from: syncFromDate, to: syncToDate },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Wbuy sync error:", errorMessage);

    // Try to update integration status
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

      const body = await req.clone().json().catch(() => ({}));
      const { account_id } = body;

      if (account_id) {
        await supabaseAdmin
          .from("account_integrations")
          .update({ 
            status: "error", 
            last_error: errorMessage,
            sync_progress: null,
          } as Record<string, unknown>)
          .eq("account_id", account_id)
          .eq("provider", "wbuy");

        await supabaseAdmin.from("sync_logs").insert({
          account_id,
          provider: "wbuy",
          status: "error",
          error_message: errorMessage,
          duration_ms: duration,
          triggered_by: "manual",
        });
      }
    } catch (e) {
      console.error("Failed to log error:", e);
    }

    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
