

# Plano: Melhorias no Creative Radar - Ordenação, Filtros e Visual

## Resumo dos Problemas Identificados

| # | Problema | Causa |
|---|----------|-------|
| 1 | Cards não ordenam por métrica principal | Ordenação fixa por `spend`, não considera métrica selecionada |
| 2 | Falta botão para filtrar ads ativos | Não implementado |
| 3 | Falta filtro de busca por nome | Não implementado |
| 4 | Nome do ad cortado | CSS `truncate` limita a 1 linha |
| 5 | Nome do adset não aparece | Card mostra só `campaign_name` |
| 6 | Player de vídeo não funciona | Modal mostra apenas thumbnail, não tem player real |
| 7 | Visual dos cards pode melhorar | Design básico, pode ser mais atraente |
| 8 | ROAS e Vendas mostrando 0 | Meta API não retorna `action_values` (revenue) na sync |

---

## Soluções Propostas

### 1. Ordenação por Métrica Principal

Adicionar lógica para ordenar os criativos pela métrica principal selecionada, com opção de ordem crescente/decrescente.

**Alterações:**
- `CreativeRadarFilters.tsx`: Adicionar botão de toggle ASC/DESC
- `CreativeRadarPage.tsx`: Adicionar estado `sortDirection` 
- `useCreativeRadar.ts` ou página: Aplicar ordenação dinâmica

### 2. Filtro de Ads Ativos

Adicionar toggle para mostrar apenas ads com `status=ACTIVE` (atualmente a API busca ACTIVE e PAUSED).

**Alterações:**
- `CreativeRadarFilters.tsx`: Adicionar Switch "Apenas Ativos"
- Passar filtro para lógica de exibição

### 3. Filtro de Busca por Nome

Adicionar campo de busca para filtrar ads pelo nome.

**Alterações:**
- `CreativeRadarFilters.tsx`: Adicionar Input de busca
- `CreativeRadarPage.tsx`: Filtrar lista de criativos localmente

### 4. Nome do Ad em 2 Linhas

Alterar CSS do título para permitir 2 linhas com elipse.

**Alterações:**
- `CreativeCard.tsx`: Mudar de `truncate` para `line-clamp-2`

### 5. Mostrar Nome do Adset

Exibir adset_name além do campaign_name no card.

**Alterações:**
- `CreativeCard.tsx`: Adicionar linha para adset_name

### 6. Player de Vídeo Funcional

Atualmente o modal mostra apenas a thumbnail. Para vídeos funcionar, precisa:
- Buscar `video_id` do creative na API Meta
- Usar esse ID para obter a source URL do vídeo
- Renderizar player HTML5 ou embed

**Alterações:**
- `sync-meta-ads-creatives/index.ts`: Adicionar `video_id` à busca e salvar no DB
- Migração SQL: Adicionar coluna `video_source_url` na tabela
- `CreativeMediaModal.tsx`: Renderizar `<video>` tag para vídeos

### 7. Melhoria Visual dos Cards

Aplicar design mais moderno e atrativo:
- Thumbnail maior
- Cores e badges mais destacados
- Métricas com visual melhorado
- Hover effects

**Alterações:**
- `CreativeCard.tsx`: Redesign completo

### 8. Corrigir ROAS e Vendas (Revenue)

O Meta API retorna revenue em `action_values` (não `actions`). A Edge Function precisa:
- Adicionar `action_values` aos campos solicitados
- Extrair o valor de purchase de `action_values`

**Alterações:**
- `sync-meta-ads-creatives/index.ts`: Adicionar `action_values` e extrair revenue

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `src/components/creative/CreativeRadarFilters.tsx` | Adicionar ordenação, busca, filtro ativos |
| `src/components/creative/CreativeCard.tsx` | Redesign visual, 2 linhas no título, mostrar adset |
| `src/components/creative/CreativeMediaModal.tsx` | Adicionar player de vídeo funcional |
| `src/pages/app/CreativeRadarPage.tsx` | Estados de ordenação, busca e filtros |
| `supabase/functions/sync-meta-ads-creatives/index.ts` | Buscar action_values, video_source_url |

---

## Detalhes de Implementação

### 1. Ordenação por Métrica

```typescript
// CreativeRadarPage.tsx
const [sortDirection, setSortDirection] = useState<"desc" | "asc">("desc");

// Ordenar criativos
const sortedCreatives = useMemo(() => {
  if (!data?.creatives) return [];
  return [...data.creatives].sort((a, b) => {
    const aVal = a[primaryMetric as keyof Creative] as number;
    const bVal = b[primaryMetric as keyof Creative] as number;
    return sortDirection === "desc" ? bVal - aVal : aVal - bVal;
  });
}, [data?.creatives, primaryMetric, sortDirection]);

// CreativeRadarFilters.tsx - Adicionar botão
<Button
  variant="outline"
  size="sm"
  onClick={() => setSortDirection(prev => prev === "desc" ? "asc" : "desc")}
>
  {sortDirection === "desc" ? <ArrowDown /> : <ArrowUp />}
</Button>
```

