
# Plano de Correções — Módulo de Taxas

## Resumo das Correções Solicitadas

1. **Valores financeiros com 2 casas decimais** em todas as abas (padrão do projeto)
2. **Tooltips explicativos** nos cards de KPI da aba "Visão Geral"
3. **Simulador com IA integrada** para cálculos avançados e recomendação de desconto Pix ideal
4. **UX melhorada** na aba "Parcelas & Meios" — tabelas mais claras e legíveis
5. **Mais opções de período** no seletor de datas (7d, 14d, 60d, 90d, mês atual, mês anterior, personalizado)

---

## 1. Valores Financeiros com 2 Casas Decimais

**Arquivos afetados:**
- `src/components/fees/FeesKPICards.tsx`
- `src/components/fees/FeesMethodTable.tsx`
- `src/components/fees/FeesInstallmentsTable.tsx`
- `src/components/fees/FeesSimulator.tsx`
- `src/components/fees/FeesTimeChart.tsx`
- `src/components/fees/FeesDistributionChart.tsx`

**Alteração:**
Modificar todas as funções `formatCurrency` para usar `minimumFractionDigits: 2` e `maximumFractionDigits: 2` em vez de `0`:

```typescript
function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
```

---

## 2. Tooltips Explicativos nos Cards de KPI

**Arquivo afetado:** `src/components/fees/FeesKPICards.tsx`

**Alteração:**
Adicionar tooltips descritivos para cada card explicando:

| Card | Tooltip |
|------|---------|
| Receita Faturada | "Soma do subtotal dos pedidos faturados (enviados/entregues) no período. Exclui frete e descontos." |
| Taxas Estimadas | "Total de taxas de gateway estimadas com base nas regras configuradas por método de pagamento e parcelas." |
| % da Receita | "Proporção das taxas em relação à receita faturada. Quanto menor, melhor para sua margem." |
| Lojista Paga | "Taxas absorvidas pelo lojista conforme configuração de absorption_mode." |
| Cliente Paga | "Juros (acréscimos) repassados ao cliente em compras parceladas." |
| Taxa/Pedido | "Média de taxa por pedido = Taxas Estimadas / Quantidade de Pedidos." |

**Implementação:**
- Envolver cada card com `Tooltip` do Radix UI
- Mostrar o tooltip no hover do título do card

---

## 3. Simulador com IA Integrada

**Arquivos afetados:**
- `src/components/fees/FeesSimulator.tsx`
- Criar edge function: `supabase/functions/simulate-pix-discount/index.ts`

**Funcionalidade aprimorada:**
1. Manter o slider manual para simulação rápida
2. Adicionar botão "Calcular com IA" que:
   - Envia dados de taxas atuais, ticket médio, share atual de Pix/Cartão
   - A IA calcula:
     - **Desconto Pix ideal** (considerando economia de taxa vs perda de margem)
     - **Break-even**: até quanto de desconto faz sentido financeiro
     - **Cenário projetado**: quantos pedidos migrariam e economia resultante

**Lógica de cálculo (prompt para IA):**
```text
Você é um analista financeiro de e-commerce.

DADOS ATUAIS:
- Receita total: R$ X
- Share Pix: Y%
- Share Cartão: Z%
- Taxa média Pix: A%
- Taxa média Cartão: B%
- Ticket médio: R$ C

OBJETIVO:
1. Calcule o desconto máximo viável para Pix (break-even), onde:
   desconto_pix <= (taxa_cartao - taxa_pix)
   
2. Estime migração de share se oferecer desconto de D%
   (use elasticidade conservadora: cada 1% de desconto migra 2-3pp de share)

3. Retorne:
   - recommended_discount_pct: número (ex: 5)
   - break_even_discount_pct: número (ex: 3.5)
   - projected_pix_share: número (ex: 65)
   - projected_savings: número (ex: 1500)
   - explanation: string (2-3 frases explicando a recomendação)
```

**Nova estrutura do componente:**
- Seção 1: Simulação manual (slider atual)
- Seção 2: "Recomendação IA" com botão de geração
- Card de resultado com: desconto recomendado, economia projetada, explicação

---

## 4. UX Melhorada na Aba "Parcelas & Meios"

