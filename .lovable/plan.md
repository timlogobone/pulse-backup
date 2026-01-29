

# Plano: Correções e Melhorias no Creative Radar

## Problemas Identificados

| # | Problema | Diagnóstico |
|---|----------|-------------|
| 1 | Anúncios da FeedZone aparecem na Criare | **Não é vazamento de dados** - O anúncio "ADV - [ângulo] - Video do pedido" está na conta Criare. A sync está puxando todos os ads da Conta de Anúncios Meta `[CA] Criare Fitness`. Os ads de diferentes marcas são gerenciados na mesma conta Meta. |
| 2 | Thumbnails em baixa resolução (64x64) | Meta retorna `p64x64` por padrão. Precisa solicitar resolução maior |
| 3 | Vídeo não reproduz | Meta API não fornece URL direta do vídeo via creative thumbnail. Precisa buscar `source_url` do video separadamente |
| 4 | Falta filtro por tipo (Video/Carrossel) | Não implementado |
| 5 | ROAS e Vendas (Revenue) = 0 | A sync extrai `action_values` mas **o valor não está sendo gravado**. O DB mostra `total_revenue: 0` com 233 compras |
| 6 | Falta métrica Custo por Resultado (CPA) | Não implementado |

---

## Soluções

### 1. Problema da "Conta Compartilhada" (Ads de outras marcas)

Este **não é um bug de isolamento de dados**. A conta de anúncios Meta `[CA] Criare Fitness` (ID: 498522588600367) contém campanhas de diferentes marcas gerenciadas pela mesma agência/pessoa.

**Possíveis soluções:**
- **Opção A (Recomendada):** Filtrar por Campanha no frontend - já temos esse filtro
- **Opção B:** Adicionar campo para filtrar apenas campanhas específicas na configuração da integração
- **Opção C:** Orientar o usuário a configurar uma conta de anúncios separada por marca

### 2. Thumbnails em Alta Resolução

Alterar a requisição do creative para solicitar tamanho maior:
- De: `creative{id,thumbnail_url,object_type}`
- Para: `creative{id,thumbnail_url,object_type,thumbnail_width_720}`

Ou usar o endpoint direto para obter thumbnail em resolução maior:
```
GET /{creative_id}?fields=thumbnail_url&thumbnail_height=720
```

### 3. Player de Vídeo Funcional

Para vídeos, buscar a source URL:
```
GET /{video_id}?fields=source,picture&access_token=...
```

Adicionar coluna `video_source_url` na tabela e renderizar player HTML5.

### 4. Filtro por Tipo de Anúncio

Adicionar Select com opções: Todos, Vídeo, Carrossel, Imagem.

### 5. Corrigir Revenue (ROAS e Vendas)

O problema está na extração de `action_values` na Edge Function. Precisa debug para verificar:
1. Se Meta está retornando `action_values` no response
2. Se o parseFloat está funcionando corretamente

### 6. Adicionar Métrica CPA (Custo por Resultado)

Adicionar métrica calculada: `cpa = spend / purchases` (quando purchases > 0).

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `supabase/functions/sync-meta-ads-creatives/index.ts` | Buscar thumbnail 720px, video source, debug action_values |
| `src/hooks/useCreativeMetricsConfig.ts` | Adicionar métrica CPA |
| `src/hooks/useCreativeRadar.ts` | Calcular CPA |
| `src/components/creative/CreativeRadarFilters.tsx` | Adicionar filtro por tipo |
| `src/pages/app/CreativeRadarPage.tsx` | Adicionar estado para filtro de tipo |
| Migração SQL | Adicionar coluna `video_source_url` (opcional) |

---

## Implementação Detalhada

### 1. Fix Revenue - Edge Function

O problema parece estar na extração. Vou adicionar logs e verificar o formato correto:

