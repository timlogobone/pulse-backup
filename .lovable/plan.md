
# Plano de Correções — Módulo de Taxas (Fase 3)

## Resumo do Problema

O módulo de Taxas não está respeitando a configuração `revenue_source` da conta e não calcula corretamente o **diferencial de lucro** entre o que é cobrado do cliente (acréscimo/juros) e o que é pago ao gateway (MDR).

---

## Cenários de Absorção e Repasse

### Cenário 1: Lojista Absorve (Letty)
- `absorption_mode: merchant_absorbs` até 5x
- Cliente não paga juros (acréscimo = 0)
- Lojista paga taxa do gateway integralmente
- **Resultado**: Taxa = Custo puro

### Cenário 2: Híbrido com Repasse Fixo (Criare)
- `absorption_mode: hybrid` com `merchant_until: 1`
- Cliente paga **10% fixo** de taxa de parcelamento em cartão
- Gateway cobra MDR variável (4.37% em 1x, 7.69% em 6x, 11.52% em 12x)
- **Resultado**: Pode haver LUCRO ou PREJUÍZO sobre o parcelamento

**Cálculo do Diferencial:**
```
Lucro/Prejuízo = Acréscimo Cobrado do Cliente - Taxa Real do Gateway
```

**Exemplo pedido 6x na Criare:**
- Subtotal: R$ 1.285,00
- Acréscimo cobrado (10%): R$ 128,50
- Taxa gateway (7.69%): R$ 98,82
- **Lucro sobre parcelamento**: R$ 29,68

---

## Alterações Técnicas

### 1. Respeitar `revenue_source` da Conta

**Arquivo:** `src/hooks/usePaymentFees.ts`

Buscar as configurações da integração e usar o valor apropriado:

```typescript
// Buscar settings da integração Wbuy
const { data: integration } = await supabase
  .from("account_integrations")
  .select("settings")
  .eq("account_id", currentAccount.id)
  .eq("provider", "wbuy")
  .maybeSingle();

const revenueSource = integration?.settings?.revenue_source || 'total';

// Na agregação, usar valor apropriado:
const revenueValue = revenueSource === 'products' ? subtotal : total;
```

### 2. Calcular "Margem sobre Parcelamento"

Adicionar novo campo nos totais e agregados:

```typescript
interface FeesTotals {
  // ... campos existentes
  installmentProfitLoss: number; // Acréscimo cobrado - Taxa gateway
  customerPaidInterest: number;  // Total de acréscimo cobrado do cliente
  gatewayFeeOnInterest: number;  // Taxa gateway sobre vendas com juros
}
```

**Cálculo por pedido:**
```typescript
// Para cada pedido com cartão
const acrescimo = valorTotal.acrescimo || 0;
const feeEstimated = (subtotal * feeRate) / 100;

// Se cliente pagou acréscimo, calcular margem
if (acrescimo > 0) {
  const installmentProfitLoss = acrescimo - feeEstimated;
  // positivo = lucro, negativo = prejuízo
}
```

### 3. Separar "Quem Paga" por Parcela na Tabela

Para contas híbridas, mostrar claramente:

| Parcelas | Quem Absorve | Juros Cliente | Taxa Gateway | Lucro/Prejuízo |
|----------|--------------|---------------|--------------|----------------|
| 1x | Lojista | R$ 0 | R$ 56,20 | -R$ 56,20 |
| 2x | Cliente | R$ 70,34 | R$ 34,78 | +R$ 35,56 |
| 6x | Cliente | R$ 128,50 | R$ 98,82 | +R$ 29,68 |

### 4. Novos KPIs para Cenário Híbrido

Adicionar cards específicos:

| Card | Descrição |
|------|-----------|
| **Juros Recebidos** | Total de acréscimo cobrado do cliente |
| **Margem Parcelamento** | Juros - Taxas Gateway (pode ser positivo!) |
| **Taxa Líquida** | (Taxas Gateway - Juros) / Receita (pode ser negativo = ganho) |

### 5. Atualizar FeesKPICards

Modificar para mostrar contexto correto:

```typescript
// Quando há acréscimo significativo (>10% da taxa)
if (totals.customerPaidFees > totals.feesTotal * 0.1) {
  // Mostrar "Margem Parcelamento" em vez de "Cliente Paga"
  cards.push({
    title: "Margem Parcelamento",
    value: formatCurrency(totals.installmentProfitLoss),
    icon: TrendingUp, // ou TrendingDown se negativo
    description: totals.installmentProfitLoss > 0 ? "Lucro sobre juros" : "Prejuízo sobre juros",
    highlight: totals.installmentProfitLoss < 0,
  });
}
```

---

## Arquivos a Modificar

| Arquivo | Modificações |
|---------|--------------|
| `src/hooks/usePaymentFees.ts` | Respeitar `revenue_source`, calcular margem de parcelamento |
| `src/components/fees/FeesKPICards.tsx` | Novos cards contextuais para margem |
| `src/components/fees/FeesInstallmentsTable.tsx` | Coluna "Lucro/Prejuízo" por parcela |
| `src/components/fees/FeesMethodTable.tsx` | Indicador de absorção por método |
| `src/components/fees/FeesCognitiveCard.tsx` | Incluir `installment_profit_loss` no payload da IA |
| `supabase/functions/generate-fees-insights/index.ts` | Processar novo campo de margem |

---

## Novos Campos de Interface

```typescript
// usePaymentFees.ts
export interface FeesTotals {
  revenueTotal: number;
  revenueSource: 'products' | 'total'; // NOVO: fonte de receita
  ordersTotal: number;
  feesTotal: number;
  feesPctOfRevenue: number;
  merchantPaidFees: number;
  customerPaidFees: number;       // Acréscimo/juros cobrado do cliente
  feePerOrderAvg: number;
  installmentProfitLoss: number;  // NOVO: Juros - Taxas = Margem
}

export interface InstallmentSummary {
  installments: number;
  ordersCount: number;
  revenue: number;
  feesEstimated: number;
  feesPct: number;
  customerPaidInterest: number;
  avgTicket: number;
  profitLoss: number;             // NOVO: Margem por parcela
  absorptionMode: string;         // NOVO: Quem absorve esta parcela
}
```

---

## Sequência de Implementação

1. **Buscar `revenue_source`** da integração e usar valor correto (total vs products)
2. **Calcular margem de parcelamento** por pedido (acréscimo - taxa gateway)
3. **Adicionar campo `profitLoss`** nos agregados por parcela
4. **Atualizar KPI Cards** para mostrar "Margem Parcelamento" quando relevante
5. **Atualizar tabela de parcelas** com coluna de Lucro/Prejuízo
6. **Atualizar IA** para considerar margem de parcelamento nas análises
7. **Testes** com contas Criare e Letty para validar cenários diferentes

---

## Regras de Negócio

### Quando `revenue_source = 'products'`:
- Usar `subtotal` (soma dos produtos) como base
- Desconsiderar frete e acréscimos na "Receita"

### Quando `revenue_source = 'total'`:
- Usar `total` (valor final do pedido) como base
- Incluir frete e acréscimos na "Receita"

### Cálculo de Margem sobre Parcelamento:
```
Margem = Acréscimo Cobrado do Cliente - Taxa Estimada do Gateway
```
- **Margem > 0**: Lojista lucra com o parcelamento
- **Margem = 0**: Ponto de equilíbrio
- **Margem < 0**: Lojista perde dinheiro no parcelamento

### Absorção Híbrida com `merchant_until`:
- Parcelas até N: Lojista absorve 100% da taxa
- Parcelas acima de N: Cliente paga juros (calcular margem)
