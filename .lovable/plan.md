
## Plano: Refatoração Completa da Aba "Tráfego do Site"

### Resumo das Mudanças Solicitadas
1. Revisar cards/métricas para respeitar as regras de mapeamento de canais
2. Adicionar métrica de WhatsApp (card vazio atual)
3. "Sessões c/ Itens Visualizados" deve ser `view_item` (não pageview)
4. "Sessões c/ Add to Cart" deve ser sessões únicas com evento (não contagem total de eventos)
5. Melhorar visual do funil (está "muito feio")
6. Fazer funcionar taxa de conversão por produto e por estado
7. Adicionar filtros de quantidade de visualização e ordenação por coluna nas tabelas
8. Corrigir cálculos de taxa de conversão

---

### 1. Correção dos Dados do Funil e Métricas

**Problema identificado**: O código atual usa `view_page` como "sessões com itens visualizados", mas deveria usar `view_item` (evento de Enhanced Ecommerce). Além disso, os valores de `add_to_cart` e `initiate_checkout` estão sendo somados como eventos totais, não sessões únicas.

**Arquivo**: `src/hooks/useTrafficAnalysis.ts`

Correções:
```typescript
// ANTES: usa viewPage (errado - é pageview total, não view_item)
sessionsWithView: { value: currentAgg.viewPage, ... }
sessionsWithAddToCart: { value: currentAgg.addToCart, ... }

// DEPOIS: buscar dados corretos do kpi_daily
// O kpi_daily deveria ter colunas para:
// - sessions_with_view_item (sessões únicas que tiveram view_item)
// - sessions_with_add_to_cart (sessões únicas que tiveram add_to_cart)
// - sessions_with_checkout (sessões únicas que tiveram begin_checkout)

// Enquanto não tivermos esses campos, usar os eventos como proxy
// MAS renomear labels para ser honesto sobre o que está sendo mostrado
```

**Nota técnica**: Para ter sessões únicas por evento, o GA4 sync precisaria coletar dimensões diferentes. Por enquanto, usaremos os eventos mas com labels ajustados:
- `view_item` (do kpi_daily_by_product agregado)
- `add_to_cart` (evento)
- `initiate_checkout` (evento)

---

### 2. Adicionar Métrica de WhatsApp no Grid

**Arquivo**: `src/components/traffic/TrafficMetricsGrid.tsx`

Adicionar na Row 3 (substituindo o placeholder):
```typescript
// Row 3 - E-commerce Funnel + Channels
[
  { key: "sessionsWithView", title: "Sessões c/ View Item", ... },
  { key: "sessionsWithAddToCart", title: "Sessões c/ Add to Cart", ... },
  { key: "sessionsWithCheckout", title: "Sessões c/ Checkout", ... },
  { key: "conversionRate", title: "Taxa de Conversão (pagos)", ... },
  { key: "sessionsDirect", title: "Sessões Diretas", ... },
  { key: "sessionsWhatsapp", title: "Sessões WhatsApp", ... }, // NOVO
]
```

**Arquivo**: `src/hooks/useTrafficAnalysis.ts`

Adicionar interface e lógica:
```typescript
// Interface
sessionsWhatsapp: { value: number; delta: number; ... }
sessionsEmail: { value: number; delta: number; ... }
sessionsSocial: { value: number; delta: number; ... }

// Agregação - precisamos buscar de utm_channel_mappings e calcular
// Por enquanto, usar campos disponíveis ou marcar como "—"
```

---

### 3. Melhorar Visual do Funil

O funil atual usa barras horizontais centralizadas, mas o visual é monótono e não parece um "funil". 

**Arquivo**: `src/components/traffic/TrafficFunnelChart.tsx`

Novo design proposto:
- Formato de funil verdadeiro (trapezoidal)
- Gradientes de cor por etapa (mais escuro = mais abaixo)
- Badges de conversão posicionados à direita
- Animação suave de hover
- Abandono visualizado (diferença entre etapas)

```text
DESIGN DO NOVO FUNIL:

┌─────────────────────────────────────────────────────┐
│                    USUÁRIOS                         │
│                    31.238                           │
└─────────────────────────────────────────────────────┘
                        │
                   ↓ 5.2% ────────> [Badge: Sessão → Cart]
                        │
    ┌───────────────────────────────────────────┐
    │              ADD TO CART                  │
    │              16.838                       │
    └───────────────────────────────────────────┘
                        │
                   ↓ 3.9% ────────> [Badge: Cart → Checkout]
                        │
        ┌───────────────────────────────────┐
        │           CHECKOUT                │
        │              659                  │
        └───────────────────────────────────┘
                        │
                   ↓ 77.2% ───────> [Badge: Checkout → Compra]
                        │
            ┌───────────────────────────┐
            │         COMPRAS           │
            │            509            │
            └───────────────────────────┘
```

