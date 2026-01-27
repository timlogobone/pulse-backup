

## Plano: Correções e Melhorias no Painel de Análises Overview

### Problemas Identificados

| # | Problema | Causa Raiz |
|---|----------|------------|
| 1 | Dados financeiros sem 2 casas decimais | Função `formatCurrency` em vários componentes usa `minimumFractionDigits: 0` |
| 2 | Cards não obedecem range de data selecionado | Hooks `useCustomerAnalysis`, `useBreakdownAnalysis`, `useProductAnalysis` recebem `(year, month)` em vez das datas completas `(startDate, endDate)` |
| 3 | Legenda do gráfico "Distribuição de Receita" cortada | Gráfico de pizza com `labelLine={false}` e labels internos que ultrapassam os limites |
| 4 | Gráficos pequenos em "Análise de Segmentos" | ChartContainer com `h-40 w-40` fixo é muito compacto |
| 5 | Análise de Produtos mostra "Produto Desconhecido" | Código busca `produto.nome` mas Wbuy usa `produto.produto` |
| 6 | Desempenho de Cupons não funciona | Código busca `cupom.codigo` mas Wbuy usa `cupom.cupom` |
| 7 | Produtos por Novos/Recorrentes não funciona | Mesma causa do item 5 |
| 8 | Falta card de Insights da IA Cognitiva | Componente `DailyInsightsCard` não está integrado na OverviewPage |

---

### Solução Técnica por Item

#### 1. Formatação de Valores Financeiros (2 Casas Decimais)

**Arquivos**: `CustomerAnalysisSection.tsx`, `BreakdownPieCharts.tsx`, `ProductTables.tsx`

Atualizar a função `formatCurrency`:

```typescript
// ANTES:
minimumFractionDigits: 0,
maximumFractionDigits: 0,

// DEPOIS:
minimumFractionDigits: 2,
maximumFractionDigits: 2,
```

---

#### 2. Cards Respeitando Range de Data

**Arquivos**: 
- `OverviewPage.tsx` - Passar `startDate`/`endDate` em vez de `year`/`month`
- `useCustomerAnalysis.ts` - Refatorar para aceitar `startDate`/`endDate`
- `useBreakdownAnalysis.ts` - Refatorar para aceitar `startDate`/`endDate`
- `useProductAnalysis.ts` - Refatorar para aceitar `startDate`/`endDate`
- `CustomerAnalysisSection.tsx` - Atualizar props

**Mudança no OverviewPage.tsx** (linhas 195-197):

```typescript
// ANTES:
const { data: customerData, isLoading: customerLoading } = useCustomerAnalysis(year, month);
const { data: breakdownData, isLoading: breakdownLoading } = useBreakdownAnalysis(year, month);
const { data: productData, isLoading: productLoading } = useProductAnalysis(year, month);

// DEPOIS:
const { data: customerData, isLoading: customerLoading } = useCustomerAnalysis(startDate, endDate);
const { data: breakdownData, isLoading: breakdownLoading } = useBreakdownAnalysis(startDate, endDate);
const { data: productData, isLoading: productLoading } = useProductAnalysis(startDate, endDate);
```

**Mudança nos Hooks** - Refatorar assinatura:

```typescript
// ANTES:
export function useCustomerAnalysis(year: number, month: number)

// DEPOIS:
export function useCustomerAnalysis(startDate: Date, endDate: Date)
```

---

#### 3. Legenda do Gráfico "Distribuição de Receita" Cortada

**Arquivo**: `CustomerAnalysisSection.tsx` (linhas 162-184)

O problema é que os labels do gráfico de pizza estão sendo cortados. Solução: Mover as legendas para fora do gráfico, similar ao padrão usado em `BreakdownPieCharts.tsx`.

```typescript
// DEPOIS - Layout horizontal com legenda lateral
<div className="flex gap-4">
  <ChartContainer config={chartConfig} className="h-36 w-36">
    <PieChart>
      <Pie
        data={pieData}
        cx="50%"
        cy="50%"
        innerRadius={35}
        outerRadius={55}
        paddingAngle={2}
        dataKey="value"
      >
        <Cell fill={COLORS.new} />
        <Cell fill={COLORS.returning} />
      </Pie>
      <ChartTooltip content={...} />
    </PieChart>
  </ChartContainer>
  
  {/* Legenda externa */}
  <div className="flex flex-col justify-center gap-2">
    {pieData.map((item, index) => (
      <div key={item.name} className="flex items-center gap-2">
        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: index === 0 ? COLORS.new : COLORS.returning }} />
        <span className="text-sm">{item.name}: {item.pct.toFixed(1)}%</span>
      </div>
    ))}
  </div>
</div>
```

---

#### 4. Melhorar UX Visual dos Gráficos de Segmentos

**Arquivo**: `BreakdownPieCharts.tsx` (linhas 60-105)

