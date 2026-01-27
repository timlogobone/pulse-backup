

## Plano: Insights de IA Contextuais por Aba

### Problema Principal

O card de "Insight da I.A" atualmente:
1. Mostra "Risco da Meta" sem buscar dados de planejamento (`plannedData={null}` em todas as abas)
2. Usa o mesmo prompt genérico para todas as abas (focado em métricas diárias)
3. Não está implementado nas abas "Resumo 12 Meses" e "Tráfego do Site"

### Solução Proposta

Criar um sistema de insights contextuais onde cada aba recebe análises específicas baseadas nos dados que estão sendo visualizados.

---

### Arquitetura da Solução

```text
┌─────────────────────────────────────────────────────────────────┐
│                        Edge Function                            │
│              generate-contextual-insights                       │
├─────────────────────────────────────────────────────────────────┤
│  Recebe: context ("sales"|"traffic"|"overview"|"monthly")       │
│  + dados MTD + dados de planejamento + dados específicos        │
│                                                                 │
│  Retorna: Diagnóstico + Risco + Prioridade contextualizados     │
└─────────────────────────────────────────────────────────────────┘
                              ▲
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
   ┌────┴────┐          ┌────┴────┐          ┌────┴────┐
   │ Vendas  │          │ Tráfego │          │ Resumo  │
   │  Tab    │          │  Tab    │          │ 12M Tab │
   └─────────┘          └─────────┘          └─────────┘
```

---

### Mudanças por Componente

#### 1. Nova Edge Function: `generate-contextual-insights`

Criar uma nova Edge Function que aceita um parâmetro `context` para gerar insights específicos:

```typescript
interface ContextualInsightRequest {
  context: "sales" | "traffic" | "overview" | "monthly-trends";
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  // Dados comuns
  mtd: { revenue, spend, sessions, orders, roas, ticket, convRate };
  // Planejamento (buscado do plan_month_drivers)
  planned: { revenue, spend, orders, sessions, roas } | null;
  // Dados específicos por contexto
  contextData: {
    // Para "sales": topProducts, topCategories, avgProductPrice
    // Para "traffic": funnelRates, channelDistribution, bounceRate
    // Para "monthly-trends": currentMonthVsAvg, trend3m, bestMonth
  };
}
```

**Prompts diferenciados por contexto:**

| Contexto | Foco do Diagnóstico | Foco do Risco | Foco da Prioridade |
|----------|---------------------|---------------|---------------------|
| **sales** | Performance de vendas (receita, ticket, produtos) | Gap vs meta de vendas | Otimização de categorias/produtos |
| **traffic** | Qualidade do tráfego (sessões, conversão, funil) | Gargalos no funil de conversão | Melhoria de taxa de conversão |
| **overview** | Visão geral de performance | Risco consolidado (todos KPIs) | Ação prioritária global |
| **monthly-trends** | Mês atual vs histórico | Tendência negativa vs positivo | Oportunidade baseada em sazonalidade |

---

#### 2. Hook: `useContextualInsights`

Novo hook que:
- Busca dados de planejamento do mês atual (`plan_month_drivers`)
- Calcula métricas derivadas usando `calculateMetricsFromDrivers`
- Envia dados para a Edge Function com o contexto apropriado

```typescript
export function useContextualInsights({
  context: "sales" | "traffic" | "overview" | "monthly-trends",
  year: number,
  month: number,
  mtdData: MtdData,
  contextData?: ContextSpecificData
}) {
  // Buscar planejamento do mês
  const { data: drivers } = useMonthDrivers(year);
  const monthDriver = drivers?.find(d => d.month === month);
  
  // Calcular metas
  const plannedData = monthDriver 
    ? calculateMetricsFromDrivers(monthDriver)
    : null;
  
  // Chamar edge function com contexto
  return useQuery({
    queryKey: ["contextual-insights", context, year, month, dataHash],
    queryFn: () => invokeContextualInsights({ context, planned: plannedData, ... })
  });
}
```

---

#### 3. Componente: `ContextualInsightsCard`

