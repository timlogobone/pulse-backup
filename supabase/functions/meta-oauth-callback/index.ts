import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const META_APP_ID = Deno.env.get("META_APP_ID")!;
const META_APP_SECRET = Deno.env.get("META_APP_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Get the frontend URL from environment or use default
const FRONTEND_URL = Deno.env.get("FRONTEND_URL") || "https://growth-muse-os.lovable.app";

interface MetaTokenResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

interface MetaAdAccount {
  id: string;
  name: string;
  account_id: string;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  console.log("Meta OAuth callback received");

  // Handle OAuth errors
  if (error) {
    console.error("OAuth error:", error, errorDescription);
    return Response.redirect(
      `${FRONTEND_URL}/app/orgs?error=meta_oauth_failed&message=${encodeURIComponent(errorDescription || error)}`
    );
  }

  if (!code || !state) {
    console.error("Missing code or state");
    return Response.redirect(
      `${FRONTEND_URL}/app/orgs?error=missing_params`
    );
  }

  try {
    // Decode state
    const stateData = JSON.parse(atob(state));
    const { account_id, user_id } = stateData;

    console.log("Processing OAuth for account:", account_id, "user:", user_id);

    // Exchange code for access token
    const redirectUri = `${SUPABASE_URL}/functions/v1/meta-oauth-callback`;
    
    const tokenUrl = new URL("https://graph.facebook.com/v24.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", META_APP_ID);
    tokenUrl.searchParams.set("client_secret", META_APP_SECRET);
    tokenUrl.searchParams.set("redirect_uri", redirectUri);
    tokenUrl.searchParams.set("code", code);

    const tokenResponse = await fetch(tokenUrl.toString());
    const tokenData: MetaTokenResponse = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      console.error("Token exchange failed:", tokenData);
      throw new Error("Failed to exchange code for token");
    }

    console.log("Token exchange successful");

    // Exchange short-lived token for long-lived token (60 days)
    const longLivedTokenUrl = new URL("https://graph.facebook.com/v24.0/oauth/access_token");
    longLivedTokenUrl.searchParams.set("grant_type", "fb_exchange_token");
    longLivedTokenUrl.searchParams.set("client_id", META_APP_ID);
    longLivedTokenUrl.searchParams.set("client_secret", META_APP_SECRET);
    longLivedTokenUrl.searchParams.set("fb_exchange_token", tokenData.access_token);

    const longLivedResponse = await fetch(longLivedTokenUrl.toString());
    const longLivedData: MetaTokenResponse = await longLivedResponse.json();

    const finalToken = longLivedData.access_token || tokenData.access_token;
    const expiresIn = longLivedData.expires_in || tokenData.expires_in || 5184000; // Default 60 days

    console.log("Long-lived token obtained, expires in:", expiresIn, "seconds");

    // Get user's Facebook profile for the email
    const meResponse = await fetch(
      `https://graph.facebook.com/v24.0/me?fields=id,name,email&access_token=${finalToken}`
    );
    const meData = await meResponse.json();

    console.log("Got user profile:", meData.name);

    // Get user's ad accounts
    const adAccountsResponse = await fetch(
      `https://graph.facebook.com/v24.0/me/adaccounts?fields=id,name,account_id&access_token=${finalToken}`
    );
    const adAccountsData = await adAccountsResponse.json();
    const adAccounts: MetaAdAccount[] = adAccountsData.data || [];

    console.log("Found", adAccounts.length, "ad accounts");

    // Use first ad account if available, otherwise user will need to configure
    const firstAdAccount = adAccounts[0];

    // Create Supabase client with service role
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Update integration with tokens and settings
    const { error: updateError } = await supabase
      .from("account_integrations")
      .update({
        status: "connected",
        credentials: {
          access_token: finalToken,
          expires_at: Date.now() + expiresIn * 1000,
          token_type: "Bearer",
          meta_user_id: meData.id,
          meta_user_name: meData.name,
          meta_email: meData.email,
        },
        settings: firstAdAccount ? {
          ad_account_id: firstAdAccount.account_id,
          ad_account_name: firstAdAccount.name,
          available_accounts: adAccounts.map((a) => ({
            id: a.account_id,
            name: a.name,
          })),
        } : {
          available_accounts: [],
        },
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("account_id", account_id)
      .eq("provider", "meta_ads");

    if (updateError) {
      console.error("Failed to update integration:", updateError);
      throw new Error("Failed to save connection");
    }

    console.log("Integration updated successfully");

    // Find the org_id for this account to redirect properly
    const { data: accountData } = await supabase
      .from("ecommerce_accounts")
      .select("org_id")
      .eq("id", account_id)
      .single();

    const redirectPath = accountData 
      ? `/app/org/${accountData.org_id}/account/${account_id}/integrations?connected=meta_ads`
      : `/app/orgs?connected=meta_ads`;

    return Response.redirect(`${FRONTEND_URL}${redirectPath}`);
  } catch (error) {
    console.error("Error in meta-oauth-callback:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.redirect(
      `${FRONTEND_URL}/app/orgs?error=meta_oauth_failed&message=${encodeURIComponent(message)}`
    );
  }
});
