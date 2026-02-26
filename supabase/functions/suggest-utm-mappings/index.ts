import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { utms, channels } = await req.json();

    if (!utms || !Array.isArray(utms) || utms.length === 0) {
      return new Response(
        JSON.stringify({ error: "No UTMs provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const channelList = channels
      .map((c: { value: string; label: string; defaultCategory: string }) =>
        `- value: "${c.value}", label: "${c.label}", category: "${c.defaultCategory}"`
      )
      .join("\n");

    const utmList = utms
      .map(
        (u: { id: string; utm_source: string | null; utm_medium: string | null; sessions_count: number }) =>
          `- id: "${u.id}", source: "${u.utm_source || "(not set)"}", medium: "${u.utm_medium || "(not set)"}", sessions: ${u.sessions_count}`
      )
      .join("\n");

    const systemPrompt = `Você é um especialista em marketing digital e analytics.
Analise as UTMs abaixo e classifique cada uma no canal mais adequado da lista fornecida.

Canais disponíveis:
${channelList}

Regras importantes:
- "fb", "facebook", "ig", "instagram", "meta" com medium "cpc", "paid", "ads", "paidsocial" → facebook (media)
- "google" com medium "cpc", "paid", "ppc" → google (media)
- "google" com medium "organic" → organic (organic)
- "tiktok" com medium "cpc", "paid" → tiktok (media)
- medium "email", "newsletter" → email (email)
- source ou medium com "whatsapp", "telegram", "wpp" → vip_group (whatsapp)
- source "direct" ou "(direct)" → direct (direct)
- Para UTMs ambíguas, use confidence "medium" ou "low"`;

    const userPrompt = `Classifique estas ${utms.length} UTMs não mapeadas:\n\n${utmList}`;

    const result = await callGemini({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "classify_utms",
            description: "Return channel classification for each UTM and proposed mapping rules",
            parameters: {
              type: "object",
              properties: {
                suggestions: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      utm_id: { type: "string" },
                      channel: { type: "string" },
                      category: { type: "string" },
                      confidence: { type: "string", enum: ["high", "medium", "low"] },
                      reason: { type: "string" },
                    },
                    required: ["utm_id", "channel", "category", "confidence", "reason"],
                  },
                },
              },
              required: ["suggestions"],
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "classify_utms" } },
    });

    if (!result.toolCall) {
      throw new Error("No tool call response from AI");
    }

    const parsed = JSON.parse(result.toolCall.arguments);

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("suggest-utm-mappings error:", e);
    if (e instanceof GeminiError) {
      return new Response(JSON.stringify({ error: e.message }), { status: e.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
