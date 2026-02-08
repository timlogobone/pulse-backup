import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface SimulationInput {
  totalRevenue: number;
  currentPixShare: number;
  currentCardShare: number;
  avgPixFeeRate: number;
  avgCardFeeRate: number;
  avgTicket: number;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const input: SimulationInput = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `Você é um analista financeiro especializado em e-commerce e meios de pagamento.

Seu objetivo é calcular:
1. O desconto máximo viável para Pix (break-even), onde a economia de taxa compensa o desconto dado
2. O desconto recomendado considerando elasticidade de migração conservadora
3. A projeção de economia mensal

REGRAS DE CÁLCULO:
- Break-even: desconto_max = taxa_cartao - taxa_pix (ponto onde não há ganho nem perda)
- Elasticidade conservadora: cada 1% de desconto migra aproximadamente 2-3pp de share do cartão para Pix
- Desconto recomendado: geralmente 50-70% do break-even para ter margem de segurança
- Economia = (migração_share * receita_total * (taxa_cartao - taxa_pix - desconto)) / 100

IMPORTANTE:
- Seja conservador nas estimativas de migração
- Considere que nem todos os clientes de cartão migrarão para Pix
- O desconto deve ser atrativo mas não comprometer a margem

Responda APENAS com JSON válido no formato especificado.`;

    const userPrompt = `DADOS ATUAIS:
- Receita total do período: R$ ${input.totalRevenue.toFixed(2)}
- Share Pix atual: ${input.currentPixShare.toFixed(1)}%
- Share Cartão atual: ${input.currentCardShare.toFixed(1)}%
- Taxa média Pix: ${input.avgPixFeeRate.toFixed(2)}%
- Taxa média Cartão: ${input.avgCardFeeRate.toFixed(2)}%
- Ticket médio: R$ ${input.avgTicket.toFixed(2)}

Calcule e retorne EXATAMENTE neste formato JSON:
{
  "recommended_discount_pct": <número entre 0 e 15>,
  "break_even_discount_pct": <número calculado>,
  "projected_pix_share": <número entre 0 e 100>,
  "projected_migration_pp": <pontos percentuais de migração esperada>,
  "projected_monthly_savings": <valor em reais>,
  "confidence": <"alta" | "média" | "baixa">,
  "explanation": "<2-3 frases explicando a recomendação e premissas>"
}`;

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
          { role: "user", content: userPrompt }
        ],
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required. Please add credits to your workspace." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content in AI response");
    }

    // Parse JSON from response (handle markdown code blocks)
    let jsonStr = content;
    if (content.includes("```json")) {
      jsonStr = content.split("```json")[1].split("```")[0].trim();
    } else if (content.includes("```")) {
      jsonStr = content.split("```")[1].split("```")[0].trim();
    }

    const result = JSON.parse(jsonStr);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e) {
    console.error("simulate-pix-discount error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
