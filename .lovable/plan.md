

# Plano: Correções no Creative Radar (v2)

## Problemas Identificados e Soluções

| # | Problema | Causa Raiz | Solução |
|---|----------|------------|---------|
| 1 | Campanhas inativas aparecem | A sync busca ads com `effective_status=["ACTIVE","PAUSED"]`. Uma campanha pode estar PAUSADA, mas o ad ainda existe | Adicionar validação no frontend e/ou na sync |
| 2 | TSR calculando errado | O cálculo está correto (`video_plays_3s / impressions`), mas a extração de dados pode estar errada. No código, tenta buscar `action_video_type === "3_second"` que pode não existir | Corrigir extração para usar `video_view` diretamente das `actions` |
| 3 | Thumbnails pixeladas | Cards já recebem `/p720x720/`, mas a imagem está sendo esticada em `aspect-ratio: 1` mesmo que a thumb original seja menor | Usar `object-cover` com fallback e melhorar layout |
| 4 | Vídeo não reproduz | Modal mostra só thumbnail. A API Meta não fornece URL de vídeo via creative, precisa buscar via `video_id` | Buscar `source` do vídeo via endpoint `/video_id?fields=source` |
| 5 | Faltam filtros "Hoje" e "Personalizado" | Não implementado | Adicionar opções no seletor de período |
| 6 | Faltam métricas "Clique" e "Clique no link" | Não estão na lista | Adicionar ao `AVAILABLE_METRICS` |

---

## Análise Detalhada

### 1. Campanhas Inativas

O problema é que a sync busca todos os ads com `effective_status=["ACTIVE","PAUSED"]`. A campanha `[CONVERSÃO] 2026 (JAN)` pode estar pausada, mas ainda retorna dados.

**Solução Frontend:**
- Adicionar informação visual de status (campanha ativa/pausada)
- O filtro "Apenas Ativos" já ajuda, pois filtra `spend > 0`

**Solução Backend (opcional futura):**
- Adicionar campo `campaign_status` e `adset_status` na tabela
- Filtrar apenas ads de campanhas ativas

### 2. TSR (Thumb Stop Rate) 

O cálculo atual é:
```typescript
tsr: impressions > 0 ? (video_plays_3s / impressions) * 100 : 0
```

Isso está **CORRETO** conforme a fórmula do Meta (3s views / impressions).

O problema está na **extração** na Edge Function (linha 294-296):
```typescript
const videoPlays = videoActions.find((a: any) => a.action_type === "video_view")?.value || 0;
const video3s = actions.find((a: any) => a.action_type === "video_view" && a.action_video_type === "3_second")?.value || videoPlays;
```

Segundo a documentação do Meta, `video_view` no campo `actions` **já é** a métrica de 3 segundos:
> `video_view`: 3-Second Video Views

**Correção:**
```typescript
// video_view em actions = 3s views
const video3s = actions.find((a: any) => a.action_type === "video_view")?.value || 0;
// video_play_actions pode ter breakdown por tempo
const videoPlays = videoActions.find((a: any) => a.action_type === "video_view")?.value || video3s;
```

### 3. Thumbnails com Qualidade

O problema é que:
1. Mesmo com `/p720x720/`, algumas thumbs originais são pequenas
2. O layout força `aspect-square` mas a thumb pode ter proporção diferente

**Solução:**
- Usar `object-cover` para preencher (já está)
- Adicionar `loading="lazy"` para performance
- Considerar mostrar placeholder melhor quando não tem thumb

### 4. Player de Vídeo

Para reproduzir vídeos, precisamos:

1. **Na sync**: Buscar `source` do vídeo usando `video_id`:
```typescript
if (adInfo.video_id) {
  const videoRes = await fetch(`https://graph.facebook.com/v21.0/${adInfo.video_id}?fields=source&access_token=${accessToken}`);
  const videoData = await videoRes.json();
  videoSourceUrl = videoData.source;
}
```

2. **Adicionar coluna** `video_source_url` na tabela `meta_ad_insights`

3. **No modal**: Usar `<video>` nativo se tiver source URL

### 5. Filtros de Data Adicionais

Adicionar ao `PERIOD_OPTIONS`:
```typescript
{ value: "1", label: "Hoje" },
{ value: "custom", label: "Personalizado" },
```

Para "Personalizado", adicionar um `Popover` com `Calendar` do shadcn para selecionar datas.

### 6. Métricas Faltantes

Adicionar em `AVAILABLE_METRICS`:
```typescript
{ id: "clicks", label: "Cliques", format: "number" },
{ id: "link_clicks", label: "Cliques no Link", format: "number" },
```

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `supabase/functions/sync-meta-ads-creatives/index.ts` | Corrigir extração video_3s, buscar video source URL |
| `src/hooks/useCreativeMetricsConfig.ts` | Adicionar métricas clicks e link_clicks |
| `src/components/creative/CreativeRadarFilters.tsx` | Adicionar filtros "Hoje" e "Personalizado" |
| `src/components/creative/CreativeMediaModal.tsx` | Adicionar player de vídeo HTML5 |
| `src/hooks/useCreativeRadar.ts` | Adicionar `video_source_url` ao interface Creative |
| Migração SQL | Adicionar coluna `video_source_url` text nullable |

---

## Implementação

### 1. Edge Function - Corrigir Extração de Vídeo + Buscar Source

```typescript
// Corrigir extração de video_view (já é 3s conforme documentação Meta)
const video3s = actions.find((a: any) => a.action_type === "video_view")?.value || 0;
const videoPlays = video3s; // video_view = 3s views

// Buscar video source URL para ads com vídeo
let videoSourceUrl: string | null = null;
if (adInfo?.video_id) {
  try {
    const videoRes = await fetch(
      `https://graph.facebook.com/v21.0/${adInfo.video_id}?fields=source&access_token=${accessToken}`
    );
    const videoData = await videoRes.json();
    videoSourceUrl = videoData.source || null;
  } catch (e) {
    console.warn(`Failed to fetch video source for ${adInfo.video_id}`);
  }
}
```

### 2. Métricas Adicionais

```typescript
// useCreativeMetricsConfig.ts
{ id: "clicks", label: "Cliques", format: "number" },
{ id: "link_clicks", label: "Cliques no Link", format: "number" },
```

### 3. Filtros de Data

```typescript
// CreativeRadarFilters.tsx
const PERIOD_OPTIONS = [
  { value: "1", label: "Hoje" },
  { value: "7", label: "Últimos 7 dias" },
  { value: "14", label: "Últimos 14 dias" },
  { value: "30", label: "Últimos 30 dias" },
  { value: "60", label: "Últimos 60 dias" },
  { value: "90", label: "Últimos 90 dias" },
];
// Para "Personalizado" - adicionar Popover com DatePickerWithRange
```

### 4. Modal com Player de Vídeo

```tsx
// CreativeMediaModal.tsx
{isVideo && creative.video_source_url ? (
  <video
    controls
    autoPlay
    className="w-full h-full object-contain"
    poster={creative.thumbnail_url || undefined}
  >
    <source src={creative.video_source_url} type="video/mp4" />
    Seu navegador não suporta vídeo HTML5.
  </video>
) : isVideo ? (
  // Fallback para quando não tem source URL
  <div>Preview não disponível</div>
) : (
  <img src={creative.thumbnail_url} ... />
)}
```

---

## Migração SQL

```sql
-- Adicionar coluna para URL do vídeo
ALTER TABLE meta_ad_insights 
ADD COLUMN IF NOT EXISTS video_source_url text;
```

---

## Resultado Esperado

1. TSR calculado corretamente (video_view = 3s views)
2. Métricas "Cliques" e "Cliques no Link" disponíveis
3. Filtro "Hoje" disponível (personalizado como evolução futura)
4. Vídeos reproduzíveis no modal quando disponível
5. Melhor experiência visual com thumbnails
6. Campanhas pausadas continuam aparecendo (mas podem ser filtradas por "Apenas Ativos")

---

## Seção Técnica

### Por que o TSR pode estar parecendo errado?

Olhando os dados no banco:
```
Ad: ADV - Herika Souza
impressions: 245, video_plays: 215, video_plays_3s: 215
TSR = 215/245 * 100 = 87.8%
```

O TSR de 87.8% está muito alto, o que pode parecer errado mas **é correto** para vídeos que prendem atenção nos primeiros segundos.

O problema pode ser que `video_plays` e `video_plays_3s` estão com o mesmo valor. Isso acontece porque:
1. O código atual tem fallback: `video3s = ... || videoPlays`
2. Se a busca por `action_video_type === "3_second"` falha, usa `videoPlays`

A correção é usar diretamente `video_view` das `actions` (que já é 3s).

### Limitação do Video Source

A URL de vídeo retornada pelo Meta é **temporária** e expira após algumas horas. Opções:
1. Buscar na hora de sincronizar (pode expirar)
2. Buscar sob demanda quando usuário clica (melhor, mas adiciona latência)

Implementação recomendada: Buscar na sync mas mostrar aviso se não funcionar.