Aumentar o tamanho dos gráficos e melhorar o layout:

```typescript
// ANTES (linha 67):
<ChartContainer config={chartConfig} className="h-40 w-40 mx-auto lg:mx-0">

// DEPOIS:
<ChartContainer config={chartConfig} className="h-52 w-52 mx-auto lg:mx-0">

// ANTES (Pie radii):
innerRadius={30}
outerRadius={55}

// DEPOIS:
innerRadius={45}
outerRadius={80}

// ANTES (legenda max-width):
<span className="truncate max-w-[100px]">{item.name}</span>

// DEPOIS:
<span className="truncate max-w-[150px]">{item.name}</span>
```

Também aumentar altura da card para `h-72` e exibir até 8 itens na legenda.

---

#### 5 e 7. Corrigir Extração de Nome do Produto

**Arquivo**: `useProductAnalysis.ts` (linhas 86-90)

O campo correto no Wbuy é `produto.produto`:

```typescript
// ANTES:
const name = product.nome || product.name || product.title || "Produto Desconhecido";
const qty = product.quantidade || product.quantity || 1;
const price = product.preco || product.price || product.valor || 0;

// DEPOIS:
const name = product.produto || product.nome || product.name || product.title || "Produto Desconhecido";
const qty = Number(product.qtd) || Number(product.quantidade) || Number(product.quantity) || 1;
const price = Number(product.valor) || Number(product.preco) || Number(product.price) || 0;
```

---

#### 6. Corrigir Extração de Código do Cupom

**Arquivo**: `useProductAnalysis.ts` (linha 116)

O campo correto no Wbuy é `cupom.cupom`:

```typescript
// ANTES:
const couponCode = rawData?.cupom?.codigo || rawData?.coupon?.code || rawData?.coupon_code;

// DEPOIS:
const couponCode = rawData?.cupom?.cupom || rawData?.cupom?.codigo || rawData?.coupon?.code || rawData?.coupon_code;
```

---

#### 8. Adicionar Card de Insights da IA Cognitiva

**Arquivo**: `OverviewPage.tsx`

Importar e adicionar o `DailyInsightsCard` (ou criar variante para Overview):

```typescript
// Adicionar import
import { DailyInsightsCard } from "@/components/daily/DailyInsightsCard";

// No TabsContent "analises-gerais", após OverviewCharts:
<DailyInsightsCard
  year={startDate.getFullYear()}
  month={startDate.getMonth() + 1}
  currentDay={endDate.getDate()}
  daysInMonth={getDaysInMonth(endDate)}
  mtdTotals={{
    revenue: metrics?.revenueApproved?.value || 0,
    spend: metrics?.totalSpend?.value || 0,
    sessions: metrics?.sessions?.value || 0,
    orders_approved: metrics?.ordersInvoiced?.value || 0,
    roas: metrics?.roasInvoiced?.value || null,
    cps: metrics?.cps?.value || null,
    conv_rate: metrics?.conversionRate?.value || null,
    ticket: metrics?.avgTicketApproved?.value || null,
  }}
  plannedData={null}
  weeklyMetrics={[]}
/>
```

---

### Resumo das Mudanças

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| `src/components/overview/CustomerAnalysisSection.tsx` | Modificar | Ajustar formatCurrency para 2 decimais + fix legenda do pie chart |
| `src/components/overview/BreakdownPieCharts.tsx` | Modificar | Ajustar formatCurrency + aumentar tamanho dos gráficos |
| `src/components/overview/ProductTables.tsx` | Modificar | Ajustar formatCurrency para 2 decimais |
| `src/hooks/useCustomerAnalysis.ts` | Modificar | Aceitar `startDate`/`endDate` em vez de `year`/`month` |
| `src/hooks/useBreakdownAnalysis.ts` | Modificar | Aceitar `startDate`/`endDate` em vez de `year`/`month` |
| `src/hooks/useProductAnalysis.ts` | Modificar | Aceitar `startDate`/`endDate` + corrigir extração de `produto.produto` e `cupom.cupom` |
| `src/pages/app/OverviewPage.tsx` | Modificar | Passar datas corretas + adicionar DailyInsightsCard |

---

### Resultado Esperado

| Item | Antes | Depois |
|------|-------|--------|
| Valores financeiros | R$ 93.977 | R$ 93.977,00 |
| Range de data | Sempre mês inteiro | Respeita seleção do usuário |
| Legenda pie chart | Cortada | Legenda lateral visível |
| Gráficos de segmentos | Pequenos (h-40) | Maiores (h-52) e mais legíveis |
| Nome do produto | "Produto Desconhecido" | "Blusão de Tule - Garden" |
| Cupons | "Sem dados de cupons" | Lista de cupons usados |
| IA Cognitiva | Não existe | Card com Diagnóstico/Risco/Prioridade |

