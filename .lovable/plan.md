
# Plano de Correções — Módulo de Taxas (Fase 2)

## Resumo dos Problemas Identificados

### 1. **Problema de Dados — Filtro de Status Muito Restritivo**
**Diagnóstico:** A query está buscando 52 pedidos pagos (R$ 63.270,29), mas o filtro `invoicedKeywords` exclui status como "em producao" (25 pedidos), "nota fiscal emitida" (4 pedidos), e "em expedicao" (1 pedido).

**Causa raiz:** O módulo foi projetado para "Receita Faturada" (enviado/entregue), mas o conceito correto para taxas deveria ser **"Receita Paga"** — todo pedido pago gera taxa de gateway, independente de ter sido enviado.

**Solução:** Remover o filtro de status e usar apenas `is_paid = true` para o cálculo de taxas, pois a taxa do gateway é cobrada no momento do pagamento, não no envio.

### 2. **Modo Híbrido de Absorção Não Funciona**
**Diagnóstico:** A regra `hybrid` permite configurar "lojista absorve até Nx, cliente paga acima", mas:
- O campo `hybrid_rule_json` está vazio `{}`
- O cálculo em `usePaymentFees` ignora completamente a lógica híbrida
- A interface de configuração não mostra campos para definir "até qual parcela"

**Solução:** Implementar lógica completa de absorção híbrida com UI para configurar.

### 3. **IA Não Considera Modo de Absorção nas Análises**
**Diagnóstico:** O edge function `generate-fees-insights` recebe `merchant_paid_fees` e `customer_paid_fees`, mas não recebe as **regras de absorção configuradas** (`absorption_mode`, `hybrid_rule_json`).

**Solução:** Incluir as regras de absorção no payload da IA para análises contextualizadas.

### 4. **Tabelas com Fonte Feia + Sem Tooltips nos Headers**
**Diagnóstico:** As tabelas usam `font-mono` que é adequado, mas falta:
- Formatação tabular (alinhamento consistente)
- Tooltips explicativos nos cabeçalhos de coluna
- Estilização visual mais clara (zebra stripes, espaçamento)

**Solução:** Adicionar tooltips em todos os headers e melhorar estilos.

---

## Detalhamento Técnico

### 1. Corrigir Filtro de Dados — Usar "Receita Paga" em vez de "Receita Faturada"

**Arquivo:** `src/hooks/usePaymentFees.ts`

**Alteração:**
```typescript
// REMOVER o filtro de status invoiced:
// const invoicedOrders = (orders || []).filter(order => { ... });

// USAR diretamente os pedidos pagos:
const paidOrders = orders || [];
```

**Justificativa:** 
- Taxas de gateway são cobradas no momento do pagamento
- Todo pedido com `is_paid = true` gerou taxa
- Status como "em produção" ainda representam vendas com taxa cobrada

---

### 2. Implementar Lógica Híbrida de Absorção

**Arquivos afetados:**
- `src/hooks/usePaymentFees.ts` — adicionar cálculo híbrido
- `src/components/fees/FeesConfigForm.tsx` — UI para configurar regras híbridas
- `src/lib/feesConstants.ts` — atualizar tipagem

**Nova lógica de cálculo:**
```typescript
function getAbsorptionSplit(
  rules: FeeRule[],
  method: string,
  gateway: string,
  installments: number,
  feeAmount: number
): { merchantPays: number; customerPays: number } {
  const rule = findRule(rules, method, gateway);
  
  if (!rule) return { merchantPays: feeAmount, customerPays: 0 };
  
  switch (rule.absorption_mode) {
    case 'merchant_absorbs':
      return { merchantPays: feeAmount, customerPays: 0 };
    case 'customer_pays':
      return { merchantPays: 0, customerPays: feeAmount };
    case 'hybrid':
      const threshold = rule.hybrid_rule_json?.merchant_until || 3;
      if (installments <= threshold) {
        return { merchantPays: feeAmount, customerPays: 0 };
      }
      return { merchantPays: 0, customerPays: feeAmount };
    default:
      return { merchantPays: feeAmount, customerPays: 0 };
  }
}
```

