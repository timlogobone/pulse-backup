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
    const { image_base64, image_mime_type, spreadsheet_text } = await req.json();

    if (!image_base64 && !spreadsheet_text) {
      return new Response(
        JSON.stringify({ error: "Nenhum arquivo enviado" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `Você é um especialista em planejamento de e-commerce. 
O usuário vai enviar uma imagem de uma planilha/tabela de planejamento anual OU o conteúdo textual de uma planilha Excel.

Extraia os dados mensais (janeiro a dezembro) dos seguintes drivers:
- retention_rate: Taxa de retenção (%)
- approval_rate: Taxa de aprovação (%)
- conv_rate: Taxa de conversão (%)
- ticket: Ticket médio (R$)
- cps_media: CPS mídia (R$)
- spend_media: Investimento mídia (R$)
- spend_grupos: Investimento grupos/influencers (R$)
- spend_impulso: Investimento impulso/outros (R$)
- sessions_organic: Sessões orgânicas (número)

REGRAS:
- Se um campo não estiver visível ou presente, retorne null para ele
- Valores percentuais devem ser retornados como número (ex: 2.5 para 2,5%)
- Valores monetários sem centavos podem ser arredondados
- Se o conteúdo não contiver dados de planejamento, retorne um erro explicativo
- Tente identificar sinônimos comuns: "tx conversão" = conv_rate, "CPA" pode indicar spend_media, "recompra" = retention_rate, etc.
- Meses podem estar abreviados (Jan, Fev, etc.) ou como números (1, 2, 3...)
- Para planilhas Excel, os dados virão como texto tabulado (TSV). Analise as linhas e colunas para identificar os meses e drivers.`;

    // Build user content based on input type
    const userContent: any[] = [];

    if (spreadsheet_text) {
      userContent.push({
        type: "text",
        text: `Analise o conteúdo desta planilha de planejamento e extraia os dados mensais dos drivers.\n\nConteúdo da planilha:\n${spreadsheet_text}`,
      });
    } else {
      userContent.push(
        {
          type: "text",
          text: "Analise esta imagem de planejamento e extraia os dados mensais dos drivers.",
        },
        {
          type: "image_url",
          image_url: {
            url: `data:${image_mime_type || "image/png"};base64,${image_base64}`,
          },
        }
      );
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_planning_data",
              description: "Retorna os dados de planejamento extraídos, organizados por mês.",
              parameters: {
                type: "object",
                properties: {
                  months: {
                    type: "array",
                    description: "Array com 12 objetos, um para cada mês (janeiro=1 a dezembro=12)",
                    items: {
                      type: "object",
                      properties: {
                        month: { type: "number", description: "Número do mês (1-12)" },
                        retention_rate: { type: "number", nullable: true, description: "Taxa de retenção (%)" },
                        approval_rate: { type: "number", nullable: true, description: "Taxa de aprovação (%)" },
                        conv_rate: { type: "number", nullable: true, description: "Taxa de conversão (%)" },
                        ticket: { type: "number", nullable: true, description: "Ticket médio (R$)" },
                        cps_media: { type: "number", nullable: true, description: "CPS mídia (R$)" },
                        spend_media: { type: "number", nullable: true, description: "Investimento mídia (R$)" },
                        spend_grupos: { type: "number", nullable: true, description: "Investimento grupos (R$)" },
                        spend_impulso: { type: "number", nullable: true, description: "Investimento impulso (R$)" },
                        sessions_organic: { type: "number", nullable: true, description: "Sessões orgânicas" },
                      },
                      required: ["month"],
                    },
                  },
                  notes: {
                    type: "string",
                    description: "Observações sobre a extração: campos não encontrados, possíveis imprecisões, etc.",
                  },
                },
                required: ["months", "notes"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "extract_planning_data" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em alguns instantes." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Créditos insuficientes. Adicione créditos ao workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(
        JSON.stringify({ error: "Erro ao processar imagem com IA" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall?.function?.arguments) {
      return new Response(
        JSON.stringify({ error: "IA não conseguiu extrair dados da imagem. Verifique se a imagem contém uma tabela de planejamento." }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const extracted = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(extracted), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("extract-planning error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
