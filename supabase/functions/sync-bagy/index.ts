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

// Bagy payment_status → is_paid
const PAID_PAYMENT_STATUSES = new Set([
  "paid", "approved",
]);

// Bagy fulfillment_status → invoiced
const INVOICED_FULFILLMENT_STATUSES = new Set([
  "invoiced", "shipped", "delivered",
]);

function normalizeStatus(status: string): string {
  return (status || "").toLowerCase().trim();
}

function isPaid(paymentStatus: string): boolean {
  return PAID_PAYMENT_STATUSES.has(normalizeStatus(paymentStatus));
}

function isInvoiced(fulfillmentStatus: string): boolean {
  return INVOICED_FULFILLMENT_STATUSES.has(normalizeStatus(fulfillmentStatus));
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
  return 0;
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
    .eq("provider", "bagy");
}

// Fetch with retry and backoff
async function fetchWithRetry(
  url: string,
  token: string,
  maxRetries = 3
): Promise<Response> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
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
        throw new Error(`Bagy API error: ${response.status} - ${errorText.substring(0, 200)}`);
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Bagy API error:")) throw error;
      lastError = error instanceof Error ? error : new Error(String(error));
    }

    if (attempt < maxRetries) {
      const delay = 1000 * Math.pow(2, attempt - 1);
      await new Promise((r) => setTimeout(r, delay));
    }
  }

  throw lastError || new Error("Max retries exceeded");
}

// Fetch orders from Bagy API with pagination
// Bagy uses: GET https://api.dooca.store/orders?created_at=YYYY-MM-DD--YYYY-MM-DD&page=N
async function fetchBagyOrders(
  token: string,
  dateFrom: string,
  dateTo: string,
  supabase: SupabaseClient,
  accountId: string
): Promise<Record<string, unknown>[]> {
  const allOrders: Record<string, unknown>[] = [];
  let page = 1;

  console.log(`Fetching Bagy orders from ${dateFrom} to ${dateTo}`);

  await updateProgress(supabase, accountId, {
    current_page: 0,
    total_orders: 0,
    status_message: `Iniciando busca de pedidos...`,
  });

  while (true) {
    // Bagy date range filter: created_at=YYYY-MM-DD--YYYY-MM-DD
    const url = `https://api.dooca.store/orders?created_at=${dateFrom}--${dateTo}&page=${page}`;

    console.log(`[PAGE ${page}] Fetching: ${url}`);

    const response = await fetchWithRetry(url, token);
    const rawText = await response.text();

    console.log(`[PAGE ${page}] Response status: ${response.status}`);

    let data: unknown;
    try {
      data = JSON.parse(rawText);
    } catch (e) {
      console.error(`[PAGE ${page}] Failed to parse JSON response`);
      break;
    }

    // Extract orders array from response
    const extractOrders = (d: unknown): Record<string, unknown>[] => {
      if (Array.isArray(d)) return d;
      if (!d || typeof d !== "object") return [];
      const obj = d as Record<string, unknown>;
      if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[];
      if (Array.isArray(obj.orders)) return obj.orders as Record<string, unknown>[];
      if (Array.isArray(obj.items)) return obj.items as Record<string, unknown>[];
      // If it has a nested data.data structure
      if (obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)) {
        const inner = obj.data as Record<string, unknown>;
        if (Array.isArray(inner.data)) return inner.data as Record<string, unknown>[];
        if (Array.isArray(inner.items)) return inner.items as Record<string, unknown>[];
      }
      return [];
    };

    const orders = extractOrders(data);

    // Extract pagination metadata from Bagy response
    const meta = (data as Record<string, unknown>);
    const lastPage = Number(meta.last_page || meta.totalPages || 0);
    const currentPage = Number(meta.current_page || meta.page || page);
    const perPage = Number(meta.per_page || meta.perPage || orders.length);

    console.log(`[PAGE ${page}] Parsed ${orders.length} orders (last_page: ${lastPage}, per_page: ${perPage})`);

    if (orders.length === 0) break;

    // Log first order for debugging
    if (page === 1 && orders.length > 0) {
      console.log(`[SAMPLE] First order keys: ${Object.keys(orders[0]).join(", ")}`);
      console.log(`[SAMPLE] First order (500 chars): ${JSON.stringify(orders[0]).substring(0, 500)}`);
    }

    allOrders.push(...orders);

    await updateProgress(supabase, accountId, {
      current_page: page,
      total_orders: allOrders.length,
      status_message: `Página ${page}/${lastPage || '?'}: ${allOrders.length} pedidos encontrados`,
    });

    // Stop if we've reached the last page or no more data
    if (lastPage > 0 && page >= lastPage) break;
    if (lastPage === 0 && orders.length < perPage) break;

    page++;
    await new Promise((r) => setTimeout(r, 300));
  }

  console.log(`Total orders fetched: ${allOrders.length}`);
  return allOrders;
}
// Extract order date as YYYY-MM-DD (for kpi_daily aggregation key)
function extractDate(order: Record<string, unknown>): string | null {
  const raw = String(order.created_at || order.date || order.data || "");
  if (!raw) return null;

  let date = raw.split("T")[0].split(" ")[0];

  // Handle DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(date)) {
    const [d, m, y] = date.split("/");
    date = `${y}-${m}-${d}`;
  }

  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

