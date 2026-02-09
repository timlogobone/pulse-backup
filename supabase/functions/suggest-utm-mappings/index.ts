import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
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
- Para UTMs ambíguas, use confidence "medium" ou "low"
- Consolide UTMs similares em regras agrupadas quando possível (ex: "fb" e "facebook" no mesmo canal)`;

    const userPrompt = `Classifique estas ${utms.length} UTMs não mapeadas:\n\n${utmList}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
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
                        utm_id: { type: "string", description: "The UTM id" },
                        channel: { type: "string", description: "Channel value from available options" },
                        category: { type: "string", description: "Category for aggregation" },
                        confidence: { type: "string", enum: ["high", "medium", "low"] },
                        reason: { type: "string", description: "Short explanation in Portuguese" },
                      },
                      required: ["utm_id", "channel", "category", "confidence", "reason"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["suggestions"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "classify_utms" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall?.function?.arguments) {
      throw new Error("No tool call response from AI");
    }

    const result = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("suggest-utm-mappings error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
