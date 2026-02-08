
# Plano de Evolução dos Simuladores de Taxas

## Problema Atual

Os simuladores existentes são muito básicos e não ajudam na tomada de decisão estratégica:

| Simulador | O que faz hoje | O que falta |
|-----------|---------------|-------------|
| **PIX** | Mostra economia se share PIX aumentar | Não considera o **custo do desconto** oferecido |
| **Cartão** | Mostra economia se limitar parcelas | Não mostra **custo de absorver** taxas por parcela |

---

## Nova Abordagem: Simuladores Estratégicos

### 1. Simulador PIX → "Calculadora de Desconto PIX"

**Controles de entrada:**
- **Desconto PIX (%)**: Slider de 0% a 15%
- **Elasticidade**: Automática (cada 1% desconto migra ~2-3pp de share)

**Métricas exibidas:**
| Métrica | Descrição |
|---------|-----------|
| Share PIX Atual | Valor atual dos dados |
| Share PIX Projetado | Baseado na elasticidade do desconto |
| Migração Estimada | Quantos % migram do cartão para PIX |
| **Custo do Desconto** | Valor total dado como desconto (receita × desconto%) |
| **Economia de Taxa** | Diferença entre taxa cartão e taxa PIX na receita migrada |
| **Resultado Líquido** | Economia - Custo = Lucro ou Prejuízo |
| Break-even | Desconto máximo onde ainda há ganho |

**Visual:**
```
┌─────────────────────────────────────────────┐
│  Desconto PIX: [====○======] 5%            │
├─────────────────────────────────────────────┤
│  Share Atual    →    Share Projetado       │
│    59.7%               69.7%               │
│              (+10pp migração)              │
├─────────────────────────────────────────────┤
│  Economia de Taxas      Custo do Desconto  │
│    R$ 1.234,00           R$ 890,00         │
├─────────────────────────────────────────────┤
│  ✅ RESULTADO LÍQUIDO: +R$ 344,00          │
│     Desconto vale a pena!                  │
│     Break-even: 7.2% (limite seguro: 5%)   │
└─────────────────────────────────────────────┘
```

**Tabela de cenários:**
| Desconto | Migração | Economia Taxa | Custo Desconto | Resultado |
|----------|----------|---------------|----------------|-----------|
| 0% | +0pp | R$ 0 | R$ 0 | R$ 0 |
| 3% | +6pp | R$ 800 | R$ 400 | +R$ 400 |
| 5% | +10pp | R$ 1.200 | R$ 700 | +R$ 500 |
| 7% | +14pp | R$ 1.500 | R$ 1.100 | +R$ 400 |
| **Break-even** | - | - | - | R$ 0 |

---

### 2. Simulador Cartão → "Calculadora de Absorção de Taxas"

**Controles de entrada:**
- **Absorver taxas até**: Slider de 1x a 12x
- **Repassar % acima do limite**: Toggle (sim/não)

**Métricas exibidas:**
| Métrica | Descrição |
|---------|-----------|
| Taxas Absorvidas | Custo para o lojista nas parcelas ≤ limite |
| Taxas Repassadas | O que o cliente paga nas parcelas > limite |
| Taxa Média Absorvida | % médio pago pelo lojista |
| **Custo de Absorção** | Total em R$ que o lojista paga |
| **Economia vs. Absorver Tudo** | Quanto economiza limitando absorção |

**Visual:**
```
┌─────────────────────────────────────────────┐
│  Absorver taxas até: [====○=====] 6x       │
├─────────────────────────────────────────────┤
│  Cenário Atual         Cenário Simulado    │
│  Absorve 12x           Absorve 6x          │
├─────────────────────────────────────────────┤
│  VOCÊ ABSORVE          CLIENTE PAGA        │
│  (1x a 6x)             (7x a 12x)          │
│  R$ 2.100,00           R$ 1.200,00         │
├─────────────────────────────────────────────┤
│  Custo Atual: R$ 3.300    vs Novo: R$ 2.100│
│  ✅ ECONOMIA: R$ 1.200/mês                  │
└─────────────────────────────────────────────┘
```

