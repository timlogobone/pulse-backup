
# Plano: Redesign do Modal do Creative Radar em 2 Colunas

## Contexto Técnico

### Por que não é possível puxar o vídeo diretamente?

A API do Meta **não fornece uma URL permanente** para vídeos de anúncios. Mesmo quando buscamos via `video_id` (que a sync já tenta fazer), a URL:

1. **Expira em ~1 hora** - Não pode ser armazenada
2. **Requer permissões específicas** - O token pode não ter acesso
3. **Pode estar bloqueada por políticas do anúncio**

Por isso os campos `video_source_url` estão todos NULL no banco:
```
ad_name: ADV - Coleção Mescla com o top Aurora!
video_source_url: NULL
```

### Solução Oficial do Meta

A forma recomendada pelo Meta para visualizar anúncios é através do endpoint **Ad Previews** (`/{ad-id}/previews`), que retorna um HTML renderizável com o vídeo embutido - **que já está funcionando!** (veja a screenshot).

---

## O que vamos implementar

### 1. Redesign do Modal em 2 Colunas

Layout proposto:
```text
┌────────────────────────────────────────────────────────────────┐
│ ▶ ADV - Nome do Criativo Aqui                       [video] X │
├────────────────────────────────────────────────────────────────┤
│                           │                                    │
│                           │  Conjunto de Anúncio               │
│                           │  LL2% Videos 75%                   │
│     [PREVIEW DO META]     │                                    │
│                           │  Campanha                          │
│     (iframe completo      │  [CONVERSÃO] Vendas+ 2026          │
│      sem rolagem)         │                                    │
│                           │  ───────────────────────────────── │
│                           │                                    │
│                           │  Investimento      Compras         │
│                           │  R$ 195            1               │
│                           │                                    │
│                           │  ROAS              CTR Link        │
│                           │  3.62x             1.37%           │
│                           │                                    │
│                           │  Receita           Impressões      │
│                           │  R$ 705,10         9.310           │
│                           │                                    │
│                           │  Cliques no Link   TSR             │
│                           │  128               11.1%           │
│                           │                                    │
└────────────────────────────────────────────────────────────────┘
```

**Características:**
- Largura máxima de `max-w-5xl` (1024px) para acomodar 2 colunas
- Coluna esquerda: 60% - Preview do anúncio (iframe do Meta)
- Coluna direita: 40% - Métricas e informações
- Preview ocupa altura total disponível (sem rolagem interna)
- Métricas organizadas em grid 2x4 à direita
- Em mobile: layout empilhado (preview em cima, métricas embaixo)

### 2. Corrigir Thumbnails na Sync

A substituição de `/p64x64/` por `/p720x720/` não está funcionando porque o padrão da URL mudou. Vamos verificar e corrigir na sync.

### 3. Melhorar UX de Loading

- Mostrar skeleton enquanto carrega o preview
- Mensagem clara se o preview falhar
- Botão de retry visível

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `src/components/creative/CreativeMediaModal.tsx` | Redesign para 2 colunas |
| `src/components/creative/CreativeMediaContent.tsx` | Ajustar para flex fill |
| `supabase/functions/sync-meta-ads-creatives/index.ts` | Corrigir regex de thumbnail |

---

## Detalhes Técnicos

### Novo Layout do Modal

```tsx
<DialogContent className="max-w-5xl p-0 max-h-[90vh] overflow-hidden">
  <DialogHeader>...</DialogHeader>
  
  <div className="flex flex-col md:flex-row h-[calc(90vh-80px)]">
    {/* Coluna Esquerda - Preview */}
    <div className="md:w-3/5 h-full bg-black flex items-center justify-center">
      <CreativeMediaContent ... />
    </div>
    
    {/* Coluna Direita - Métricas */}
    <ScrollArea className="md:w-2/5 h-full">
      <div className="p-6 space-y-6">
        {/* Ad hierarchy */}
        <div className="space-y-4">
          <div>
            <span className="text-muted-foreground text-xs">Conjunto de Anúncio</span>
            <p className="font-medium">{creative.adset_name}</p>
          </div>
          <div>
            <span className="text-muted-foreground text-xs">Campanha</span>
            <p className="font-medium">{creative.campaign_name}</p>
          </div>
        </div>
        
        <Separator />
        
        {/* Metrics grid 2x4 */}
        <div className="grid grid-cols-2 gap-4">
          <MetricItem label="Investimento" value="R$ 195" />
          <MetricItem label="Compras" value="1" />
          <MetricItem label="ROAS" value="3.62x" highlight />
          <MetricItem label="CTR Link" value="1.37%" />
          ...
        </div>
      </div>
    </ScrollArea>
  </div>
</DialogContent>
```

### Correção do Thumbnail

Atualmente:
```typescript
if (thumbnailUrl && thumbnailUrl.includes('/p64x64/')) {
  thumbnailUrl = thumbnailUrl.replace('/p64x64/', '/p720x720/');
}
```

O problema é que o padrão inclui parâmetros extras. Vamos usar regex:
```typescript
if (thumbnailUrl) {
  // Replace any pNNxNN pattern with p720x720
  thumbnailUrl = thumbnailUrl.replace(/\/p\d+x\d+\//g, '/p720x720/');
}
```

---

## Resultado Esperado

1. Modal com layout profissional em 2 colunas
2. Preview do vídeo visível por inteiro (sem rolagem)
3. Métricas organizadas e fáceis de ler à direita
4. Responsivo: empilha em mobile
5. Thumbnails em melhor resolução (após resync)

