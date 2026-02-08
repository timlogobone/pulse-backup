import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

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
    console.log("AI Response:", JSON.stringify(aiResponse, null, 2));
    
    const content = aiResponse.choices?.[0]?.message?.content;

    if (!content) {
      // Check if there's a tool call response instead
      const toolCall = aiResponse.choices?.[0]?.message?.tool_calls?.[0];
      if (toolCall?.function?.arguments) {
        const result = JSON.parse(toolCall.function.arguments);
        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      
      console.error("No content in AI response. Full response:", JSON.stringify(aiResponse));
      throw new Error("No content in AI response");
    }

    // Parse JSON from response (handle markdown code blocks)
    let jsonStr = content;
    if (content.includes("```json")) {
      jsonStr = content.split("```json")[1].split("```")[0].trim();
    } else if (content.includes("```")) {
      jsonStr = content.split("```")[1].split("```")[0].trim();
    }

    let result;
    try {
      result = JSON.parse(jsonStr);
    } catch (parseErr) {
      console.error("Failed to parse JSON:", jsonStr);
      // Try to extract JSON from the content
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Failed to parse AI response as JSON");
      }
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e) {
    console.error("simulate-card-installments error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
