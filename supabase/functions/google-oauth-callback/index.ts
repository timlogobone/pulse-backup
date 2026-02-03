import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID")!;
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const error = url.searchParams.get("error");

    // Parse the app URL from environment or use published domain as default
    const appUrl = Deno.env.get("FRONTEND_URL") || Deno.env.get("APP_URL") || "https://growth-muse-os.lovable.app";

    if (error) {
      console.error("OAuth error:", error);
      return Response.redirect(`${appUrl}/app?error=oauth_denied`);
    }

    if (!code || !state) {
      return Response.redirect(`${appUrl}/app?error=missing_params`);
    }

    // Decode state
    let stateData: { account_id: string; provider: string; user_id: string };
    try {
      stateData = JSON.parse(atob(state));
    } catch {
      return Response.redirect(`${appUrl}/app?error=invalid_state`);
    }

    // Exchange code for tokens
    const redirectUri = `${SUPABASE_URL}/functions/v1/google-oauth-callback`;
    
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error("Token exchange failed:", errorText);
      return Response.redirect(`${appUrl}/app?error=token_exchange_failed`);
    }

    const tokens = await tokenResponse.json();
    
    // Get user info from Google
    const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    
    const userInfo = userInfoResponse.ok ? await userInfoResponse.json() : null;

    // Store tokens in database using service role
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get additional settings based on provider
    let settings: Record<string, unknown> = {};
    
    if (stateData.provider === "ga4") {
      // Fetch available GA4 properties
      try {
        const propertiesResponse = await fetch(
          "https://analyticsadmin.googleapis.com/v1beta/accountSummaries",
          { headers: { Authorization: `Bearer ${tokens.access_token}` } }
        );
        
        if (propertiesResponse.ok) {
          const propertiesData = await propertiesResponse.json();
          settings.available_accounts = propertiesData.accountSummaries || [];
        }
      } catch (e) {
        console.error("Failed to fetch GA4 properties:", e);
      }
    } else if (stateData.provider === "google_ads") {
      // Fetch available Google Ads customers
      try {
        const customersResponse = await fetch(
          "https://googleads.googleapis.com/v15/customers:listAccessibleCustomers",
          { headers: { Authorization: `Bearer ${tokens.access_token}` } }
        );
        
        if (customersResponse.ok) {
          const customersData = await customersResponse.json();
          settings.available_customers = customersData.resourceNames || [];
        }
      } catch (e) {
        console.error("Failed to fetch Google Ads customers:", e);
      }
    }

    // Check if integration exists
    const { data: existing } = await supabase
      .from("account_integrations")
      .select("id")
      .eq("account_id", stateData.account_id)
      .eq("provider", stateData.provider)
      .maybeSingle();

    const integrationData = {
      account_id: stateData.account_id,
      provider: stateData.provider,
      status: "connected",
      credentials: {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: Date.now() + (tokens.expires_in * 1000),
        token_type: tokens.token_type,
        scope: tokens.scope,
        google_email: userInfo?.email,
      },
      settings,
      last_error: null,
    };

    if (existing) {
      await supabase
        .from("account_integrations")
        .update(integrationData)
        .eq("id", existing.id);
    } else {
      await supabase
        .from("account_integrations")
        .insert([integrationData]);
    }

    // Redirect back to integrations page
    // Extract org_id from a lookup based on account_id
    const { data: account } = await supabase
      .from("ecommerce_accounts")
      .select("org_id")
      .eq("id", stateData.account_id)
      .single();

    const redirectPath = account 
      ? `/app/org/${account.org_id}/account/${stateData.account_id}/integrations?connected=${stateData.provider}`
      : `/app?connected=${stateData.provider}`;

    return Response.redirect(`${appUrl}${redirectPath}`);
  } catch (error) {
    console.error("Error in google-oauth-callback:", error);
    const appUrl = Deno.env.get("FRONTEND_URL") || Deno.env.get("APP_URL") || "https://growth-muse-os.lovable.app";
    return Response.redirect(`${appUrl}/app?error=callback_failed`);
  }
});
