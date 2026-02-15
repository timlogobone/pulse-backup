

## 5 ajustes na aba "Resumo 12 Meses"

### 1. Card "Pedidos por Faixa de Valor" -- mover para o final e tornar minimizavel

Atualmente esta entre o RevenueDecomposition e o TicketMixChart. Sera movido para depois dos graficos (final da pagina) e envolto com `Collapsible` (mesmo padrao dos outros cards), iniciando fechado.

**Arquivo:** `src/components/overview/MonthlyTrendsSection.tsx`
- Mover `<OrdersAboveValueTable>` e `<TicketMixChart>` para depois do grid de graficos

**Arquivo:** `src/components/overview/OrdersAboveValueTable.tsx`
- Envolver com `Collapsible`, `CollapsibleTrigger` no header, `CollapsibleContent` no conteudo
- Estado `open` iniciando `false`

---

### 2. Input de faixa com atalho numerico (digitar um valor e gerar faixas automaticas)

Quando o usuario digitar um unico numero (ex: "100"), o sistema gera breakpoints automaticos: `[0, 100, 200, 300, 400, 500]` (de 0 ate 5x o valor, em incrementos do valor digitado). Se digitar "200": `[0, 200, 400, 600, 800, 1000]`.

**Arquivo:** `src/lib/ticketRanges.ts`
- Atualizar `parseBreakpointsInput`: se o input resultar em apenas 1 numero, tratar como "step" e gerar array automatico de 0 ate 5x o valor

---

### 3. Aba "Por Mes" -- restaurar input de valor minimo independente

A aba "Por Mes" tem uma analise diferente: quantos pedidos e quanto em valor foram feitos **acima de X valor**, por mes. Hoje esta usando `breakpoints[0]` como threshold, o que nao faz sentido (sempre 0).

**Arquivo:** `src/components/overview/OrdersAboveValueTable.tsx`
- Adicionar um campo `Input` separado dentro da aba "Por Mes" para definir o valor minimo (ex: "Pedidos acima de R$___")
- Estado local `thresholdValue` (default 500) independente dos breakpoints
- Passar esse valor para `useOrdersByMonth(thresholdValue)` em vez de `breakpoints[0]`

---

### 4. Legenda da linha no Mix de Ticket

A linha azul no grafico e o **Ticket Mediano** (mediana dos valores de pedido no mes), mas nao fica claro. Ja existe uma legenda abaixo do grafico com "Mediano", mas o titulo do card tambem sera atualizado.

**Arquivo:** `src/components/overview/TicketMixChart.tsx`
- Titulo ja diz "Ticket Mediano" -- manter
- Adicionar tooltip explicativo: "(valor central dos pedidos, menos sensivel a outliers que a media)"
- Garantir que a legenda "Ticket Mediano" esteja visivel com icone de linha tracejada

---

### 5. MoM badge nos graficos -- corrigir clareza

O `VariationBadge` mostra a variacao percentual entre o ultimo e o penultimo mes, mas pode mostrar numeros estranhos quando os valores sao muito pequenos ou zero. Melhorias:

**Arquivo:** `src/components/shared/VariationBadge.tsx`
- Adicionar tooltip explicando: "Variacao vs. mes anterior (MoM)"
- Limitar casas decimais a 1 (ja esta)
- Tratar edge cases: se previous < 1 para metricas financeiras, mostrar "—" em vez de percentuais enormes

**Arquivo:** `src/components/overview/MonthlyTrendsSection.tsx`
- Adicionar label "vs. mes ant." ao lado do badge para contexto visual

---

### Secao tecnica

**Arquivos editados:**
- `src/components/overview/MonthlyTrendsSection.tsx` -- reordenar componentes, label MoM
- `src/components/overview/OrdersAboveValueTable.tsx` -- Collapsible + input threshold separado na aba "Por Mes"
- `src/components/overview/TicketMixChart.tsx` -- legenda mais clara
- `src/components/shared/VariationBadge.tsx` -- tooltip + edge case handling
- `src/lib/ticketRanges.ts` -- logica de atalho numerico (1 valor = step)

