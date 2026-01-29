import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type ReqBody = {
  accountId?: string;
  adId?: string;
  adFormat?: string;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json().catch(() => ({}))) as ReqBody;
    const { accountId, adId, adFormat } = body;

    if (!accountId || !adId) {
      return new Response(JSON.stringify({ error: "Missing accountId or adId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: integration, error: integrationError } = await supabase
      .from("account_integrations")
      .select("credentials")
      .eq("account_id", accountId)
      .eq("provider", "meta_ads")
      .eq("status", "connected")
      .maybeSingle();

    if (integrationError || !integration) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Meta Ads não conectado",
          details: "Conecte o Meta Ads antes de visualizar previews.",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const credentials = integration.credentials as { access_token?: string };
    const accessToken = credentials?.access_token;

    if (!accessToken) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Token de acesso não encontrado",
          details: "Reconecte o Meta Ads para renovar as permissões.",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Meta previews are the most reliable way to render the real ad (including video)
    const chosenFormat = adFormat || "MOBILE_FEED_STANDARD";
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(
      adId,
    )}/previews?ad_format=${encodeURIComponent(chosenFormat)}&access_token=${encodeURIComponent(accessToken)}`;

    const res = await fetch(url);
    const json = await res.json();

    if (json?.error) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Falha ao gerar preview",
          details: json.error.message || "Erro desconhecido",
          meta: { code: json.error.code, type: json.error.type },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const previewHtml: string | null = json?.data?.[0]?.body ?? null;
    if (!previewHtml) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Preview indisponível",
          details: "A API não retornou HTML de preview para este anúncio.",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ success: true, previewHtml, adFormat: chosenFormat }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error: unknown) {
    console.error("Error generating Meta ad preview:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: "Erro interno", details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
