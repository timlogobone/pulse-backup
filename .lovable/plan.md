
# Plano: Redesign do Card "Dados do Instagram" no estilo Instagram Insights

## Análise da Imagem de Referência

O dashboard do Instagram Insights possui 4 cards principais com visual distinto:

| Card | Métrica Principal | Sub-métricas | Elementos Visuais |
|------|-------------------|--------------|-------------------|
| **Visualizações** | 2,2 mi (+10,7%) | De seguidores: 32,9% (-3,5%)<br>De não seguidores: 67,1% (+1,8%) | Mini sparkline |
| **Alcance** | 223,4 mil (+9,6%) | De seguidores: 31.716 (+0,2%)<br>De não seguidores: 195.328 (+13,2%) | Mini sparkline |
| **Interações** | 6,6 mil (+3,8%) | Barra de progresso: não seguidores 56%<br>Barra de progresso: seguidores 44% | Mini sparkline + Barras |
| **Seguidores** | 4,6 mil (+25,6%) | Deixaram de seguir: 1.817 (+26,7%) | Mini sparkline |

### Características Visuais:
- Layout em grid 2x2
- Cards com fundo claro e bordas suaves
- Métrica principal grande com variação ao lado
- Mini gráfico de tendência (sparkline) no canto superior direito
- Sub-métricas com ícones de info e variações coloridas (verde/vermelho)
- Barras de progresso horizontais para breakdown de %

---

## Dados Disponíveis vs Necessários

### Dados Já Disponíveis no Sistema

| Métrica | Campo no DB | Disponível |
|---------|-------------|------------|
| Alcance total | `reach` | ✅ |
| Total de seguidores | `total_followers` | ✅ |
| Novos seguidores | `new_followers` (calculado) | ✅ |
| Seguidores perdidos | `lost_followers` (calculado) | ✅ |
| Interações totais | `total_interactions` | ✅ |
| Visitas ao perfil | `profile_visits` | ✅ |
| Cliques no link | `link_clicks` | ✅ |
| Visualizações | — | ❌ |
| Alcance de seguidores | — | ❌ |
| Alcance de não seguidores | — | ❌ |
| Interações de seguidores | — | ❌ |

### Métricas a Adicionar via API

A API do Instagram oferece métricas adicionais que precisamos buscar:

```
// Métricas disponíveis na API
impressions         -> Visualizações (total de vezes que o conteúdo foi exibido)
reach               -> Alcance (já buscamos)
follower_reach      -> Alcance de seguidores (NOVO)
non_follower_reach  -> Alcance de não seguidores (NOVO - calculável)
```

**Nota:** A métrica `follower_reach` vs `non_follower_reach` pode ser calculada:
- `reach_from_followers` = (aprox.) baseado em % da audiência
- OU buscar via endpoint `insights` com breakdown por `follow_type`

---

## Solução Proposta

### 1. Novo Componente: `SocialInstagramInsightsCards.tsx`

Criar um componente que replica o visual do Instagram Insights com 4 cards em grid:

```
+----------------------------------+----------------------------------+
|       📊 VISUALIZAÇÕES          |          🎯 ALCANCE              |
| ┌─────────────────────────────┐ | ┌─────────────────────────────┐ |
| │ Impressões ℹ️         📈    │ | │ Alcance do Instagram ℹ️ 📈 │ |
| │ 2.234.567    ↑ 10,7%       │ | │ 223.456      ↑ 9,6%         │ |
| │                             │ | │                             │ |
| │ De seguidores ℹ️    32,9%  │ | │ De seguidores ℹ️   31.716   │ |
| │ De não seguidores   67,1%  │ | │ De não seguidores  195.328  │ |
| └─────────────────────────────┘ | └─────────────────────────────┘ |
+----------------------------------+----------------------------------+
|       💬 INTERAÇÕES             |         👥 SEGUIDORES            |
| ┌─────────────────────────────┐ | ┌─────────────────────────────┐ |
| │ Interações ℹ️         📈    │ | │ Novos seguidores ℹ️    📈   │ |
| │ 6.543        ↑ 3,8%        │ | │ 4.567        ↑ 25,6%        │ |
| │                             │ | │                             │ |
| │ ████████████████ 56%       │ | │ Deixaram de seguir          │ |
| │ ██████████████   44%       │ | │ 1.817        ↑ 26,7%        │ |
| └─────────────────────────────┘ | └─────────────────────────────┘ |
+----------------------------------+----------------------------------+
```

### 2. Atualização do Edge Function

Adicionar busca de `impressions` (visualizações) e calcular breakdown de seguidores/não-seguidores:

```typescript
// Métricas adicionais a buscar
const params = new URLSearchParams({
  metric: "reach,profile_views,website_clicks,total_interactions,impressions,follower_count",
  period: "day",
  breakdown: "follow_type", // Para separar seguidores/não-seguidores
  // ...
});
```

### 3. Migração do Banco de Dados

Adicionar novas colunas para armazenar breakdown:

```sql
ALTER TABLE social_instagram_monthly 
ADD COLUMN IF NOT EXISTS impressions BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS reach_followers BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS reach_non_followers BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS interactions_followers BIGINT DEFAULT 0,
ADD COLUMN IF NOT EXISTS interactions_non_followers BIGINT DEFAULT 0;

ALTER TABLE social_instagram_daily
ADD COLUMN IF NOT EXISTS impressions BIGINT DEFAULT 0;
```

### 4. Componente de Sparkline

Criar mini gráfico de tendência reutilizável:

```tsx
// SocialSparkline.tsx
interface SparklineProps {
  data: number[]; // últimos 7-30 dias
  color?: string;
  height?: number;
}

function SocialSparkline({ data, color = "#3b82f6", height = 32 }: SparklineProps) {
  return (
    <AreaChart data={data} width={80} height={height}>
      <Area dataKey="value" stroke={color} fill={`${color}20`} />
    </AreaChart>
  );
}
```

---

## Arquivos a Criar/Modificar

| Arquivo | Ação | Descrição |
|---------|------|-----------|
| **Novo** `src/components/social/SocialInsightsCards.tsx` | Criar | Componente principal com 4 cards grid |
| **Novo** `src/components/social/SocialSparkline.tsx` | Criar | Mini gráfico de tendência |
| **Novo** `src/components/social/SocialMetricCard.tsx` | Criar | Card individual reutilizável |
| `supabase/migrations/XXXX_add_impressions.sql` | Criar | Adicionar colunas impressions e breakdown |
| `supabase/functions/sync-instagram-insights/index.ts` | Modificar | Buscar impressions e breakdown |
| `src/hooks/useSocialInstagram.ts` | Modificar | Incluir novos campos na interface |
| `src/pages/app/SocialConsultingPage.tsx` | Modificar | Substituir cards antigos pelo novo componente |
| `src/components/social/SocialInstagramDataCard.tsx` | Manter | Pode ser deprecado ou mantido como fallback |

---

## Estrutura do Novo Componente

```tsx
// SocialInsightsCards.tsx
interface SocialInsightsCardsProps {
  currentData: SocialInstagramData;
  previousData?: SocialInstagramData;
  dailyData: SocialInstagramDailyData[];
}

export function SocialInsightsCards({ currentData, previousData, dailyData }: SocialInsightsCardsProps) {
  // Prepara dados para sparklines (últimos 7-30 dias)
  const reachTrend = dailyData.map(d => d.reach);
  const followersTrend = dailyData.map(d => d.total_followers);
  const interactionsTrend = dailyData.map(d => d.total_interactions);
  
  // Calcula variações
  const reachVariation = calculateVariation(currentData.reach, previousData?.reach);
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Card Visualizações */}
      <SocialMetricCard
        title="Visualizações"
        value={currentData.impressions}
        variation={impressionsVariation}
        sparklineData={impressionsTrend}
        subMetrics={[
          { label: "De seguidores", value: "32,9%", variation: -3.5 },
          { label: "De não seguidores", value: "67,1%", variation: 1.8 },
        ]}
      />
      
      {/* Card Alcance */}
      <SocialMetricCard
        title="Alcance"
        value={currentData.reach}
        variation={reachVariation}
        sparklineData={reachTrend}
        subMetrics={[
          { label: "De seguidores", value: currentData.reach_followers, variation: ... },
          { label: "De não seguidores", value: currentData.reach_non_followers, variation: ... },
        ]}
      />
      
      {/* Card Interações */}
      <SocialMetricCard
        title="Interações"
        value={currentData.total_interactions}
        variation={interactionsVariation}
        sparklineData={interactionsTrend}
        progressBars={[
          { label: "De não seguidores", percent: 56, color: "teal" },
          { label: "De seguidores", percent: 44, color: "teal-light" },
        ]}
      />
      
      {/* Card Seguidores */}
      <SocialMetricCard
        title="Seguidores"
        value={currentData.new_followers}
        variation={followersVariation}
        sparklineData={followersTrend}
        subMetrics={[
          { label: "Deixaram de seguir", value: currentData.lost_followers, variation: ... },
        ]}
      />
    </div>
  );
}
```

---

## Limitações da API do Instagram

**Importante:** A API do Instagram Graph não fornece diretamente:
- Breakdown por tipo de seguidor para todas as métricas
- Impressões separadas de seguidores vs não-seguidores

**Solução Alternativa:**
1. Buscar `reach` e estimar breakdown baseado em histórico
2. Usar a métrica `follower_reach` quando disponível
3. Calcular `non_follower_reach = reach - follower_reach`
4. Para interações, usar proporção similar ao alcance

---

## Resultado Esperado

1. **Visual idêntico ao Instagram Insights** - 4 cards em grid 2x2
2. **Sparklines** mostrando tendência dos últimos dias
3. **Breakdown seguidores/não-seguidores** para alcance e interações
4. **Variações coloridas** (verde positivo, vermelho negativo)
5. **Barras de progresso** para mostrar proporções
6. **Números completos** (sem abreviações k/M, exceto sparklines)
7. **Tooltips informativos** explicando cada métrica
