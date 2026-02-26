import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface InstallmentData {
  installments: number;
  ordersCount: number;
  revenue: number;
  feesEstimated: number;
  feesPct: number;
  customerPaidInterest: number;
}

interface SimulationInput {
  totalCardRevenue: number;
  totalCardFees: number;
  cardShare: number;
  byInstallments: InstallmentData[];
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const input: SimulationInput = await req.json();

    const systemPrompt = `Você é um analista financeiro especializado em e-commerce e meios de pagamento, focado em otimização de parcelamento de cartão.

Seu objetivo é analisar a distribuição de parcelas e recomendar:
1. O número máximo de parcelas ideal para equilibrar conversão e taxas
2. Quais parcelas estão drenando margem (alta taxa + share significativo)
3. Se vale a pena repassar juros ao cliente em parcelas longas

REGRAS DE ANÁLISE:
- Parcelas com taxa > 8% E share > 5% são problemáticas
- Parcelas > 10x geralmente têm taxas acima de 10%
- Limitar parcelas pode reduzir conversão, seja conservador
- Repassar juros é recomendado para parcelas > 6x com taxa > 8%
- Considere o ticket médio: tickets baixos parcelados em muitas vezes indicam baixa qualificação

IMPORTANTE:
- Seja conservador - reduzir muito as parcelas pode impactar conversão
- Priorize repassar juros antes de eliminar parcelas
- Considere que nem todos os clientes usam parcelamento longo

Responda APENAS com JSON válido no formato especificado.`;

    const installmentsStr = input.byInstallments.map(i => 
      `- ${i.installments}x: ${i.ordersCount} pedidos, R$ ${i.revenue.toFixed(2)} receita, ${i.feesPct.toFixed(2)}% taxa, ${((i.revenue / input.totalCardRevenue) * 100).toFixed(1)}% share`
    ).join('\n');

    const userPrompt = `DADOS ATUAIS DE PARCELAMENTO:
- Receita total cartão: R$ ${input.totalCardRevenue.toFixed(2)}
- Taxas totais cartão: R$ ${input.totalCardFees.toFixed(2)}
- Taxa média: ${(input.totalCardFees / input.totalCardRevenue * 100).toFixed(2)}%
- Share de cartão: ${input.cardShare.toFixed(1)}%

DISTRIBUIÇÃO POR PARCELAS:
${installmentsStr}

Analise e retorne EXATAMENTE neste formato JSON:
{
  "recommended_max_installments": <número entre 1 e 12>,
  "current_max_installments": <maior parcela atual>,
  "projected_savings": <economia em R$ se limitar ao recomendado>,
  "high_cost_installments": [
    {"installments": <número>, "fee_pct": <taxa %>, "share": <share %>}
  ],
  "interest_pass_recommendation": "<quando e como repassar juros ao cliente>",
  "confidence": <"alta" | "média" | "baixa">,
  "explanation": "<2-3 frases explicando a recomendação e trade-offs>"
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

    // Try tool call first
    if (result.toolCall) {
      parsed = JSON.parse(result.toolCall.arguments);
    } else if (result.content) {
      // Parse JSON from response (handle markdown code blocks)
      let jsonStr = result.content;
      if (jsonStr.includes("```json")) {
        jsonStr = jsonStr.split("```json")[1].split("```")[0].trim();
      } else if (jsonStr.includes("```")) {
        jsonStr = jsonStr.split("```")[1].split("```")[0].trim();
      }

      try {
        parsed = JSON.parse(jsonStr);
      } catch {
        const jsonMatch = result.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("Failed to parse AI response as JSON");
        }
      }
    } else {
      throw new Error("No content in AI response");
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e) {
    console.error("simulate-card-installments error:", e);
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