**Arquivos afetados:**
- `src/components/fees/FeesMethodTable.tsx`
- `src/components/fees/FeesInstallmentsTable.tsx`
- `src/pages/app/FeesPage.tsx`

**Problemas atuais:**
- Tabelas lado a lado em grid sem contexto
- Muitas colunas dificultam leitura
- Falta de hierarquia visual

**Soluções:**

### 4.1 Cards de Resumo no Topo
Adicionar 4 mini-cards antes das tabelas:
- Total Pix (receita + % share)
- Total Cartão (receita + % share)
- Parcela mais comum (ex: "3x - 45% dos pedidos cartão")
- Parcela mais cara (ex: "12x - 14.5% de taxa média")

### 4.2 Tabela de Métodos Simplificada
- Remover coluna "Gateway" (agrupar por método apenas)
- Destaque visual para Pix (badge verde) vs Cartão (badge azul)
- Progress bar para Share de Receita
- Cores de taxa invertidas (verde = baixo, vermelho = alto)

### 4.3 Tabela de Parcelas Redesenhada
- Mostrar como cards horizontais em vez de tabela
- Cada card = uma parcela (1x, 2x, 3x...)
- Mostrar: pedidos, receita, taxa%, indicador visual
- Destaque para "parcelas problema" (taxa > 10% e share > 5%)

### 4.4 Layout Responsivo
- Em desktop: tabelas lado a lado
- Em mobile: empilhar verticalmente com accordions

---

## 5. Mais Opções de Período

**Arquivos afetados:**
- `src/hooks/usePaymentFees.ts`
- `src/pages/app/FeesPage.tsx`

**Novos períodos:**
```typescript
export type FeesPeriodOption = 
  | "last7days" 
  | "last14days"    // NOVO
  | "last30days" 
  | "last60days"    // NOVO
  | "last90days"    // NOVO
  | "currentMonth" 
  | "lastMonth"
  | "custom";       // NOVO

const PERIOD_OPTIONS = [
  { value: "last7days", label: "Últimos 7 dias" },
  { value: "last14days", label: "Últimos 14 dias" },      // NOVO
  { value: "last30days", label: "Últimos 30 dias" },
  { value: "last60days", label: "Últimos 60 dias" },      // NOVO
  { value: "last90days", label: "Últimos 90 dias" },      // NOVO
  { value: "currentMonth", label: "Mês atual" },
  { value: "lastMonth", label: "Mês anterior" },
  { value: "custom", label: "Personalizado" },            // NOVO
];
```

**Implementação do "Personalizado":**
- Adicionar `Popover` com `Calendar` (já existe no projeto)
- Estado `customDateRange: { from: Date, to: Date }`
- Validação: `from <= to`

---

## Arquivos a Criar

| Arquivo | Descrição |
|---------|-----------|
| `supabase/functions/simulate-pix-discount/index.ts` | Edge function para cálculo de desconto Pix ideal com IA |

## Arquivos a Modificar

| Arquivo | Modificações |
|---------|--------------|
| `src/components/fees/FeesKPICards.tsx` | Tooltips + formatação 2 decimais |
| `src/components/fees/FeesMethodTable.tsx` | Simplificação + formatação 2 decimais |
| `src/components/fees/FeesInstallmentsTable.tsx` | Redesign para cards + formatação |
| `src/components/fees/FeesSimulator.tsx` | Integração IA + formatação 2 decimais |
| `src/components/fees/FeesTimeChart.tsx` | Formatação 2 decimais |
| `src/components/fees/FeesDistributionChart.tsx` | Formatação 2 decimais |
| `src/pages/app/FeesPage.tsx` | Novos períodos + custom date picker + layout breakdown |
| `src/hooks/usePaymentFees.ts` | Novos cálculos de período |
| `supabase/config.toml` | Registrar nova edge function |

---

## Sequência de Implementação

1. **Formatação global** (2 decimais em todos os componentes)
2. **Tooltips nos KPIs**
3. **Novos períodos** no seletor de datas
4. **Redesign da aba Parcelas & Meios** (cards + tabelas simplificadas)
5. **Edge function de simulação Pix**
6. **Integração do Simulador com IA**
7. Testes e validação
