
# Plano: Correção do Layout do Modal do Creative Radar

## Problema Identificado

O modal está cortando o preview do iframe porque:

1. Os wrappers flex **não têm `min-h-0`** - essencial para permitir overflow/scroll em layouts flexbox
2. O container do body do modal não tem altura baseada em viewport consistente
3. O iframe usa `w-auto h-auto` mas não preenche o container pai corretamente

## Solução

### 1. Ajustar `CreativeMediaModal.tsx`

O container principal do body do modal precisa de:
- Altura fixa baseada em viewport: `h-[80vh]`
- `min-h-0` em todos os wrappers flex para permitir overflow
- A coluna do preview precisa de `overflow-auto` para scroll quando necessário

**Estrutura corrigida:**

```text
DialogContent (max-w-5xl, p-0, overflow-hidden)
├── DialogHeader (p-4, border-b) ~64px
└── Body Container (h-[calc(80vh-64px)], flex, min-h-0)
    ├── Preview Column (flex-1, min-h-0, overflow-auto)
    │   └── Preview Wrapper (h-full, min-h-0, flex items-center justify-center, overflow-auto)
    │       └── CreativeMediaContent
    └── Metrics Column (w-[340px], min-h-0, overflow-auto)
        └── ScrollArea
```

### 2. Ajustar `CreativeMediaContent.tsx`

Quando `fillContainer=true`:
- O wrapper do iframe deve usar `w-full h-full` para preencher o container
- Manter `minWidth: 320, minHeight: 480` como mínimos
- O iframe deve usar `w-full h-full` ao invés de `w-auto h-auto`

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `src/components/creative/CreativeMediaModal.tsx` | Adicionar `min-h-0` nos wrappers flex, ajustar altura do body para `h-[calc(80vh-64px)]`, adicionar `overflow-auto` na coluna do preview |
| `src/components/creative/CreativeMediaContent.tsx` | Corrigir classes do iframe para `w-full h-full` quando `fillContainer=true` |

## Detalhes Técnicos

### Por que `min-h-0` é essencial?

Em layouts flexbox, os filhos têm `min-height: auto` por padrão, o que impede que encolham além do tamanho do conteúdo. Isso causa o "corte" do conteúdo. Adicionando `min-h-0`, permitimos que o flex item encolha e o overflow/scroll funcione.

### Mudanças específicas em CreativeMediaModal.tsx

```tsx
// Body do modal - linha 84
<div className="flex flex-col md:flex-row h-[calc(80vh-64px)] min-h-0">
  
  {/* Coluna do Preview - linha 86 */}
  <div className="md:w-3/5 min-h-0 flex-1 overflow-hidden">
    <div className="h-full min-h-0 overflow-auto flex items-center justify-center bg-black p-4">
      <CreativeMediaContent ... />
    </div>
  </div>

  {/* Coluna das Métricas - linha 97 */}
  <div className="md:w-2/5 min-h-0 overflow-auto border-t md:border-t-0 md:border-l border-border">
    ...
  </div>
</div>
```

### Mudanças específicas em CreativeMediaContent.tsx

```tsx
// Linha 114 - wrapper do iframe quando fillContainer=true
<div className="w-full h-full min-h-0 flex items-center justify-center overflow-auto">
  <iframe
    className="rounded-sm w-full h-full"
    style={{ minWidth: 320, minHeight: 480 }}
    ...
  />
</div>
```

## Resultado Esperado

1. Preview do anúncio exibido por completo no container
2. Scroll habilitado na coluna do preview quando o conteúdo exceder a altura
3. Coluna de métricas com scroll independente
4. Layout responsivo mantido (empilhado em mobile)
5. Sem cortes ou áreas pretas excessivas