**UI de Configuração Híbrida:**
Quando `absorption_mode = 'hybrid'`, mostrar campos:
- "Lojista absorve até Nx" (slider ou input 1-12)
- Checkbox: "Cliente paga juros acima de Nx"

---

### 3. Atualizar IA para Considerar Regras de Absorção

**Arquivo:** `src/components/fees/FeesCognitiveCard.tsx`

**Alteração no payload:**
```typescript
const inputJson = {
  // ... existing context and totals
  absorption_rules: rules.map(r => ({
    payment_method: r.payment_method,
    gateway: r.gateway,
    absorption_mode: r.absorption_mode,
    hybrid_threshold: r.hybrid_rule_json?.merchant_until || null,
  })),
};
```

**Arquivo:** `supabase/functions/generate-fees-insights/index.ts`

Adicionar na descrição do prompt:
```
**REGRAS DE ABSORÇÃO CONFIGURADAS:**
${absorptionRulesSummary}

Considere essas regras ao analisar "quem paga" e ao recomendar ações.
```

---

### 4. Melhorar UX das Tabelas — Tooltips + Estilização

**Arquivos:**
- `src/components/fees/FeesMethodTable.tsx`
- `src/components/fees/FeesInstallmentsTable.tsx`

**Tooltips por coluna (exemplo FeesMethodTable):**

| Coluna | Tooltip |
|--------|---------|
| Método | "Forma de pagamento utilizada (Pix, Cartão, Boleto)" |
| Gateway | "Processador de pagamento que cobra a taxa" |
| Pedidos | "Quantidade de pedidos pagos no período" |
| Receita | "Soma do subtotal dos pedidos (sem frete)" |
| Share | "Participação deste método na receita total" |
| Taxas Est. | "Valor estimado de taxas baseado nas regras configuradas" |
| Taxa % | "Percentual da receita consumido por taxas (verde <3%, vermelho >6%)" |
| Juros Cliente | "Valor de juros/acréscimo repassado ao cliente" |

**Melhorias de estilo:**
```typescript
// Adicionar zebra stripes
<TableRow className={cn(
  idx % 2 === 0 ? "bg-background" : "bg-muted/30",
  "hover:bg-muted/50"
)}>

// Melhorar tipografia numérica
<TableCell className="text-right tabular-nums font-medium">
```

---

### 5. Preparar Estrutura para Múltiplos Gateways

**Problema atual:** O sistema suporta múltiplos gateways, mas não há UI clara para adicionar novos.

**Solução:** Adicionar botão "Adicionar Gateway" no `FeesConfigForm` que permite:
1. Selecionar método (Pix, Cartão, Boleto)
2. Digitar nome do gateway
3. Configurar taxas base e por parcela

---

## Arquivos a Modificar

| Arquivo | Modificações |
|---------|--------------|
| `src/hooks/usePaymentFees.ts` | Remover filtro de status, adicionar lógica híbrida |
| `src/components/fees/FeesConfigForm.tsx` | UI para regras híbridas |
| `src/components/fees/FeesMethodTable.tsx` | Tooltips + estilos |
| `src/components/fees/FeesInstallmentsTable.tsx` | Tooltips + estilos |
| `src/components/fees/FeesCognitiveCard.tsx` | Incluir absorption_rules no payload |
| `supabase/functions/generate-fees-insights/index.ts` | Processar regras de absorção |

---

## Sequência de Implementação

1. **Corrigir filtro de dados** — remover filtro `invoicedKeywords` (impacto imediato)
2. **Adicionar tooltips nas tabelas** — melhoria visual rápida
3. **Implementar lógica híbrida** — cálculo e UI
4. **Atualizar IA** — incluir regras de absorção
5. **Refinar estilos das tabelas** — zebra stripes, tipografia
6. **Preparar para múltiplos gateways** — botão "Adicionar Gateway"
