import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Auth: accept both service-role and user JWT
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { accountId } = await req.json();
    if (!accountId) {
      return new Response(JSON.stringify({ error: "accountId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get integration with credentials
    const { data: integration, error: intError } = await supabase
      .from("account_integrations")
      .select("*")
      .eq("account_id", accountId)
      .eq("provider", "meta_ads")
      .single();

    if (intError || !integration) {
      return new Response(JSON.stringify({ error: "Meta Ads integration not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const credentials = integration.credentials as Record<string, any>;
    const accessToken = credentials?.access_token;

    if (!accessToken) {
      return new Response(JSON.stringify({ error: "No access token found. Please reconnect Meta Ads." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch all ad accounts (with pagination)
    let allAccounts: { id: string; name: string }[] = [];
    let nextUrl: string | null = `https://graph.facebook.com/v24.0/me/adaccounts?fields=id,name,account_id&limit=100&access_token=${accessToken}`;

    while (nextUrl) {
      const response = await fetch(nextUrl);
      const data = await response.json();

      if (!response.ok) {
        console.error("Meta API error:", data);
        return new Response(JSON.stringify({ error: "Failed to fetch ad accounts from Meta", details: data.error?.message }), {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const accounts = (data.data || []).map((a: any) => ({
        id: a.account_id,
        name: a.name,
      }));
      allAccounts = [...allAccounts, ...accounts];

      nextUrl = data.paging?.next || null;
    }

    console.log(`Refreshed ${allAccounts.length} ad accounts for account ${accountId}`);

    // Update available_accounts in settings (preserve other settings)
    const currentSettings = (integration.settings || {}) as Record<string, any>;
    const updatedSettings = {
      ...currentSettings,
      available_accounts: allAccounts,
    };

    const { error: updateError } = await supabase
      .from("account_integrations")
      .update({
        settings: updatedSettings,
        updated_at: new Date().toISOString(),
      })
      .eq("id", integration.id);

    if (updateError) {
      console.error("Failed to update settings:", updateError);
      throw new Error("Failed to save updated accounts");
    }

    return new Response(JSON.stringify({ 
      success: true, 
      accounts: allAccounts,
      count: allAccounts.length,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error refreshing ad accounts:", error);
    return new Response(JSON.stringify({ error: error.message || "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
