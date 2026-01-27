

## Plano: Correções e Melhorias na Aba Vendas

### Problemas Identificados

| # | Problema | Causa Raiz |
|---|----------|------------|
| 1 | "Produtos Vendidos" mostra ∞ | Bug de tipagem: `p.qtd` é string no JSONB, cálculo `Number(string)` falha sem conversão explícita |
| 2 | Gráfico "Quantidade de produtos vendidos por dia" com valores incorretos | Mesma causa: soma de strings em vez de números |
| 3 | Gráficos de pizza pequenos e mal organizados | Layout 3 colunas, tamanho h-40 w-40, legendas cortadas |
| 4 | "Ticket Médio vs Quantidade por Produto" não funciona | Dados incorretos vindos do hook (mesmo bug de tipagem) |
| 5 | Tabelas Região/Estado cortando linhas | max-h-[350px] insuficiente para 8 linhas |
| 6 | Taxa de conversão sem valores nos pontos | Gráfico não exibe labels de dados |
| 7 | Tabelas Categoria e Cidade mostram poucas linhas | max-h-[350px] insuficiente para 10 linhas |
| 8 | Falta card de IA Cognitiva | Componente não está integrado na SalesTab |

---

### Solução Técnica por Item

#### 1 e 2. Corrigir Contagem de Produtos (useSalesAnalysis.ts)

**Linhas 411-414 e 513-524**: O campo `qtd` está armazenado como STRING no JSONB. Verificação no banco confirmou: `"qtd":1` sem aspas no JSON original, mas o Supabase interpreta como string em algumas operações.

```typescript
// ANTES (linha 412):
produtos.forEach((p: any) => {
  const qty = p.qtd || 1;
  // ...
});

// DEPOIS:
produtos.forEach((p: any) => {
  const qty = Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
  const value = Number(p.valor) || Number(p.preco) || Number(p.price) || 0;
  // ...
});
```

**Mesma correção nas linhas 513, 621-624 e 701-735** para garantir que todos os cálculos de produtos usem Number().

---

#### 3. Melhorar Gráficos de Pizza (SalesBreakdownCharts.tsx)

**Mudanças**:
1. Layout 2 colunas (2 gráficos por linha)
2. Adicionar 4º gráfico: "Faturamento por Dia da Semana"
3. Aumentar tamanho dos gráficos (h-72)
4. Legendas laterais com explicação completa

```typescript
// DEPOIS - Grid 2 colunas
<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
  <DonutChartCard title="UF que mais compram" data={byState} legendLimit={10} />
  <DonutChartCard title="Método de pagamento" data={byPaymentMethod} legendLimit={5} />
  <DonutChartCard title="Faturamento por Categoria" data={byCategory} legendLimit={8} />
  <DonutChartCard title="Faturamento por Dia da Semana" data={byWeekday} legendLimit={7} />
</div>

// Novo componente interno DonutChartCard com:
// - Height aumentado para h-[320px]
// - innerRadius: 55, outerRadius: 90
// - Legenda lateral com valor + porcentagem
```

Para o 4º gráfico, precisamos passar `byWeekday` já existente no hook e convertê-lo para formato BreakdownItem.

---

#### 4. Corrigir Scatter Chart (SalesProductScatterChart.tsx + useSalesAnalysis.ts)

O problema está na origem dos dados (linhas 726-736). Após aplicar a correção do Number(), os dados do scatter chart estarão corretos.

---

#### 5. Aumentar Altura das Tabelas Região/Estado (SalesRegionStateTables.tsx)

```typescript
// ANTES (linha 222):
<div className="overflow-x-auto max-h-[350px] overflow-y-auto">

// DEPOIS (para 8 linhas visíveis + header):
<div className="overflow-x-auto max-h-[420px] overflow-y-auto">
```

Mesma alteração na linha 353 para a tabela de Estados.

---

#### 6. Adicionar Labels nos Pontos do Gráfico de Conversão (SalesConversionChart.tsx)

```typescript
// ADICIONAR LabelList no componente Area
<Area
  type="monotone"
  dataKey="convRate"
  // ...
>
  <LabelList 
    dataKey="convRate" 
    position="top" 
    formatter={(value: number) => `${value.toFixed(2)}%`}
    fill="hsl(var(--foreground))"
    fontSize={10}
    offset={8}
  />
</Area>
```

---

#### 7. Aumentar Altura das Tabelas Categoria e Cidade

**SalesCategoryTable.tsx (linha 137)**:
```typescript
// ANTES:
<div className="overflow-x-auto max-h-[350px] overflow-y-auto">

// DEPOIS (para 10 linhas):
<div className="overflow-x-auto max-h-[480px] overflow-y-auto">
```

**SalesCityTable.tsx (linha 155)**:
```typescript
// ANTES:
<div className="overflow-x-auto max-h-[350px] overflow-y-auto">

// DEPOIS:
<div className="overflow-x-auto max-h-[480px] overflow-y-auto">
```

---

#### 8. Adicionar Card de IA Cognitiva (SalesTab.tsx)

```typescript
// Adicionar import
import { DailyInsightsCard } from "@/components/daily/DailyInsightsCard";
import { getDaysInMonth } from "date-fns";

// No início do componente, após buscar os dados:
const currentDay = endDate.getDate();
const daysInMonth = getDaysInMonth(endDate);

// Adicionar no topo do return (antes dos Filters):
<DailyInsightsCard
  year={endDate.getFullYear()}
  month={endDate.getMonth() + 1}
  currentDay={currentDay}
  daysInMonth={daysInMonth}
  mtdTotals={{
    revenue: data?.totalRevenue || 0,
    spend: 0, // Não temos spend na aba de vendas
    sessions: 0,
    orders_approved: data?.totalOrders || 0,
    roas: null,
    cps: null,
    conv_rate: null,
    ticket: data?.avgTicket || null,
  }}
  plannedData={null}
  weeklyMetrics={[]}
/>
```

---

### Resumo das Mudanças

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| `src/hooks/useSalesAnalysis.ts` | Modificar | Adicionar Number() em todas as extrações de `qtd` e `valor` |
| `src/components/sales/SalesBreakdownCharts.tsx` | Modificar | Layout 2 colunas, gráficos maiores, legendas laterais, 4º gráfico |
| `src/components/sales/SalesRegionStateTables.tsx` | Modificar | Aumentar max-h para 420px (8 linhas) |
| `src/components/sales/SalesConversionChart.tsx` | Modificar | Adicionar LabelList com valores nos pontos |
| `src/components/sales/SalesCategoryTable.tsx` | Modificar | Aumentar max-h para 480px (10 linhas) |
| `src/components/sales/SalesCityTable.tsx` | Modificar | Aumentar max-h para 480px (10 linhas) |
| `src/components/sales/SalesTab.tsx` | Modificar | Integrar DailyInsightsCard no topo |

---

### Resultado Esperado

| Item | Antes | Depois |
|------|-------|--------|
| Produtos Vendidos | ∞ | 1.423 (número real) |
| Gráfico Produtos/Dia | 300.000+ | 50-100 (valores reais) |
| Gráficos de pizza | 3 pequenos em linha | 4 grandes em grid 2x2 |
| Scatter Chart | Pontos zerados | Distribuição correta de produtos |
| Tabelas Região/Estado | 5 linhas visíveis | 8 linhas visíveis |
| Taxa de Conversão | Sem labels | Labels em cada ponto |
| Tabelas Categoria/Cidade | 6-7 linhas | 10 linhas visíveis |
| Card IA | Não existe | Diagnóstico/Risco/Prioridade |

