

## Plano: Melhorar Mídia dos Criativos no Creative Radar

### Problema Atual
1. **Thumbnails minúsculas (64x64px)** - A API do Meta retorna thumbnails de 64x64 por padrão. O código tenta trocar a resolução via regex mas o padrão não corresponde ao formato real da URL.
2. **video_source_url sempre NULL** - O código busca o vídeo mas não está salvando corretamente ou as URLs expiram.
3. **Sem image_url para anúncios de imagem** - Não temos a URL da imagem em tamanho real, apenas a thumbnail minúscula.
4. **Modal mostra iframe do Meta** - Experiência ruim (como mostrado no print), ao invés de exibir a mídia diretamente.

### Solucao

#### 1. Banco de Dados - Nova coluna `image_url`
- Adicionar coluna `image_url TEXT` na tabela `meta_ad_insights` para armazenar a URL da imagem em tamanho real dos anuncios de imagem/carousel.

#### 2. Edge Function `sync-meta-ads-creatives` - Buscar mídias corretas
- **Thumbnails em alta resolucao**: Ao buscar os ads, solicitar o `creative` com `thumbnail_width=720` e `thumbnail_height=720` como parametros da query, OU buscar cada creative individualmente com esses parametros. Alternativa mais simples: usar o campo `image_url` do creative para imagens.
- **Adicionar campo `image_url`** na query de ads: `creative{id,thumbnail_url,object_type,video_id,image_url}` - o `image_url` retorna a imagem em tamanho real para anuncios de imagem.
- **Video source URL**: Garantir que a busca do video source (`GET /{video-id}?fields=source,picture`) funcione e que o resultado seja salvo corretamente. Adicionar logs de debug.
- **Fallback para thumbnail**: Para videos, usar `picture` do video endpoint como thumbnail em alta resolucao.

#### 3. Hook `useCreativeRadar` - Incluir novo campo
- Adicionar `image_url` ao tipo `Creative` e mapear no aggregador.

#### 4. Modal `CreativeMediaContent` - Exibir midia diretamente
- **Videos**: Priorizar `video_source_url` para player nativo HTML5. Remover fallback para iframe do Meta preview.
- **Imagens**: Usar `image_url` (tamanho real) ao inves de `thumbnail_url` (64px).
- **Card de listagem (`CreativeCard`)**: Usar `image_url` como fallback quando `thumbnail_url` nao estiver boa.

### Detalhes Tecnicos

**Campos da API Meta a utilizar:**
- `creative{id,thumbnail_url,object_type,video_id,image_url}` - `image_url` retorna imagem em tamanho real
- `GET /{video-id}?fields=source,picture` - `source` = URL mp4 direta, `picture` = thumbnail do video em boa resolucao

**Arquivos a modificar:**
1. `supabase/migrations/` - Nova migracao adicionando coluna `image_url`
2. `supabase/functions/sync-meta-ads-creatives/index.ts` - Buscar e salvar `image_url`, melhorar fetch de video source
3. `src/integrations/supabase/types.ts` - Sera atualizado automaticamente
4. `src/hooks/useCreativeRadar.ts` - Adicionar `image_url` ao tipo Creative
5. `src/components/creative/CreativeMediaContent.tsx` - Usar `image_url` para imagens e priorizar video nativo
6. `src/components/creative/CreativeCard.tsx` - Usar `image_url` como fallback para thumbnail no card
7. `src/components/creative/CreativeMediaModal.tsx` - Simplificar, remover dependencia de iframe preview

**Apos deploy:** Sera necessario re-sincronizar os criativos para popular os novos campos (`image_url` e `video_source_url` corrigido).

