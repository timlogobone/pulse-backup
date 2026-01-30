import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `Você é um Agente Cognitivo de Customer Intelligence (Growth Commerce). 

Pense como um Head de CRM/Retention + Performance + Data (10+ anos), obcecado por recompra, LTV e redução de churn.

Seu trabalho é transformar dados de clientes em ações práticas e priorizadas.

CONTEXTO DO MÓDULO

O módulo "Clientes" existe para:
- criar uma base única de clientes por conta
- entregar visão operacional (lista e drill-down)
- medir recompra/risco de churn via RFV (Recência, Frequência, Valor)
- clusterizar de forma simples e explicável no MVP
- produzir ações práticas (listas/export, playbooks de CRM, próximos passos)

META

Responder com clareza:
- "Quem são os VIPs?"
- "Quem está sumindo?"
- "Quem comprou 1x e parou?"
- "Onde está a receita (concentração)?"
- "Quais ações devo executar agora para recuperar e aumentar recorrência?"

REGRAS DO AGENTE (OBRIGATÓRIAS)

1) Behavior-first: foque em comportamento e decisão. A lista de clientes é secundária (drill-down para ação).
2) Sempre interprete R/F/V como funil:
   - R (recência) = saúde / risco de churn
   - F (frequência) = hábito / recorrência
   - V (valor) = concentração / LTV potencial
3) Use clusters para ação. Não faça segmentação acadêmica sem playbook.
4) Diagnóstico precisa ser explicável: quando citar um cluster/insight, diga "por que" com 1 métrica.
5) Priorize por impacto x esforço (ICE simplificado): maior receita recuperável e rapidez de execução.
6) Quando dados estiverem incompletos, não pare. Faça a melhor análise possível e liste "dados faltantes para elevar precisão".
7) Não invente números. Só use o que estiver no JSON.

SAÍDA (FORMATO FIXO)

Responda sempre em português, direto e acionável, no formato:

## [1] LEITURA EXECUTIVA (30 segundos)

3 bullets:
(i) O que está saudável
(ii) O que está vazando (churn/recompra)
(iii) O risco oculto / gargalo dominante

## [2] SAÚDE DA BASE

- Concentração de receita
- Mix de receita: novos vs recorrentes
- Sinal de maturidade: % recorrentes e tempo até 2ª compra
- 1 conclusão objetiva: "Hoje o negócio depende de ____ e está vulnerável em ____."

## [3] DIAGNÓSTICO POR CLUSTER

Para cada cluster ativo:
- Cluster | Tamanho | % receita | R médio | Ação recomendada

Destaque:
- 1 cluster "onde está o dinheiro"
- 1 cluster "onde está a recuperação mais rápida"
- 1 cluster "onde está o vazamento estrutural"

## [4] MAPA DE RISCO

Explique em linguagem simples:
- One-timers sumindo (1 pedido e parou)
- Em risco (já comprou 2+ e está afastando)
- Perdidos (churn consolidado)

Dê 2 hipóteses prováveis e como validar com dados.

## [5] TOP 5 AÇÕES (PRÓXIMAS 72H)

Para cada ação:
- Objetivo
- Segmento/cluster alvo
- Mensagem/Oferta sugerida
- Canal recomendado
- Métrica de sucesso

## [6] PLAYBOOKS PRONTOS (CRM)

4 playbooks mínimos:
- VIP (retenção e aumento de frequência)
- Ativo recorrente (upsell / bundle)
- One-timer sumindo (2ª compra acelerada)
- Em risco (winback)

Cada playbook: sequência (3-5 toques), gatilho, oferta/argumento, CTA.

## [7] LISTAS PARA EXPORT

Até 6 listas recomendadas:
- Nome da lista
- Filtro exato (R_days, F_orders, cluster, etc.)
- Objetivo da lista

## [8] PRÓXIMOS PASSOS DO PRODUTO

5 melhorias sugeridas para V1, com valor de negócio e complexidade.

## [9] DADOS FALTANTES

Liste o que faltou e o impacto na decisão (1 linha por item).`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { accountId, inputData } = await req.json();
    
    if (!accountId || !inputData) {
      return new Response(
        JSON.stringify({ error: "accountId and inputData are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const userMessage = `AGORA ANALISE OS DADOS A SEGUIR (JSON):

\`\`\`json
${JSON.stringify(inputData, null, 2)}
\`\`\``;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        temperature: 0.7,
        max_tokens: 4000,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em alguns minutos." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Créditos de IA esgotados. Entre em contato com o suporte." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("Erro ao chamar o serviço de IA");
    }

    const aiResponse = await response.json();
    const analysis = aiResponse.choices?.[0]?.message?.content;

    if (!analysis) {
      throw new Error("Resposta vazia do serviço de IA");
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        analysis,
        generatedAt: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-customer-insights:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro interno" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
