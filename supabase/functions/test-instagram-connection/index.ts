import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { accountId, instagramBusinessId } = await req.json();

    if (!accountId || !instagramBusinessId) {
      return new Response(
        JSON.stringify({ error: "Missing accountId or instagramBusinessId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get the Meta Ads integration credentials
    const { data: integration, error: integrationError } = await supabase
      .from("account_integrations")
      .select("credentials")
      .eq("account_id", accountId)
      .eq("provider", "meta_ads")
      .maybeSingle();

    if (integrationError || !integration) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "Meta Ads não conectado",
          details: "Conecte o Meta Ads antes de testar a conexão do Instagram"
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const credentials = integration.credentials as { access_token?: string };
    const accessToken = credentials?.access_token;

    if (!accessToken) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "Token de acesso não encontrado",
          details: "Reconecte o Meta Ads para obter um novo token"
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Test the Instagram Business Account by fetching basic info
    const igUrl = `https://graph.facebook.com/v21.0/${instagramBusinessId}?fields=id,username,name,profile_picture_url,followers_count,follows_count,media_count&access_token=${accessToken}`;
    
    console.log(`Testing Instagram connection for account ${instagramBusinessId}`);
    
    const response = await fetch(igUrl);
    const data = await response.json();

    if (data.error) {
      console.error("Instagram API error:", data.error);
      
      // Provide user-friendly error messages
      let userMessage = "ID inválido ou sem permissão";
      let details = data.error.message || "Erro desconhecido";
      
      if (data.error.code === 100) {
        userMessage = "Instagram Business ID não encontrado";
        details = "Verifique se o ID está correto e pertence a uma conta Business/Creator";
      } else if (data.error.code === 190) {
        userMessage = "Token expirado ou inválido";
        details = "Reconecte o Meta Ads para renovar as permissões";
      } else if (data.error.code === 10 || data.error.type === "OAuthException") {
        userMessage = "Sem permissão de acesso";
        details = "A conta do Instagram pode não estar vinculada à Page do Facebook autorizada";
      }
      
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: userMessage,
          details: details
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Success! Return the profile info
    console.log(`Instagram connection successful: @${data.username}`);
    
    return new Response(
      JSON.stringify({ 
        success: true,
        profile: {
          id: data.id,
          username: data.username,
          name: data.name,
          profilePictureUrl: data.profile_picture_url,
          followersCount: data.followers_count,
          followsCount: data.follows_count,
          mediaCount: data.media_count
        }
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("Error testing Instagram connection:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: "Erro interno",
        details: errorMessage 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