```typescript
// Debugging action_values
console.log("Action values sample:", JSON.stringify(row.action_values));

const actionValues = row.action_values || [];
// Meta pode retornar purchase, omni_purchase, ou onsite_purchase
const purchaseValue = actionValues.find(
  (a: any) => 
    a.action_type === "purchase" || 
    a.action_type === "omni_purchase" ||
    a.action_type === "onsite_conversion.purchase"
);
const revenue = purchaseValue ? parseFloat(purchaseValue.value) : 0;

console.log(`Ad ${row.ad_id}: purchases=${purchases}, revenue=${revenue}`);
```

### 2. Thumbnail de Alta Resolução

```typescript
// Alterar campos do creative
const adsUrl = `https://graph.facebook.com/v21.0/${adAccountId}/ads?fields=id,name,adset_id,adset{name},campaign_id,campaign{name},creative{id,thumbnail_url,object_type,video_id}&effective_status=["ACTIVE","PAUSED"]&limit=100&access_token=${accessToken}`;

// Para cada ad com video_id, buscar source URL
if (creative?.video_id) {
  const videoUrl = `https://graph.facebook.com/v21.0/${creative.video_id}?fields=source,thumbnails&access_token=${accessToken}`;
  const videoRes = await fetch(videoUrl);
  const videoData = await videoRes.json();
  // videoData.source = URL do vídeo
  // videoData.thumbnails = array com diferentes tamanhos
}
```

### 3. Adicionar Métrica CPA

```typescript
// useCreativeMetricsConfig.ts
{ id: "cpa", label: "Custo por Compra", format: "currency", decimals: 2 },

// useCreativeRadar.ts - calcular CPA
cpa: purchases > 0 ? spend / purchases : 0,
```

### 4. Filtro por Tipo

```typescript
// CreativeRadarFilters.tsx
<Select value={formatFilter} onValueChange={setFormatFilter}>
  <SelectTrigger className="w-[140px] h-9">
    <SelectValue placeholder="Tipo" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="all">Todos</SelectItem>
    <SelectItem value="video">Vídeo</SelectItem>
    <SelectItem value="carousel">Carrossel</SelectItem>
    <SelectItem value="image">Imagem</SelectItem>
  </SelectContent>
</Select>

// CreativeRadarPage.tsx
const [formatFilter, setFormatFilter] = useState<string>("all");

// No processedCreatives useMemo
if (formatFilter !== "all") {
  result = result.filter(c => c.format === formatFilter);
}
```

---

## Seção Técnica

### Por que Revenue está 0?

A Meta API retorna `action_values` com structure:
```json
{
  "action_values": [
    { "action_type": "omni_purchase", "value": "150.00" },
    { "action_type": "purchase", "value": "150.00" }
  ]
}
```

Possíveis causas do problema:
1. O campo pode não estar sendo retornado pela API (precisa verificar se está no `fields`)
2. A conta pode não ter configurado o pixel de conversão corretamente
3. O action_type pode ser diferente (`onsite_conversion.purchase`, `offsite_conversion.fb_pixel_purchase`)

### Resolução de Thumbnails Meta

A URL de thumbnail contém parâmetros de tamanho:
- `p64x64` = 64x64 pixels
- `p180x180` = 180x180 pixels
- `p720x720` = 720x720 pixels

Podemos:
1. Substituir `p64x64` por `p720x720` na URL (hack)
2. Solicitar thumbnail_url com width específico via API

### Video Source

Meta fornece `video_id` no creative. Com ele, podemos:
```
GET /{video_id}?fields=source&access_token=...
```

Retorna URL temporária para o vídeo que pode ser usada em player HTML5.

---

## Resultado Esperado

1. Thumbnails em alta resolução (720px)
2. Vídeos reproduzíveis no modal
3. ROAS e Vendas mostrando valores corretos
4. Nova métrica CPA (Custo por Compra)
5. Filtro por tipo de anúncio (Vídeo/Carrossel/Imagem)
6. Usuário entende que ads de outras marcas vêm da mesma conta Meta