**Tabela de cenários por limite:**
| Absorver até | Custo Lojista | Cliente Paga | Economia vs. 12x |
|--------------|---------------|--------------|------------------|
| 1x | R$ 450 | R$ 2.850 | R$ 2.850 |
| 3x | R$ 1.100 | R$ 2.200 | R$ 2.200 |
| 6x | R$ 2.100 | R$ 1.200 | R$ 1.200 |
| 10x | R$ 3.000 | R$ 300 | R$ 300 |
| 12x | R$ 3.300 | R$ 0 | R$ 0 |

---

## Arquivos a Modificar

| Arquivo | Alterações |
|---------|-----------|
| `src/components/fees/FeesSimulator.tsx` | Redesign completo com input de desconto e tabela de cenários |
| `src/components/fees/FeesCardSimulator.tsx` | Redesign com foco em absorção por parcela e tabela de cenários |
| `src/hooks/usePaymentFees.ts` | Nova função `usePixDiscountSimulator` e `useCardAbsorptionSimulator` |

---

## Lógica de Cálculo

### Simulador PIX (com desconto)
```typescript
// Parâmetros
const discountPct = 5; // Input do usuário
const elasticity = 2; // Cada 1% desconto migra 2pp de share

// Cálculos
const migrationPP = discountPct * elasticity;
const newPixShare = Math.min(currentPixShare + migrationPP, 100);
const revenueToMigrate = totalRevenue * (migrationPP / 100);

// Economia de taxa (na receita migrada)
const taxSavings = revenueToMigrate * ((avgCardFeeRate - avgPixFeeRate) / 100);

// Custo do desconto (sobre a receita que foi para PIX)
const projectedPixRevenue = totalRevenue * (newPixShare / 100);
const discountCost = projectedPixRevenue * (discountPct / 100);

// Resultado líquido
const netResult = taxSavings - discountCost;

// Break-even: quando taxSavings = discountCost
// discountPct onde: revenueToMigrate × (cardFee - pixFee) = pixRevenue × discount
```

### Simulador Cartão (absorção por parcela)
```typescript
// Parâmetros
const absorbUntil = 6; // Input do usuário

// Cálculos por parcela
byInstallments.forEach(inst => {
  if (inst.installments <= absorbUntil) {
    merchantAbsorbs += inst.feesEstimated;
  } else {
    customerPays += inst.feesEstimated;
  }
});

// Comparar cenários
const absorbAllCost = totalCardFees;
const absorbPartialCost = merchantAbsorbs;
const savings = absorbAllCost - absorbPartialCost;
```

---

## Seção Técnica

### Novas Interfaces
```typescript
interface PixDiscountSimulation {
  discountPct: number;
  currentPixShare: number;
  projectedPixShare: number;
  migrationPP: number;
  taxSavings: number;
  discountCost: number;
  netResult: number;
  breakEvenDiscount: number;
  scenarios: PixScenario[];
}

interface PixScenario {
  discountPct: number;
  migrationPP: number;
  taxSavings: number;
  discountCost: number;
  netResult: number;
}

interface CardAbsorptionSimulation {
  absorbUntil: number;
  merchantAbsorbs: number;
  customerPays: number;
  currentCost: number;
  projectedCost: number;
  savings: number;
  scenarios: AbsorptionScenario[];
}

interface AbsorptionScenario {
  absorbUntil: number;
  merchantAbsorbs: number;
  customerPays: number;
  savingsVsAbsorbAll: number;
}
```

### Componentes UI
- **Slider com feedback visual**: Mostra cor verde quando há economia, vermelho quando há prejuízo
- **Tabela de cenários pré-calculados**: Permite ver todos os cenários de uma vez
- **Badge de resultado**: Verde (lucro), Amarelo (neutro), Vermelho (prejuízo)
- **Break-even indicator**: Linha visual no slider mostrando o ponto de equilíbrio

---

## Sequência de Implementação

1. **Criar hooks de simulação** (`usePixDiscountSimulator`, `useCardAbsorptionSimulator`)
2. **Redesign `FeesSimulator.tsx`** com input de desconto e tabela de cenários
3. **Redesign `FeesCardSimulator.tsx`** com input de absorção e tabela de cenários
4. **Manter IA como complemento** (análise estratégica on-demand)
5. **Badge Em breve** (tirar do submenu Taxas o badge "em breve"
6. **Testes visuais** com dados reais da Criare e Letty
