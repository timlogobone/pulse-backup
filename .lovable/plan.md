
# Melhorias na Página "Performance Regional de Ads"

## Visão Geral das Mudanças

Implementar as 5 melhorias solicitadas para a página de Performance Regional de Ads, incluindo breakdown de investimento por plataforma, seletor de período personalizado, formatação financeira correta, toggle de detalhes e colunas faltantes.

---

## 1. Investimento por Plataforma (Meta, Google, TikTok)

### Situação Atual
A tabela `kpi_daily` possui as colunas `spend_facebook`, `spend_google` e `spend_tiktok`, porém **não existe dados de gasto por estado** - apenas totais nacionais diários.

### Lógica de Alocação
Como não temos dados de investimento segmentados por UF, manteremos a **alocação proporcional à receita**, mas agora calcularemos **por plataforma**:

| Estado | Receita | % do Total | Meta (R$) | Google (R$) | TikTok (R$) | Total (R$) |
|--------|---------|------------|-----------|-------------|-------------|------------|
| SP | R$ 100.000 | 50% | R$ 2.000 | R$ 500 | R$ 200 | R$ 2.700 |
| RJ | R$ 50.000 | 25% | R$ 1.000 | R$ 250 | R$ 100 | R$ 1.350 |
| ... | ... | ... | ... | ... | ... | ... |

### Mudanças no Hook
Expandir a busca em `kpi_daily` para incluir as colunas de plataforma:

```typescript
interface SpendByPlatform {
  meta: number;
  google: number;
  tiktok: number;
  total: number;
}

// Na interface RegionalPerformanceData:
spendMeta: number;
spendGoogle: number;
spendTiktok: number;
```

---

## 2. Seletor de Período Personalizado (DateRange Picker)

### Implementação
Reutilizar o padrão já existente em `CreativeRadarFilters.tsx`:

- Adicionar opção "Personalizado" ao seletor de período
- Ao selecionar, abrir Popover com Calendar (modo range)
- Dois meses visíveis para facilitar seleção
- Botões "Cancelar" e "Aplicar"

### Mudanças na Interface
```typescript
// RegionalFiltersProps
startDate: Date;
endDate: Date;
setStartDate: (date: Date) => void;
setEndDate: (date: Date) => void;
// ou
customDateRange?: DateRange;
setCustomDateRange?: (range: DateRange | undefined) => void;
```

---

## 3. Formatação Financeira com 2 Casas Decimais

### Mudança na Função de Formatação
```typescript
// ANTES
function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

// DEPOIS
function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
```

### Arquivos Afetados
- `RegionalPerformanceTable.tsx`
- `RegionalSummaryCards.tsx`
- `RegionalStateSheet.tsx`

---

## 4. Toggle "Ver mais detalhes / Ocultar detalhes"

### Funcionalidade
Botão que alterna entre duas visualizações da tabela:

**Modo Compacto (padrão):**
| UF | Vendas | Compras | Investimento Total | ROAS | Margem | CAC | Ações |

**Modo Expandido:**
| UF | Vendas | Compras | Invest. Meta | Invest. Google | Invest. Total | ROAS | Ticket Médio | Sessões | Margem | CAC |

### Implementação
```typescript
const [showDetails, setShowDetails] = useState(false);

<Button variant="outline" onClick={() => setShowDetails(!showDetails)}>
  {showDetails ? (
    <><EyeOff className="h-4 w-4 mr-2" /> Ocultar detalhes</>
  ) : (
    <><Eye className="h-4 w-4 mr-2" /> Ver mais detalhes</>
  )}
</Button>
```

---

## 5. Colunas Faltantes: Ticket Médio e Sessões

### Colunas a Adicionar
Os dados já existem na interface `RegionalPerformanceData`:
- `avgTicket: number` - Ticket Médio
- `sessions: number` - Sessões

### Visibilidade
Serão visíveis apenas no **modo expandido** (quando "Ver mais detalhes" estiver ativo).

---

## Resumo de Arquivos a Modificar

| Arquivo | Modificação |
|---------|-------------|
| `src/hooks/useRegionalAdsPerformance.ts` | Buscar `spend_facebook`, `spend_google`, `spend_tiktok`; adicionar campos por plataforma; aceitar `startDate/endDate` como props |
| `src/components/regional/RegionalFilters.tsx` | Adicionar DateRange picker com opção "Personalizado" |
| `src/components/regional/RegionalPerformanceTable.tsx` | Adicionar toggle de detalhes; mostrar colunas condicionais; adicionar colunas por plataforma, ticket, sessões; formatação 2 casas |
| `src/components/regional/RegionalSummaryCards.tsx` | Formatação 2 casas decimais |
| `src/components/regional/RegionalStateSheet.tsx` | Formatação 2 casas decimais; mostrar spend por plataforma |
| `src/pages/app/RegionalAdsPage.tsx` | Gerenciar estado do DateRange e toggle de detalhes |

---

## Nova Estrutura de Dados

```typescript
export interface RegionalPerformanceData {
  state: string;
  stateName: string;
  region: BrazilianRegion;
  revenue: number;
  orders: number;
  // Spend por plataforma
  spendMeta: number;
  spendGoogle: number;
  spendTiktok: number;
  estimatedSpend: number; // total (meta + google + tiktok)
  // Métricas derivadas
  roas: number;
  marginPct: number;
  marginValue: number;
  avgTicket: number;
  sessions: number;
  conversionRate: number;
  newCustomers: number;
  cac: number;
  cpa: number;
}
```

---

## Resultado Visual Esperado

### Modo Compacto
```text
┌────────────────────────────────────────────────────────────────────────────────────┐
│ Performance por UF                           [📅 Ver mais detalhes] [🔍 Buscar UF] │
├────────────────────────────────────────────────────────────────────────────────────┤
│ UF    Vendas (R$)      Compras   Invest. Total (R$)   ROAS    Margem   CAC    → │
│ SP    R$ 41.560,00     24        R$ 8.490,00          4.89x   3.1%     R$ 354 → │
│ AM    R$ 45.670,00     28        R$ 9.330,00          4.89x   5.4%     R$ 333 → │
└────────────────────────────────────────────────────────────────────────────────────┘
```

### Modo Expandido
```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Performance por UF                                                     [🚫 Ocultar detalhes] [🔍 Buscar UF]     │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ UF   Vendas       Compras   Invest. Meta   Invest. Google   Invest. Total   ROAS    Ticket Médio   Margem   CAC │
│ SP   R$ 41.560    24        R$ 6.230       R$ 2.260         R$ 8.490        4.89x   R$ 1.732       3.1%     →   │
│ AM   R$ 45.670    28        R$ 6.850       R$ 2.480         R$ 9.330        4.89x   R$ 1.631       5.4%     →   │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## Nota Importante: Limitação dos Dados de Investimento

Os valores de investimento **por plataforma por estado são estimativas proporcionais**, não dados reais segmentados por UF.

Para ter dados reais de investimento por região, seria necessário:
1. Configurar as campanhas de Meta/Google com segmentação geográfica
2. Usar a API de relatórios geográficos de cada plataforma
3. Armazenar esses dados em uma nova tabela (`ads_spend_by_region`)

Isso pode ser uma melhoria futura, mas requer integração adicional com as APIs de anúncios.
