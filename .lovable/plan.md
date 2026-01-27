
## Plano: Correção de Layout + Botão Criar Regra + Drag-and-Drop

### Problemas Identificados

1. **UTMs Descobertas**: Tabela ocupando só um pedacinho - a altura não está preenchendo o container
2. **Botão "Criar Regra"**: Não faz nada quando clicado - precisa mudar para a aba de mapeamento
3. **Regras de Mapeamento**: Cards não rolam, aparece só 1 no canto - ScrollArea não está funcionando corretamente
4. **Falta reordenação**: Adicionar drag-and-drop para definir prioridade visualmente

---

### Correções Necessárias

#### 1. Corrigir Layout da Aba UTMs Descobertas

O problema está no container da tabela que não está ocupando toda a altura disponível.

**Arquivo**: `src/components/integrations/UtmDiscoveredTable.tsx`

```typescript
// Antes
<div className="flex-1 border rounded-lg overflow-hidden min-h-0">
  <div className="h-full overflow-auto">

// Depois - usar altura explícita com calc ou flex corretamente
return (
  <div className="flex flex-col h-full">
    ...
    <div className="flex-1 border rounded-lg overflow-auto">
      <Table>...</Table>
    </div>
  </div>
);
```

#### 2. Corrigir Botão "Criar Regra"

O botão precisa:
1. Adicionar a regra com source/medium preenchidos
2. Mudar para a aba "mapping"

**Arquivo**: `src/components/integrations/GA4ConfigDialog.tsx`

Adicionar estado para controlar a aba ativa e usar `Tabs` controlado:

```typescript
const [activeTab, setActiveTab] = useState("connection");

const handleAddMapping = (source = "", medium = "") => {
  // ... criar mapping
  setActiveTab("mapping"); // Mudar para aba de mapeamento
};

<Tabs value={activeTab} onValueChange={setActiveTab}>
```

#### 3. Corrigir Layout da Aba Regras de Mapeamento

A `ScrollArea` não está funcionando bem. Substituir por overflow nativo:

**Arquivo**: `src/components/integrations/GA4ConfigDialog.tsx`

```typescript
// Antes
<ScrollArea className="flex-1 -mx-2 px-2">
  {localMappings.map(...)}
</ScrollArea>

// Depois - usar div simples com overflow-auto
<div className="flex-1 overflow-auto -mx-2 px-2">
  {localMappings.length === 0 ? (...) : (
    <div className="space-y-4 pb-4">
      {localMappings.map(...)}
    </div>
  )}
</div>
```

#### 4. Adicionar Drag-and-Drop com dnd-kit

O projeto já tem `@dnd-kit/core` e `@dnd-kit/sortable` instalados.

**Arquivo**: `src/components/integrations/GA4ConfigDialog.tsx`

Implementar reordenação:

```typescript
import { DndContext, closestCenter, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";

// Handler para reordenação
const handleDragEnd = (event: DragEndEvent) => {
  const { active, over } = event;
  if (over && active.id !== over.id) {
    setLocalMappings((items) => {
      const oldIndex = items.findIndex((i) => i.id === active.id);
      const newIndex = items.findIndex((i) => i.id === over.id);
      return arrayMove(items, oldIndex, newIndex);
    });
  }
};

// Wrapper sortable
<DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
  <SortableContext items={localMappings.map(m => m.id!)} strategy={verticalListSortingStrategy}>
    {localMappings.map((mapping) => (
      <SortableChannelCard key={mapping.id} mapping={mapping} ... />
    ))}
  </SortableContext>
</DndContext>
```

**Arquivo**: `src/components/integrations/ChannelMappingCard.tsx`

Tornar o card "sortable":

```typescript
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export function ChannelMappingCard({ mapping, ... }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: mapping.id!,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Card ref={setNodeRef} style={style} ...>
      <CardHeader>
        <div className="flex items-center gap-2">
          <button {...attributes} {...listeners}>
            <GripVertical className="h-4 w-4 cursor-grab" />
          </button>
          ...
        </div>
      </CardHeader>
    </Card>
  );
}
```

---

### Arquivos a Modificar

| Arquivo | Mudança |
|---------|---------|
| `src/components/integrations/GA4ConfigDialog.tsx` | Tabs controlado, fix scroll, adicionar DndContext |
| `src/components/integrations/UtmDiscoveredTable.tsx` | Fix altura da tabela para ocupar todo espaço |
| `src/components/integrations/ChannelMappingCard.tsx` | Tornar sortable com useSortable hook |

---

### Resultado Esperado

| Antes | Depois |
|-------|--------|
| Tabela UTMs mostra só 1-2 linhas | Tabela preenche toda altura disponível |
| Botão "Criar Regra" não faz nada | Cria regra e muda para aba de mapeamento |
| Cards de mapeamento sem scroll | Cards rolam normalmente |
| Sem reordenação | Drag-and-drop para definir prioridade |
