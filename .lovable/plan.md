

# Plano de Correção — Base de Cálculo de Taxas (Fase 4)

## Problema Identificado

A lógica atual calcula taxas sobre o `subtotal` (só produtos), mas o gateway cobra % sobre o **valor total da transação**:

| Método | Base Correta para Taxa | Exemplo 07/02 |
|--------|----------------------|---------------|
| **PIX** | `subtotal + frete` | R$ 6.985 + R$ 174,71 = **R$ 7.159,71** |
| **Cartão** | `subtotal + frete + acréscimo` | R$ 4.050 + R$ 97,24 + R$ 414,73 = **R$ 4.561,97** |

### Números Corretos vs Atual

| Métrica | Valor Atual (Errado) | Valor Correto |
|---------|---------------------|---------------|
| Receita Base PIX | R$ 6.985 | R$ 7.159,71 |
| Receita Base Cartão | R$ 4.050 | R$ 4.561,97 |
| Taxa PIX (~0.99%) | R$ 69,15 | **R$ 70,88** |

---

## Correções Necessárias

### 1. Alterar Base de Cálculo de Taxa no Hook

**Arquivo:** `src/hooks/usePaymentFees.ts`

A taxa do gateway é cobrada sobre o **valor transacionado** (o que o cliente pagou):

```typescript
// ANTES (errado):
const feeEstimated = (subtotal * feeRate) / 100;

// DEPOIS (correto):
// Para PIX: base = subtotal + frete (lojista absorve, não cobra acréscimo)
// Para Cartão: base = subtotal + frete + acréscimo (valor total cobrado do cliente)
const frete = Number(valorTotal.frete) || 0;
const transactionValue = method === 'pix' 
  ? subtotal + frete  // PIX: produtos + frete
  : total;            // Cartão: valor total (já inclui frete + acréscimo)

const feeEstimated = (transactionValue * feeRate) / 100;
```

### 2. Separar "Receita Base" de "Valor Transacionado"

Manter duas métricas distintas:
- **`revenueTotal`**: Soma dos produtos (para relatórios de margem)
- **`transactionTotal`**: Valor cobrado do gateway (para cálculo de taxas)

```typescript
interface FeesTotals {
  revenueTotal: number;         // Subtotal produtos (para margem)
  transactionTotal: number;     // Valor transacionado (para taxas)
  revenueSource: 'products' | 'total';
  // ... resto igual
}
```

### 3. Atualizar Configuração da Criare

A conta Criare precisa das seguintes configurações:

| Campo | Valor Atual | Valor Correto |
|-------|-------------|---------------|
| `customer_surcharge_percent` | 0 | **10** |
| `hybrid_rule_json.merchant_until` | 6 | **1** (só absorve 1x e PIX) |

**Ação:** Corrigir via UI em "Configurar Taxas" ou update direto.

### 4. Cálculo de Margem sobre Parcelamento

O cálculo de Lucro/Prejuízo deve considerar:

```typescript
// Acréscimo cobrado do cliente (10% sobre subtotal+frete)
const acrescimoBase = subtotal + frete;
const acrescimoEsperado = acrescimoBase * (customerSurchargePercent / 100);

// Taxa cobrada pelo gateway (sobre valor total transacionado)
const taxaGateway = transactionValue * (feeRate / 100);

// Margem = o que cobramos - o que pagamos
const margem = acrescimo - taxaGateway;
```

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `src/hooks/usePaymentFees.ts` | Alterar base de cálculo para `subtotal+frete` (PIX) e `total` (Cartão) |
| `src/components/fees/FeesKPICards.tsx` | Mostrar "Valor Transacionado" vs "Receita Produtos" |
| `src/components/fees/FeesMethodTable.tsx` | Coluna "Base Taxa" mostrando valor correto |

---

## Exemplo de Cálculo Corrigido (07/02)

### PIX (7 pedidos)
- Produtos: R$ 6.985,00
- Frete: R$ 174,71
- **Base para Taxa**: R$ 7.159,71
- Taxa (0.99%): **R$ 70,88** ✓

### Cartão (4 pedidos)
- Produtos: R$ 4.050,00
- Frete: R$ 97,24
- Acréscimo (10%): R$ 414,73
- **Base para Taxa**: R$ 4.561,97
- Taxa média (~7%): ~R$ 319,34
- **Margem sobre Parcelamento**: R$ 414,73 - R$ 319,34 = +R$ 95,39 (lucro)

---

## Regra de Negócio Refinada

### Para PIX:
```text
Taxa Gateway = (subtotal + frete) × taxa_pix%
Quem Paga: Lojista absorve 100%
```

### Para Cartão (Caso Criare):
```text
Base = subtotal + frete
Acréscimo ao Cliente = Base × 10%
Valor Transacionado = Base + Acréscimo = subtotal + frete + acréscimo
Taxa Gateway = Valor Transacionado × taxa_parcela%
Margem = Acréscimo - Taxa Gateway
```

### Para Cartão (Caso Normal - Letty):
```text
Valor Transacionado = subtotal + frete (sem acréscimo)
Taxa Gateway = Valor Transacionado × taxa_parcela%
Quem Paga: Lojista absorve até 5x
```

---

## Sequência de Implementação

1. **Corrigir `usePaymentFees.ts`** — usar base correta para cálculo de taxa
2. **Adicionar campo `transactionValue`** nos aggregates para clareza
3. **Atualizar UI** — mostrar "Base para Taxa" nas tabelas
4. **Corrigir configuração Criare** — `customer_surcharge_percent: 10`, `merchant_until: 1`
5. **Validar com dados reais** — confirmar R$ 70,88 para PIX no dia 07/02