Características visuais:
- Barras com largura proporcional (mínimo 20%)
- Cores em gradiente: `primary/30` → `primary/50` → `primary/70` → `primary`
- Ícones representativos em cada etapa (Eye, ShoppingCart, CreditCard, CheckCircle)
- Drop percentual mostrado ao lado da seta
- Background sutil mostrando o "abandono"

---

### 4. Corrigir Tabelas de Conversão (Produto e Estado)

**Problema**: A taxa de conversão está usando `paidProducts / pageViews`, mas deveria ser `paidOrders / view_item_sessions` ou similar.

**Arquivo**: `src/hooks/useTrafficAnalysis.ts`

```typescript
// CORREÇÃO: Taxa de conversão por produto
// Fórmula atual: (products / views) * 100 - ERRADO
// Fórmula correta: (orders / views) * 100 - pedidos gerados por visualização

conversionRate = pageViews && pageViews > 0 
  ? (data.orders / pageViews) * 100  // ← usar orders, não products
  : 0;
```

**Arquivo**: `src/components/traffic/TrafficProductConversionTable.tsx`

Adicionar filtro por quantidade mínima de visualizações:
```typescript
const [minViews, setMinViews] = useState<number>(0);

// Filtrar produtos com pelo menos X visualizações
const filteredByViews = result.filter(
  item => item.pageViews === null || item.pageViews >= minViews
);
```

UI do filtro:
```tsx
<div className="flex items-center gap-2">
  <span className="text-sm text-muted-foreground">Mín. visualizações:</span>
  <Input 
    type="number" 
    value={minViews} 
    onChange={(e) => setMinViews(Number(e.target.value))}
    className="w-20"
  />
</div>
```

**Arquivo**: `src/components/traffic/TrafficStateConversionTable.tsx`

Mesmo padrão - adicionar filtro por mínimo de sessões.

---

### 5. Atualizar Distribuição de Canais (Pie Chart)

**Arquivo**: `src/hooks/useTrafficAnalysis.ts`

Atualizar channelDistribution para incluir novas categorias:
```typescript
const channelDistribution: ChannelDistribution[] = [
  { name: "Meta Ads", value: currentAgg.sessionsFacebook, color: "hsl(var(--chart-1))" },
  { name: "Google Ads", value: currentAgg.sessionsGoogle, color: "hsl(var(--chart-2))" },
  { name: "TikTok", value: currentAgg.sessionsTiktok, color: "hsl(var(--chart-5))" },
  { name: "Orgânico", value: currentAgg.sessionsOrganic, color: "hsl(var(--chart-3))" },
  { name: "Direto", value: currentAgg.sessionsDirect, color: "hsl(var(--chart-4))" },
  { name: "Social", value: currentAgg.sessionsSocial, color: "#6366f1" }, // NOVO
  { name: "WhatsApp", value: currentAgg.sessionsWhatsapp, color: "#10b981" }, // NOVO
  { name: "Email", value: currentAgg.sessionsEmail, color: "#ec4899" }, // NOVO
].filter(c => c.value > 0);
```

---

### Arquivos a Modificar

| Arquivo | Mudança Principal |
|---------|-------------------|
| `src/hooks/useTrafficAnalysis.ts` | Corrigir métricas do funil, adicionar canais (WhatsApp/Email/Social), corrigir cálculo de conversão |
| `src/components/traffic/TrafficMetricsGrid.tsx` | Adicionar WhatsApp no grid, corrigir labels |
| `src/components/traffic/TrafficFunnelChart.tsx` | Redesign visual completo do funil |
| `src/components/traffic/TrafficProductConversionTable.tsx` | Adicionar filtro por visualizações mínimas, corrigir fórmula |
| `src/components/traffic/TrafficStateConversionTable.tsx` | Adicionar filtro por sessões mínimas |
| `src/components/traffic/TrafficChannelPieChart.tsx` | Suportar novos canais com cores corretas |

---

### Dependências de Dados

Para os novos canais (WhatsApp, Email, Social), precisamos verificar se o sync do GA4 está populando esses dados baseado nas regras de mapeamento UTM. Se não estiver:

1. O sync do GA4 precisa usar as regras de `utm_channel_mappings` para categorizar sessões
2. Ou criar colunas adicionais em `kpi_daily`: `sessions_whatsapp`, `sessions_email`, `sessions_social`

Por enquanto, implementaremos a UI e mostraremos "—" quando os dados não estiverem disponíveis.

---

### Resultado Esperado

| Antes | Depois |
|-------|--------|
| Card vazio no grid | Sessões WhatsApp |
| "Sessões c/ Itens Visualizados" = pageviews | "Sessões c/ View Item" = view_item events |
| Funil com barras simples e monótonas | Funil trapezoidal colorido com abandono visível |
| Taxa de conversão (produtos/views) | Taxa de conversão (pedidos/views) |
| Sem filtro por visualizações | Filtro "Mín. visualizações: [input]" |
| Canais limitados no pie chart | Todos os canais mapeados (WhatsApp, Email, Social) |