Novo componente ou extensão do `DailyInsightsCard` que:
- Aceita `context` como prop
- Exibe títulos e ícones adequados ao contexto
- Mostra tooltip explicando o contexto da análise

**Props:**
```typescript
interface ContextualInsightsCardProps {
  context: "sales" | "traffic" | "overview" | "monthly-trends";
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  mtdData: MtdData;
  contextData?: ContextSpecificData;
}
```

---

#### 4. Integração por Aba

##### Aba "Análises Gerais" (OverviewPage.tsx)
- Mudar de `DailyInsightsCard` para `ContextualInsightsCard`
- Passar `context="overview"`
- Incluir dados de planejamento buscados via `useMonthDrivers`

##### Aba "Vendas" (SalesTab.tsx)
- Passar `context="sales"`
- Adicionar `contextData` com: top 5 produtos, top 5 categorias, média de produtos por pedido

##### Aba "Resumo 12 Meses" (MonthlyTrendsSection.tsx)
- Adicionar `ContextualInsightsCard` no topo
- Passar `context="monthly-trends"`
- Adicionar `contextData` com: performance mês atual vs média 12m, tendência 3 meses

##### Aba "Tráfego do Site" (TrafficTab.tsx)
- Adicionar `ContextualInsightsCard` no topo
- Passar `context="traffic"`
- Adicionar `contextData` com: taxas do funil, distribuição de canais, taxa de rejeição

---

### Arquivos a Criar/Modificar

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| `supabase/functions/generate-contextual-insights/index.ts` | **Criar** | Nova Edge Function com prompts contextuais |
| `src/hooks/useContextualInsights.ts` | **Criar** | Hook que busca planejamento e chama a função |
| `src/components/overview/ContextualInsightsCard.tsx` | **Criar** | Componente genérico para insights contextuais |
| `src/pages/app/OverviewPage.tsx` | Modificar | Usar novo componente na aba "Análises Gerais" |
| `src/components/sales/SalesTab.tsx` | Modificar | Usar novo componente com context="sales" |
| `src/components/overview/MonthlyTrendsSection.tsx` | Modificar | Adicionar insights com context="monthly-trends" |
| `src/components/traffic/TrafficTab.tsx` | Modificar | Adicionar insights com context="traffic" |

---

### Exemplos de Insights por Contexto

#### Vendas (sales)
- **Diagnóstico**: "Ticket médio de R$ 652 está 15% acima da meta planejada (R$ 567). A categoria 'Blusas' representa 45% do faturamento."
- **Risco**: "6 dias restantes. Faturamento MTD 8% abaixo da meta pro-rata. Necessário R$ 12.500/dia para fechar no target."
- **Prioridade**: "Aumentar conversão em 'Vestidos' (2.1% vs média 3.5%) pode gerar +R$ 8.000 até fim do mês."

#### Tráfego (traffic)
- **Diagnóstico**: "Taxa de conversão geral de 2.8% está na média de mercado (2.5%-3.5%). Funil perde 65% entre carrinho e checkout."
- **Risco**: "Tráfego orgânico caiu 12% vs mês anterior. Dependência de mídia paga aumentou para 78% das sessões."
- **Prioridade**: "Otimizar checkout mobile (62% das desistências) pode aumentar pedidos em até 15%."

#### Resumo 12 Meses (monthly-trends)
- **Diagnóstico**: "Janeiro 2026 está 5% acima da média dos últimos 12 meses. Melhor mês foi Novembro 2025 (Black Friday)."
- **Risco**: "Tendência de queda nos últimos 3 meses: -3% ao mês. Fevereiro historicamente é 18% mais fraco."
- **Prioridade**: "Preparar campanhas para Carnaval (pico histórico de +22% na semana) pode compensar tendência negativa."

---

### Resultado Esperado

| Aba | Antes | Depois |
|-----|-------|--------|
| Vendas | Risco genérico sem meta | Risco calculado vs planejamento + insights de produtos |
| Análises Gerais | Insights genéricos | Visão consolidada com meta do mês |
| Resumo 12 Meses | Sem insights | Análise de tendências e sazonalidade |
| Tráfego do Site | Sem insights | Análise de funil e qualidade do tráfego |

