
# Plano: Correções Completas da Página Social Consulting

## Problemas Identificados e Causas Raiz

### 1. Número de seguidores mostra "88.4k" em vez de "88.415"
**Causa:** A função `formatNumber()` usa abreviações (k/M) para valores grandes.
**Solução:** Remover abreviações e usar `toLocaleString("pt-BR")` para exibir números completos com separadores de milhar em todos os cards e tooltips.

### 2. Taxa de Engajamento não funciona
**Causa:** O cálculo usa `avg_likes + avg_comments`, mas essas colunas estão zeradas porque a API do Instagram não fornece diretamente esses valores por mês.
**Solução:** Criar 3 cards de engajamento conforme solicitado:
- Interações/Alcance: `total_interactions / reach * 100`
- Likes+Comments/Alcance: precisa buscar via `/media` endpoint (futura implementação)
- Interações/Seguidores: `total_interactions / total_followers * 100`

### 3. Média de curtidas e comentários = 0
**Causa:** `avg_likes` e `avg_comments` precisam ser calculados buscando posts do período via `/{ig-user-id}/media` e calculando média.
**Solução:** Atualizar Edge Function para buscar média diária de curtidas/comentários do período.

### 4. Cards sem % comparativa com período anterior
**Causa:** O componente `SocialQuickStats` tem a lógica de variação, mas retorna `null` quando `previous === 0`.
**Solução:** Exibir o badge de variação sempre que houver dado anterior válido, e mostrar "—" apenas quando realmente não há dado comparável.

### 5. Gráfico de seguidores perdidos "bagunçado" (dividindo pelo número de dias)
**Causa:** O gráfico diário atual interpola dados mensais, distribuindo igualmente pelos dias — não reflete dados reais diários.
**Solução:** 
- Criar tabela `social_instagram_daily` para armazenar histórico diário de `total_followers`
- Edge Function busca `follower_count` diário e calcula delta real dia-a-dia
- Gráfico mostra dados reais por dia (novos = total_hoje - total_ontem quando positivo)

### 6. Número de novos seguidores = 0
**Causa:** A API do Instagram não expõe `follows/unfollows` diretamente. O Edge Function tenta calcular pelo delta do `follower_count` mas retorna 0 quando há perda líquida.
**Solução:** 
- Armazenar `total_followers` diário
- Calcular: se delta > 0 → novos = delta; se delta < 0 → perdidos = |delta|
- Permitir edição manual como fallback

---

## Arquitetura das Alterações

### Banco de Dados

**Nova tabela:** `social_instagram_daily`
```sql
CREATE TABLE public.social_instagram_daily (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.ecommerce_accounts(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  total_followers BIGINT DEFAULT 0,
  new_followers BIGINT DEFAULT 0,  -- calculado: delta positivo
  lost_followers BIGINT DEFAULT 0, -- calculado: delta negativo
  reach BIGINT DEFAULT 0,
  total_interactions BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, date)
);

ALTER TABLE public.social_instagram_daily ENABLE ROW LEVEL SECURITY;
-- Policies usando can_access_account()
```

**Atualização tabela existente:**
```sql
ALTER TABLE social_instagram_monthly 
ADD COLUMN IF NOT EXISTS avg_likes_daily NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS avg_comments_daily NUMERIC DEFAULT 0;
```

---

### Edge Function: sync-instagram-insights

**Novas funcionalidades:**
1. Buscar `total_followers` diário para cada dia do período
2. Calcular delta dia-a-dia → novos/perdidos
3. Buscar média de likes/comments por dia via `/media` endpoint
4. Salvar dados diários na nova tabela `social_instagram_daily`

**Pseudo-código:**
```typescript
// Para cada dia do período
for (let date = startDate; date <= endDate; date++) {
  // Buscar follower_count do dia
  const followers = await getFollowerCountForDate(date);
  
  // Buscar interações do dia
  const { reach, interactions } = await getDayInsights(date);
  
  // Upsert em social_instagram_daily
  await upsertDailyData({ date, total_followers: followers, reach, interactions });
}

// Calcular deltas após inserção
await calculateDailyDeltas(accountId, startDate, endDate);

// Buscar média de likes/comments via /media
const { avgLikes, avgComments } = await getMediaStats(startDate, endDate);
```

---

### Componente: SocialQuickStats.tsx

**Alterações:**

1. **Remover `formatNumber()` com abreviações** → usar `value.toLocaleString("pt-BR")`

