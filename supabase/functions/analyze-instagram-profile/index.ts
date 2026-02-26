import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const FIRECRAWL_API_KEY = Deno.env.get("FIRECRAWL_API_KEY");

interface ProfileAnalysis {
  score: number;
  bio: { score: number; analysis: string; suggestions: string[] };
  highlights: { score: number; analysis: string; suggestions: string[] };
  feed: { score: number; consistency: string; suggestions: string[] };
  overallSuggestions: string[];
}

const SYSTEM_PROMPT = `Você é um analista sênior de mídias sociais especializado em Instagram, com foco em alta atratividade e estratégias de viralização. Analise perfis de Instagram e forneça feedback detalhado.

Sua análise deve avaliar:
1. **Bio** (0-10): Clareza, proposta de valor, CTA (chamada para ação), palavras-chave relevantes
2. **Destaques** (0-10): Organização, relevância, storytelling, prova social
3. **Feed Visual** (0-10): Consistência visual, paleta de cores, qualidade das imagens, linha editorial

Para cada área, forneça:
- Uma nota de 0 a 10
- Uma análise breve e objetiva
- 1-3 sugestões práticas de melhoria

Ao final, dê uma nota geral (média ponderada) e 3-5 próximos passos prioritários.

Seja direto, prático e focado em resultados. Use linguagem profissional mas acessível.`;

async function scrapeInstagramProfile(profileUrl: string): Promise<string | null> {
  if (!FIRECRAWL_API_KEY) {
    console.log("Firecrawl API key not configured, using fallback analysis");
    return null;
  }

  try {
    let formattedUrl = profileUrl.trim();
    if (!formattedUrl.startsWith("http://") && !formattedUrl.startsWith("https://")) {
      formattedUrl = `https://${formattedUrl}`;
    }

    const response = await fetch("https://api.firecrawl.dev/v1/scrape", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${FIRECRAWL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url: formattedUrl, formats: ["markdown"], onlyMainContent: true, waitFor: 3000 }),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("Firecrawl error:", data);
      return null;
    }

    return data.data?.markdown || data.markdown || null;
  } catch (error) {
    console.error("Error scraping profile:", error);
    return null;
  }
}

async function analyzeWithAI(profileContent: string | null, profileUrl: string): Promise<ProfileAnalysis> {
  const userPrompt = profileContent
    ? `Analise este perfil do Instagram baseado no conteúdo extraído:\n\nURL: ${profileUrl}\n\nConteúdo do perfil:\n${profileContent}\n\nForneça a análise completa no formato JSON especificado.`
    : `Analise este perfil do Instagram baseado apenas na URL fornecida. Como não foi possível extrair o conteúdo, faça uma análise genérica com sugestões universais de melhoria para perfis comerciais.\n\nURL: ${profileUrl}\n\nForneça a análise no formato JSON especificado.`;

  const result = await callGemini({
    model: "google/gemini-2.5-flash",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    tools: [
      {
        type: "function",
        function: {
          name: "submit_profile_analysis",
          description: "Submit the complete Instagram profile analysis",
          parameters: {
            type: "object",
            properties: {
              score: { type: "number", description: "Overall score from 0 to 10" },
              bio: {
                type: "object",
                properties: { score: { type: "number" }, analysis: { type: "string" }, suggestions: { type: "array", items: { type: "string" } } },
                required: ["score", "analysis", "suggestions"],
              },
              highlights: {
                type: "object",
                properties: { score: { type: "number" }, analysis: { type: "string" }, suggestions: { type: "array", items: { type: "string" } } },
                required: ["score", "analysis", "suggestions"],
              },
              feed: {
                type: "object",
                properties: { score: { type: "number" }, consistency: { type: "string" }, suggestions: { type: "array", items: { type: "string" } } },
                required: ["score", "consistency", "suggestions"],
              },
              overallSuggestions: { type: "array", items: { type: "string" }, description: "3-5 priority next steps" },
            },
            required: ["score", "bio", "highlights", "feed", "overallSuggestions"],
          },
        },
      },
    ],
    tool_choice: { type: "function", function: { name: "submit_profile_analysis" } },
  });

  if (!result.toolCall) {
    throw new Error("Resposta inválida da IA");
  }

  try {
    return JSON.parse(result.toolCall.arguments) as ProfileAnalysis;
  } catch (e) {
    console.error("Error parsing AI response:", e);
    throw new Error("Erro ao interpretar análise da IA");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { profileUrl } = await req.json();

    if (!profileUrl) {
      return new Response(
        JSON.stringify({ error: "URL do perfil é obrigatória" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const instagramPattern = /(?:https?:\/\/)?(?:www\.)?instagram\.com\/([a-zA-Z0-9_.]+)\/?/;
    if (!instagramPattern.test(profileUrl)) {
      return new Response(
        JSON.stringify({ error: "URL inválida. Use o formato: instagram.com/usuario" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const profileContent = await scrapeInstagramProfile(profileUrl);
    const analysis = await analyzeWithAI(profileContent, profileUrl);

    return new Response(
      JSON.stringify({ success: true, analysis }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in analyze-instagram-profile:", error);
    if (error instanceof GeminiError) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
