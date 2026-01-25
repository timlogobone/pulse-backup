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
  revenue_total: number;
  revenue_products: number;
  shipping_cost: number;
  discount_amount: number;
  orders_captured: number;
  orders_invoiced: number;
}

interface SyncProgress {
  current_page: number;
  total_orders: number;
  status_message: string;
}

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

// Função específica para extrair valores monetários da estrutura Wbuy
function getWbuyMonetaryValue(order: WbuyOrderRaw, primaryField: string, ...fallbackFields: string[]): number {
  const allFields = [primaryField, ...fallbackFields];
  
  for (const fieldName of allFields) {
    const value = order[fieldName];
    if (value === undefined || value === null) continue;
    
    // Objeto com campo valor/value (estrutura comum Wbuy)
    if (typeof value === "object") {
      const obj = value as Record<string, unknown>;
      const numVal = obj.valor ?? obj.value ?? obj.total ?? obj.amount;
      if (numVal !== undefined) {
        const num = parseFloat(String(numVal));
        if (!isNaN(num)) return num;
      }
      continue;
    }
    
    // String formatada "R$ 1.234,50"
    if (typeof value === "string") {
      const cleaned = value.replace(/[^\d,.-]/g, "").replace(",", ".");
      const num = parseFloat(cleaned);
      if (!isNaN(num)) return num;
      continue;
    }
    
    // Número direto
    const num = Number(value);
    if (!isNaN(num)) return num;
  }
  
  return 0;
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
    return typeof nome === "string" ? nome.toLowerCase() : "";
  }
  
  // If it's a direct string
  if (typeof statusField === "string") {
    return statusField.toLowerCase();
  }
  
  return "";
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
      
      // If it's a rate limit or server error, retry
      if (response.status === 429 || response.status >= 500) {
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

async function fetchWbuyOrders(
  apiUser: string,
  apiPassword: string,
  dateFrom: string,
  dateTo: string,
  supabaseAdmin: SupabaseClient,
  accountId: string
): Promise<WbuyOrderRaw[]> {
  const token = btoa(`${apiUser}:${apiPassword}`);
  const allOrders: WbuyOrderRaw[] = [];
  let offset = 0;
  const pageSize = 100;
  let pageNumber = 1;
  
  console.log(`Starting Wbuy fetch from ${dateFrom} to ${dateTo}`);
  
  // Update initial progress
  await updateSyncProgress(supabaseAdmin, accountId, {
    current_page: 1,
    total_orders: 0,
    status_message: "Iniciando sincronização..."
  });
  
  while (true) {
    const url = new URL("https://sistema.sistemawbuy.com.br/api/v1/order/");
    url.searchParams.set("periodo_inicial", dateFrom);
    url.searchParams.set("periodo_final", dateTo);
    url.searchParams.set("limit", `${offset},${pageSize}`);
    
    console.log(`Fetching page ${pageNumber} (offset: ${offset})`);
    
    // Update progress before fetching
    await updateSyncProgress(supabaseAdmin, accountId, {
      current_page: pageNumber,
      total_orders: allOrders.length,
      status_message: `Buscando página ${pageNumber}...`
    });
    
    // Fetch with automatic retry
    const response = await fetchPageWithRetry(url.toString(), token);
    const data = await response.json();
    
    // Wbuy may return data in different structures
    const orders = data.data || data.pedidos || data.orders || data || [];
    
    if (!Array.isArray(orders) || orders.length === 0) {
      console.log(`No more orders found at offset ${offset}`);
      break;
    }
    
    // Log first order structure only on first page
    if (offset === 0 && orders.length > 0) {
      console.log("First order keys:", Object.keys(orders[0]).join(", "));
      console.log("First order sample:", JSON.stringify(orders[0]).substring(0, 800));
    }
    
    allOrders.push(...orders);
    console.log(`Page ${pageNumber}: fetched ${orders.length} orders (total: ${allOrders.length})`);
    
    // Update progress after fetching
    await updateSyncProgress(supabaseAdmin, accountId, {
      current_page: pageNumber,
      total_orders: allOrders.length,
      status_message: `Página ${pageNumber} concluída - ${allOrders.length} pedidos encontrados`
    });
    
    if (orders.length < pageSize) {
      console.log("Last page reached (fewer than pageSize orders)");
      break;
    }
    
    offset += pageSize;
    pageNumber++;
    
    // Respect rate limit: ~100 req/min = wait 650ms between requests
    await new Promise(resolve => setTimeout(resolve, 650));
  }
  
  console.log(`Total orders fetched: ${allOrders.length}`);
  
  // Update final progress
  await updateSyncProgress(supabaseAdmin, accountId, {
    current_page: pageNumber,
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
        revenue_total: 0,
        revenue_products: 0,
        shipping_cost: 0,
        discount_amount: 0,
        orders_captured: 0,
        orders_invoiced: 0,
      });
    }

    const agg = aggregations.get(date)!;
    
    // Extract status from nested object structure
    const status = getOrderStatus(order);
    
    // Debug log for first few orders
    if (processed + skippedStatus < 5) {
      console.log("Order status extracted:", status, "| Raw status:", JSON.stringify(order.status).substring(0, 150));
    }

    // Get values using Wbuy-specific monetary extraction
    const valorTotal = getWbuyMonetaryValue(order, "valor_total", "valorTotal", "total", "value", "valor");
    const valorProdutos = getWbuyMonetaryValue(order, "valor_produtos", "valorProdutos", "subtotal", "produtos", "valor_itens");
    const valorFrete = getWbuyMonetaryValue(order, "valor_frete", "valorFrete", "frete", "shipping", "valor_envio");
    const valorDesconto = getWbuyMonetaryValue(order, "valor_desconto", "valorDesconto", "desconto", "discount");

    // Count orders by status - include all Portuguese Wbuy-specific status names that indicate payment
    const isPaid = [
      // Payment confirmed statuses
      "pago", "paid", "aprovado", "confirmado", 
      "pagamento efetuado", "pagamento aprovado", "pedido pago", "aprovado pelo gateway",
      "completed", "processing",
      // Post-payment statuses (still count as paid)
      "faturado", "enviado", "entregue", "shipped", "delivered",
      "nota fiscal emitida", "nf emitida",
      "em_separacao", "em separação", "separação",
      "em produção", "em producao",
      "em transporte", "saiu para entrega",
      "aguardando retirada", "pronto para envio"
    ].some(s => status.includes(s));

    // Debug log for first few paid orders to verify value extraction
    if (processed < 3 && isPaid) {
      console.log(`Order #${processed + 1} values - total: ${valorTotal}, produtos: ${valorProdutos}, frete: ${valorFrete}, desconto: ${valorDesconto}`);
      console.log(`Raw valor_total type: ${typeof order.valor_total}, value:`, JSON.stringify(order.valor_total).substring(0, 150));
    }
    
    const isInvoiced = [
      "faturado", "enviado", "entregue", "completed", "shipped", "delivered",
      "nota fiscal emitida", "nf emitida",
      "em transporte", "saiu para entrega"
    ].some(s => status.includes(s));

    if (isPaid) {
      processed++;
      agg.orders_captured++;
      agg.revenue_total += valorTotal;
      agg.revenue_products += valorProdutos > 0 ? valorProdutos : valorTotal - valorFrete;
      agg.shipping_cost += valorFrete;
      agg.discount_amount += valorDesconto;
      
      if (isInvoiced) {
        agg.orders_invoiced++;
      }
    } else {
      skippedStatus++;
      if (skippedStatus <= 5) {
        console.log("Skipped order with status:", status);
      }
    }
  }

  console.log(`Aggregation: ${processed} paid orders across ${aggregations.size} days`);
  console.log(`Skipped: ${skippedNoDate} no date, ${skippedInvalidDate} invalid date, ${skippedStatus} unpaid status`);
  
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

    // User client for auth validation
    const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Service client for data operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Validate user
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseUser.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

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
      // Determine which revenue/orders to use based on settings
      const revenueSource = settings.revenue_source || "total";
      const ordersSource = settings.orders_source || "paid";

      const revenue = revenueSource === "products" ? agg.revenue_products : agg.revenue_total;
      const ordersCount = ordersSource === "invoiced" ? agg.orders_invoiced : agg.orders_captured;

      records.push({
        account_id,
        date,
        revenue,
        revenue_products: agg.revenue_products,
        shipping_cost: agg.shipping_cost,
        discount_amount: agg.discount_amount,
        orders_captured: agg.orders_captured,
        orders_invoiced: agg.orders_invoiced,
        orders_paid: ordersCount,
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
