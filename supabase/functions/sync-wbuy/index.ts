import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WbuyOrder {
  id: number;
  codigo: string;
  data_pedido: string;
  status: string;
  valor_total: number;
  valor_produtos: number;
  valor_frete: number;
  valor_desconto: number;
}

interface DailyAggregation {
  revenue_total: number;
  revenue_products: number;
  shipping_cost: number;
  discount_amount: number;
  orders_captured: number;
  orders_invoiced: number;
}

async function fetchWbuyOrders(
  apiUser: string,
  apiPassword: string,
  dateFrom: string,
  dateTo: string
): Promise<WbuyOrder[]> {
  const token = btoa(`${apiUser}:${apiPassword}`);
  
  const url = new URL("https://sistema.sistemawbuy.com.br/api/v1/order/");
  url.searchParams.set("periodo_inicial", dateFrom);
  url.searchParams.set("periodo_final", dateTo);
  
  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Wbuy API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.data || data || [];
}

function aggregateOrdersByDate(orders: WbuyOrder[]): Map<string, DailyAggregation> {
  const aggregations = new Map<string, DailyAggregation>();

  for (const order of orders) {
    // Extract date part (YYYY-MM-DD) from the order date
    const date = order.data_pedido?.split(" ")[0] || order.data_pedido;
    if (!date) continue;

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
    const status = order.status?.toLowerCase() || "";

    // Count orders by status
    if (status === "pago" || status === "faturado" || status === "enviado" || status === "entregue") {
      agg.orders_captured++;
    }
    if (status === "faturado" || status === "enviado" || status === "entregue") {
      agg.orders_invoiced++;
    }

    // Only aggregate values for paid/invoiced orders
    if (status === "pago" || status === "faturado" || status === "enviado" || status === "entregue") {
      agg.revenue_total += order.valor_total || 0;
      agg.revenue_products += order.valor_produtos || 0;
      agg.shipping_cost += order.valor_frete || 0;
      agg.discount_amount += order.valor_desconto || 0;
    }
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

    // Update integration status to syncing
    await supabaseAdmin
      .from("account_integrations")
      .update({ status: "syncing", last_error: null })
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

    // Fetch orders from Wbuy API
    const orders = await fetchWbuyOrders(
      credentials.api_user,
      credentials.api_password,
      syncFromDate,
      syncToDate
    );

    console.log(`Fetched ${orders.length} orders from Wbuy`);

    // Aggregate by date
    const aggregations = aggregateOrdersByDate(orders);

    // Prepare records for upsert
    const records: any[] = [];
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

    // Update integration status
    await supabaseAdmin
      .from("account_integrations")
      .update({
        status: "connected",
        last_sync_at: new Date().toISOString(),
        last_error: null,
      })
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
          .update({ status: "error", last_error: errorMessage })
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
