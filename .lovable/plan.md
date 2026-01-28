
# Plano: Correção das Métricas Instagram Insights

## Diagnóstico dos Problemas

Após análise da documentação oficial da API Instagram Graph v21/v22, identifiquei 3 problemas:

| Métrica | Problema | Solução |
|---------|----------|---------|
| **Visualizações** | `impressions` foi deprecado na v22.0 | Usar nova métrica `views` |
| **Novos Seguidores** | Cálculo manual errado (diferença entre dias) | Usar `follows_and_unfollows` com breakdown `follow_type` |
| **Lost Followers** | Mesmo problema acima | Extrair de `follows_and_unfollows` |

---

## Métricas Corretas (Documentação Oficial)

### Tabela de Métricas Disponíveis

```
| Métrica                | Period | Breakdown                  | Descrição                              |
|------------------------|--------|----------------------------|----------------------------------------|
| views                  | day    | follower_type,             | Visualizações do conteúdo              |
|                        |        | media_product_type         |                                        |
| reach                  | day    | media_product_type,        | Alcance único de contas                |
|                        |        | follow_type                |                                        |
| total_interactions     | day    | media_product_type         | Curtidas + comentários + salvamentos   |
| follows_and_unfollows  | day    | follow_type                | Seguidores ganhos e perdidos           |
```

---

## Alterações no Edge Function

### 1. Buscar `views` em vez de `impressions`

A nova chamada deve usar:
```typescript
metric: "reach,views,profile_views,website_clicks,total_interactions"
```

### 2. Buscar `follows_and_unfollows` com breakdown

Nova chamada dedicada:
```typescript
const followerParams = new URLSearchParams({
  metric: "follows_and_unfollows",
  period: "day",
  metric_type: "total_value",
  breakdown: "follow_type",
  since: startTimestamp,
  until: endTimestamp,
  access_token: accessToken,
});
```

A resposta terá formato:
```json
{
  "data": [{
    "name": "follows_and_unfollows",
    "total_value": {
      "breakdowns": [{
        "results": [
          { "dimension_values": ["FOLLOWER"], "value": 4600 },
          { "dimension_values": ["NON_FOLLOWER"], "value": 1817 }
        ]
      }]
    }
  }]
}
```

### 3. Atualizar parsing de breakdowns

Extrair corretamente:
- `FOLLOWER` → novos seguidores (4.600 no exemplo)
- `NON_FOLLOWER` → unfollows/saídas (1.817 no exemplo)

---

## Código Atualizado do Edge Function

### Modificar `getInstagramInsights()`

```typescript
async function getInstagramInsights(
  accessToken: string,
  instagramBusinessId: string,
  startDate: Date,
  endDate: Date
): Promise<InstagramInsightsData> {
  const metricsUrl = `https://graph.facebook.com/v21.0/${instagramBusinessId}/insights`;
  
  // 1. Fetch main metrics including new 'views' metric
  const params = new URLSearchParams({
    metric: "reach,views,profile_views,website_clicks,total_interactions",
    period: "day",
    metric_type: "total_value",
    since: Math.floor(startDate.getTime() / 1000).toString(),
    until: Math.floor(endDate.getTime() / 1000).toString(),
    access_token: accessToken,
  });

  // ... parse reach, views, profile_views, website_clicks, total_interactions

  // 2. Fetch follows_and_unfollows with breakdown
  const followParams = new URLSearchParams({
    metric: "follows_and_unfollows",
    period: "day",
    metric_type: "total_value",
    breakdown: "follow_type",
    since: Math.floor(startDate.getTime() / 1000).toString(),
    until: Math.floor(endDate.getTime() / 1000).toString(),
    access_token: accessToken,
  });

  const followResponse = await fetch(`${metricsUrl}?${followParams}`);
  const followData = await followResponse.json();

  let follows = 0;
  let unfollows = 0;

  if (followData.data?.[0]?.total_value?.breakdowns?.[0]?.results) {
    for (const result of followData.data[0].total_value.breakdowns[0].results) {
      if (result.dimension_values?.includes("FOLLOWER")) {
        follows = result.value || 0;
      } else if (result.dimension_values?.includes("NON_FOLLOWER")) {
        unfollows = result.value || 0;
      }
    }
  }

  // 3. Reach breakdown by follow_type (já implementado)
  // ...

  return {
    reach: totalReach,
    impressions: totalViews, // Agora vem da métrica 'views'
    profile_views: totalProfileViews,
    website_clicks: totalWebsiteClicks,
    follower_count: currentFollowerCount,
    follows: follows,        // De follows_and_unfollows -> FOLLOWER
    unfollows: unfollows,    // De follows_and_unfollows -> NON_FOLLOWER
    total_interactions: totalInteractions,
    // ...
  };
}
```

---

## Resultado Esperado

Após as correções, os cards devem exibir:

| Card | Valor Atual | Valor Esperado |
|------|-------------|----------------|
| Visualizações | 0 | ~2,2 mi |
| Alcance | 219.685 ✅ | 223.400 |
| Interações | 6.520 ✅ | 6.600 |
| Novos Seguidores | 0 | ~4.600 |
| Deixaram de seguir | 194 | ~1.817 |

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `supabase/functions/sync-instagram-insights/index.ts` | Adicionar `views`, usar `follows_and_unfollows` |

---

## Seção Técnica

### Chamadas de API Necessárias

```
1. GET /{ig_user_id}/insights
   ?metric=reach,views,profile_views,website_clicks,total_interactions
   &period=day
   &metric_type=total_value
   &since={start}&until={end}

2. GET /{ig_user_id}/insights
   ?metric=follows_and_unfollows
   &period=day
   &metric_type=total_value
   &breakdown=follow_type
   &since={start}&until={end}

3. GET /{ig_user_id}/insights
   ?metric=reach
   &period=day
   &metric_type=total_value
   &breakdown=follow_type
   &since={start}&until={end}

4. GET /{ig_user_id}
   ?fields=followers_count
```

### Mapeamento de Campos

```
API Response                 → Database Field
-------------------------------------------
views (total_value)          → impressions
reach (total_value)          → reach
reach (FOLLOWER breakdown)   → reach_followers
reach (NON_FOLLOWER)         → reach_non_followers
follows_and_unfollows (FOLLOWER)     → new_followers
follows_and_unfollows (NON_FOLLOWER) → lost_followers
total_interactions           → total_interactions
```