// Extract full order timestamp for ecommerce_orders.order_date (timestamptz)
// Bagy timestamps are in São Paulo timezone (UTC-3), so we append the offset
// to prevent PostgreSQL from interpreting bare dates/times as UTC (which shifts the day)
function extractOrderTimestamp(order: Record<string, unknown>): string {
  const raw = String(order.created_at || order.date || "");
  
  // If it already has timezone info, return as-is
  if (/[+-]\d{2}:\d{2}$/.test(raw) || raw.endsWith("Z")) return raw;
  
  // "2026-02-15 10:14:10" → "2026-02-15T10:14:10-03:00"
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}/.test(raw)) {
    return raw.replace(" ", "T") + "-03:00";
  }
  
  // "2026-02-15T10:14:10" without offset
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(raw)) {
    return raw + "-03:00";
  }
  
  // Bare date "2026-02-15" → noon São Paulo to avoid day-boundary shifts
  const date = extractDate(order);
  return date ? `${date}T12:00:00-03:00` : raw;
}

// Extract values from Bagy order
function extractValues(order: Record<string, unknown>) {
  return {
    total: num(order.total),
    subtotal: num(order.subtotal),
    shipping: num(order.shipping?.price ?? order.shipping ?? 0),
    discount: num(order.discount),
    tax: num(order.tax),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  console.log("=== SYNC-BAGY STARTED ===");

  try {
    // Auth: accept service role or user JWT
    const authHeader = req.headers.get("Authorization") || "";
    const isServiceRole = authHeader.includes(SUPABASE_SERVICE_ROLE_KEY);

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    if (!isServiceRole) {
      const supabaseClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData, error: userError } = await supabaseClient.auth.getUser();
      if (userError || !userData?.user) {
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
      .eq("provider", "bagy")
      .single();

    if (intError || !integration) {
      throw new Error("Bagy integration not found for this account");
    }

    const creds = integration.credentials as Record<string, string>;
    const settings = integration.settings as Record<string, string>;

    if (!creds?.api_token) {
      throw new Error("Bagy API token not configured");
    }

    const token = creds.api_token;
    const revenueSource = settings?.revenue_source || "total";

    // Update status to syncing
    await supabaseAdmin
      .from("account_integrations")
      .update({ status: "syncing", updated_at: new Date().toISOString() })
      .eq("account_id", accountId)
      .eq("provider", "bagy");

    // Determine date range
    const effectiveDateFrom = dateFrom || new Date(Date.now() - 3 * 86400000).toISOString().split("T")[0];
    const effectiveDateTo = dateTo || new Date().toISOString().split("T")[0];

    // Fetch orders
    const orders = await fetchBagyOrders(
      token,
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
      console.log(`[DEBUG] extractDate: ${extractDate(first)}`);
    }

    for (const order of orders) {
      const date = extractDate(order);
      if (!date) continue;

      // Bagy provides payment_status and fulfillment_status directly
      const paymentStatus = String(order.payment_status || "");
      const fulfillmentStatus = String(order.fulfillment_status || "");
      const orderStatus = String(order.status || "");
      const values = extractValues(order);
      const paid = isPaid(paymentStatus);
      const invoiced = isInvoiced(fulfillmentStatus);

      // Upsert individual order
      const externalId = String(order.id || "");
      if (externalId) {
        const subtotalVal = values.subtotal || Math.max(0, values.total - values.shipping);

        // Extract customer info
        const customer = (order.customer || {}) as Record<string, unknown>;
        const address = (order.address || {}) as Record<string, unknown>;

        const { error: orderErr } = await supabaseAdmin
          .from("ecommerce_orders")
          .upsert(
            {
              account_id: accountId,
              external_id: externalId,
              provider: "bagy",
              order_number: String(order.number || order.order_number || externalId),
              order_date: extractOrderTimestamp(order),
              status: normalizeStatus(orderStatus),
              status_raw: `${orderStatus}|${paymentStatus}|${fulfillmentStatus}`,
              is_paid: paid,
              total: values.total,
              subtotal: subtotalVal,
              shipping: values.shipping,
              discount: values.discount,
              customer_name: String(customer.name || customer.first_name || ""),
              customer_email: String(customer.email || ""),
              raw_data: order as unknown as Record<string, unknown>,
            },
            { onConflict: "account_id,provider,external_id" }
          );

        if (orderErr) {
          upsertErrors++;
          if (upsertErrors <= 3) {
            console.error(`[UPSERT ERROR] order ${externalId}: ${orderErr.message}`);
          }
        } else {
          upsertedOrders++;
        }
      }

      // Aggregate KPIs
      if (!aggregations.has(date)) {
        aggregations.set(date, {
          revenue_captured: 0, revenue_products_captured: 0, shipping_captured: 0, discount_captured: 0, orders_captured: 0,
          revenue_billed: 0, revenue_products_billed: 0, shipping_billed: 0, discount_billed: 0, orders_billed: 0, orders_invoiced: 0,
          products_count: 0, orders_with_coupon: 0,
        });
      }

      const agg = aggregations.get(date)!;
      const subtotalCalc = values.subtotal || Math.max(0, values.total - values.shipping);

      // Captured = ALL orders (including canceled) — Bagy considers all placed orders as captured
      agg.orders_captured++;
      agg.revenue_captured += values.total;
      agg.revenue_products_captured += subtotalCalc;
      agg.shipping_captured += values.shipping;
      agg.discount_captured += values.discount;

      // Billed = paid orders
      if (paid) {
        agg.orders_billed++;
        agg.revenue_billed += values.total;
        // Lucro Itens = subtotal - discount (net product revenue)
        agg.revenue_products_billed += Math.max(0, subtotalCalc - values.discount);
        agg.shipping_billed += values.shipping;
        agg.discount_billed += values.discount;

        // For Bagy, "faturado" = paid/approved (not fulfillment-based)
        agg.orders_invoiced++;

        // Products count — only from paid orders
        const items = (order.items || []) as Array<Record<string, unknown>>;
        if (Array.isArray(items)) {
          for (const item of items) {
            agg.products_count += num(item.quantity ?? item.qtd ?? 1);
          }
        } else {
          agg.products_count += 1;
        }

        // Coupon check — only paid orders, using discounts[] with type=coupon
        const discountsArr = (order.discounts || []) as Array<Record<string, unknown>>;
        const hasCoupon = Array.isArray(discountsArr) && discountsArr.some(
          d => d.type === "coupon"
        );
        if (hasCoupon) {
          agg.orders_with_coupon++;
        }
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
        shipping_cost: agg.shipping_captured,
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
      .eq("provider", "bagy");

    const duration = Date.now() - startTime;

    // Log sync
    await supabaseAdmin.from("sync_logs").insert({
      account_id: accountId,
      provider: "bagy",
      status: "success",
      records_synced: upsertedOrders,
      triggered_by: triggeredBy,
      date_range: { from: effectiveDateFrom, to: effectiveDateTo },
      duration_ms: duration,
    });

    console.log(`=== SYNC-BAGY COMPLETED: ${upsertedOrders} orders in ${duration}ms ===`);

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
    console.error("SYNC-BAGY ERROR:", errorMessage);

    // Try to revert status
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
          .eq("provider", "bagy");

        await supabaseAdmin.from("sync_logs").insert({
          account_id: accountId,
          provider: "bagy",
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