### 2. Filtro de Busca e Ativos

```typescript
// CreativeRadarFilters.tsx
<Input
  placeholder="Buscar por nome..."
  value={searchQuery}
  onChange={(e) => setSearchQuery(e.target.value)}
  className="w-[200px]"
/>

<div className="flex items-center gap-2">
  <Switch checked={showOnlyActive} onCheckedChange={setShowOnlyActive} />
  <Label>Apenas ativos</Label>
</div>
```

### 3. Nome em 2 Linhas + Adset

```typescript
// CreativeCard.tsx
<h4 className="font-medium text-sm line-clamp-2" title={creative.ad_name}>
  {creative.ad_name}
</h4>
<p className="text-xs text-muted-foreground truncate" title={creative.adset_name}>
  {creative.adset_name}
</p>
<p className="text-xs text-muted-foreground/70 truncate" title={creative.campaign_name}>
  {creative.campaign_name}
</p>
```

### 4. Player de Vídeo

```typescript
// CreativeMediaModal.tsx
{isVideo && creative.video_source_url ? (
  <video
    src={creative.video_source_url}
    controls
    autoPlay
    className="w-full h-full object-contain"
  />
) : (
  <img ... />
)}
```

### 5. Buscar Revenue (action_values)

```typescript
// sync-meta-ads-creatives/index.ts
const insightFields = [
  "ad_id",
  "ad_name",
  // ... existing fields
  "action_values", // ADICIONAR
].join(",");

// Extrair revenue
const actionValues = row.action_values || [];
const revenue = actionValues.find(
  (a: any) => a.action_type === "purchase" || a.action_type === "omni_purchase"
)?.value || 0;
```

### 6. Visual Melhorado do Card

```typescript
// CreativeCard.tsx - Novo design
<Card className="bg-card border-border/50 hover:border-primary/50 transition-all hover:shadow-lg">
  <CardContent className="p-0">
    {/* Thumbnail maior no topo */}
    <div className="relative aspect-square w-full">
      <img src={creative.thumbnail_url} className="w-full h-full object-cover" />
      {/* Overlay com formato e status */}
      <div className="absolute top-2 left-2">
        <Badge variant="secondary">{creative.format}</Badge>
      </div>
    </div>
    
    {/* Info section */}
    <div className="p-4 space-y-3">
      <h4 className="font-medium text-sm line-clamp-2">{creative.ad_name}</h4>
      <div className="text-xs text-muted-foreground">
        <p className="truncate">{creative.adset_name}</p>
        <p className="truncate text-muted-foreground/60">{creative.campaign_name}</p>
      </div>
      
      {/* Metrics grid */}
      <div className="grid grid-cols-2 gap-2 pt-2 border-t">
        {metricOrder.map(metricId => (
          <CreativeMetricRow key={metricId} ... />
        ))}
      </div>
    </div>
  </CardContent>
</Card>
```

---

## Seção Técnica

### Meta API: action_values para Revenue

O campo `actions` retorna contagens (ex: 5 purchases), mas o valor monetário está em `action_values`:

```json
{
  "actions": [{ "action_type": "purchase", "value": "5" }],
  "action_values": [{ "action_type": "purchase", "value": "150.00" }]
}
```

### Video Source URL

Para obter a URL do vídeo, após ter o `video_id`:

```
GET /{video_id}?fields=source&access_token=...
```

Retorna:
```json
{ "source": "https://video.xx.fbcdn.net/..." }
```

Esta URL pode ser usada diretamente em uma tag `<video>`.

### Nota sobre Status de Ads

A Edge Function atual busca `effective_status=["ACTIVE","PAUSED"]`. Para filtrar no frontend:
- Precisaríamos adicionar coluna `status` na tabela `meta_ad_insights`
- Ou filtrar por ads que tiveram spend > 0 no período

---

## Resultado Esperado

1. Cards ordenados pela métrica principal selecionada (maior/menor)
2. Toggle para ver apenas ads ativos
3. Campo de busca funcional por nome do ad
4. Títulos exibidos em até 2 linhas
5. Nome do adset visível junto com campanha
6. Vídeos reproduzem ao clicar no modal
7. Cards com visual moderno e atrativo
8. ROAS e Vendas exibindo valores corretos

