import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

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

    const result = await callGemini({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.3,
    });

    let parsed;
    if (result.toolCall) {
      parsed = JSON.parse(result.toolCall.arguments);
    } else if (result.content) {
      let jsonStr = result.content;
      if (jsonStr.includes("```json")) {
        jsonStr = jsonStr.split("```json")[1].split("```")[0].trim();
      } else if (jsonStr.includes("```")) {
        jsonStr = jsonStr.split("```")[1].split("```")[0].trim();
      }
      parsed = JSON.parse(jsonStr);
    } else {
      throw new Error("No content in AI response");
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e) {
    console.error("simulate-pix-discount error:", e);
    if (e instanceof GeminiError) {
      return new Response(
        JSON.stringify({ error: e.message }),
        { status: e.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