2. **Adicionar 3 cards de engajamento:**
```tsx
const stats = [
  {
    label: "Total Seguidores",
    value: totalFollowers.toLocaleString("pt-BR"),
    // ...
  },
  {
    label: "Eng. Interações/Alcance",
    value: `${(totalInteractions / reach * 100).toFixed(2)}%`,
    // ...
  },
  {
    label: "Eng. Interações/Seguidores", 
    value: `${(totalInteractions / totalFollowers * 100).toFixed(2)}%`,
    // ...
  },
  {
    label: "Média Curtidas/Dia",
    value: avgLikesDaily.toLocaleString("pt-BR"),
    // ...
  },
  {
    label: "Média Comentários/Dia",
    value: avgCommentsDaily.toLocaleString("pt-BR"),
    // ...
  },
];
```

3. **Variação sempre visível quando há dado anterior:**
```tsx
{stat.variation !== null ? (
  <span className={`text-xs font-medium ${...}`}>
    {stat.variation.isPositive ? "+" : "-"}
    {stat.variation.value.toFixed(1)}%
  </span>
) : previousMonthData ? (
  <span className="text-xs text-foreground/40">novo</span>
) : null}
```

---

### Componente: SocialFollowersEvolutionChart.tsx

**Alterações:**

1. **Usar dados reais diários** (não interpolar):
```tsx
// Novo hook
const { dailyData, isLoading } = useSocialInstagramDaily(year, month);

// chartData usa dados reais
const chartData = dailyData.map(d => ({
  day: format(d.date, 'dd'),
  totalFollowers: d.total_followers,
  newFollowers: d.new_followers,
  lostFollowers: -d.lost_followers,
}));
```

2. **Tooltip mostrando números completos:**
```tsx
formatter={(value: number) => [
  Math.abs(value).toLocaleString("pt-BR"), 
  label
]}
```

3. **Remover lógica de interpolação (linhas 62-98)**

---

### Novo Hook: useSocialInstagramDaily.ts

```tsx
export function useSocialInstagramDaily(year: number, month: number) {
  const { currentAccount } = useApp();

  return useQuery({
    queryKey: ["social-instagram-daily", currentAccount?.id, year, month],
    queryFn: async () => {
      const startDate = format(new Date(year, month - 1, 1), 'yyyy-MM-dd');
      const endDate = format(new Date(year, month, 0), 'yyyy-MM-dd');
      
      const { data, error } = await supabase
        .from("social_instagram_daily")
        .select("*")
        .eq("account_id", currentAccount.id)
        .gte("date", startDate)
        .lte("date", endDate)
        .order("date", { ascending: true });

      return data || [];
    },
    enabled: !!currentAccount?.id,
  });
}
```

---

### Atualização useSocialInstagram.ts

**Adicionar campos no interface:**
```tsx
export interface SocialInstagramData {
  // ... campos existentes
  total_followers?: number;
  total_interactions?: number;
  avg_likes?: number;
  avg_comments?: number;
  avg_likes_daily?: number;
  avg_comments_daily?: number;
}
```

---

## Resumo dos Arquivos a Alterar

| Arquivo | Alteração |
|---------|-----------|
| **Novo** `supabase/migrations/XXXX_add_instagram_daily.sql` | Criar tabela `social_instagram_daily` |
| `supabase/functions/sync-instagram-insights/index.ts` | Buscar dados diários, média likes/comments, salvar em tabela diária |
| `src/components/social/SocialQuickStats.tsx` | 5 cards (total, 2x engajamento, média likes, média comments), números completos, variação sempre visível |
| `src/components/social/SocialFollowersEvolutionChart.tsx` | Usar dados reais diários, remover interpolação, números completos |
| **Novo** `src/hooks/useSocialInstagramDaily.ts` | Query para buscar dados diários |
| `src/hooks/useSocialInstagram.ts` | Atualizar interface com novos campos |
| `src/pages/app/SocialConsultingPage.tsx` | Passar dados diários para gráfico |
| `src/components/social/SocialInstagramDataCard.tsx` | Números completos sem abreviações |
| `src/components/social/SocialAnnualOverview.tsx` | Números completos em tooltips e eixos |
| `src/components/social/SocialMonthlyEvolutionChart.tsx` | Números completos |

---

## Resultado Esperado

1. **Total Seguidores:** Mostra "88.415" em vez de "88.4k"
2. **3 Cards de Engajamento:**
   - Interações/Alcance: X.XX%
   - Interações/Seguidores: X.XX%
   - (Likes+Comments/Alcance: placeholder até buscar posts)
3. **Média Curtidas/Dia e Média Comentários/Dia:** Valores reais do período
4. **Variação %:** Sempre visível quando há mês anterior com dados
5. **Gráfico diário de seguidores:** Dados reais por dia, não interpolados
6. **Novos seguidores e perdidos:** Calculados pelo delta diário real (total_hoje - total_ontem)
