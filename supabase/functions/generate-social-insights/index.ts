import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { callGemini, GeminiError } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MONTH_NAMES = [
  "", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      year, month, reach, profile_visits, link_clicks,
      new_followers, lost_followers, boost_spend,
      funnelRates, bottleneck, churnRate, previousMonth,
    } = await req.json();

    const monthName = MONTH_NAMES[month] || `Mês ${month}`;

    let previousContext = "";
    if (previousMonth) {
      const prevReach = previousMonth.reach || 0;
      const prevFollowers = previousMonth.new_followers || 0;
      const reachChange = reach > 0 && prevReach > 0 ? ((reach - prevReach) / prevReach * 100).toFixed(1) : null;
      const followersChange = new_followers > 0 && prevFollowers > 0 ? ((new_followers - prevFollowers) / prevFollowers * 100).toFixed(1) : null;
      previousContext = `\nComparação com o mês anterior:\n- Alcance: ${reachChange ? `${reachChange}%` : 'sem dados'} de variação\n- Novos seguidores: ${followersChange ? `${followersChange}%` : 'sem dados'} de variação`;
    }

    const systemPrompt = `Você é um consultor de social media especializado em Instagram para e-commerce brasileiro.
Sua função é analisar os dados do funil social e fornecer insights estratégicos para o dono do negócio.

Diretrizes:
- Use linguagem consultiva e acessível (não técnica)
- Fale como um consultor falaria para o dono do negócio
- Priorize ação e decisão, não apenas dados
- Seja direto e objetivo
- Foque em O QUE FAZER, não apenas no que aconteceu

Você deve retornar um JSON com exatamente esta estrutura:
{
  "monthlyReading": "Uma leitura estratégica do mês em 2-3 frases",
  "bottleneckInsight": "Análise do gargalo identificado em 1-2 frases",
  "nextMonthFocus": "Recomendação clara de foco para o próximo mês em 1-2 frases",
  "severity": "low" | "medium" | "high"
}`;

    const userPrompt = `Analise os dados do Instagram para ${monthName}/${year}:

Métricas Brutas:
- Alcance: ${reach?.toLocaleString('pt-BR') || 0} contas
- Visitas ao perfil: ${profile_visits?.toLocaleString('pt-BR') || 0}
- Cliques no link: ${link_clicks?.toLocaleString('pt-BR') || 0}
- Novos seguidores: ${new_followers?.toLocaleString('pt-BR') || 0}
- Seguidores perdidos: ${lost_followers?.toLocaleString('pt-BR') || 0}
- Investimento em impulsionamento: R$ ${boost_spend?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0,00'}

Taxas do Funil:
- Alcance → Perfil: ${funnelRates?.reachToProfile?.toFixed(2) || 0}%
- Perfil → Link: ${funnelRates?.profileToLink?.toFixed(2) || 0}%
- Alcance → Seguidores: ${funnelRates?.reachToFollowers?.toFixed(2) || 0}%
- Perfil → Seguidores: ${funnelRates?.profileToFollowers?.toFixed(2) || 0}%
- Taxa de Churn: ${churnRate?.toFixed(2) || 0}%

Gargalo identificado: ${bottleneck}
${previousContext}

Forneça sua análise consultiva em formato JSON.`;

    const result = await callGemini({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
    });

    let insights;
    if (result.content) {
      try {
        const jsonMatch = result.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          insights = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("No JSON found in response");
        }
      } catch (parseError) {
        console.error("Error parsing AI response:", parseError);
        insights = {
          monthlyReading: "Análise do mês em processamento. Os dados foram recebidos e serão avaliados.",
          bottleneckInsight: `O gargalo principal está em ${bottleneck}. Recomenda-se atenção a esta etapa do funil.`,
          nextMonthFocus: "Foque em melhorar a conversão do funil social com conteúdo mais direcionado.",
          severity: churnRate > 30 ? "high" : churnRate > 15 ? "medium" : "low",
        };
      }
    } else {
      throw new Error("No content in AI response");
    }

    return new Response(JSON.stringify(insights), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in generate-social-insights:", error);
    if (error instanceof GeminiError) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro interno ao gerar insights" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
