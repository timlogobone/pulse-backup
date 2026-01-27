
Objetivo (urgente)
- Fazer o modal “Configurar Google Analytics 4” parar de “cortar” conteúdo e parar de deixar um “vazio” gigante nas 3 abas.
- Garantir scroll funcional e previsível (tabela de UTMs e lista de regras).
- Garantir que “Criar Regra” funcione sempre (cria regra + muda para aba de mapeamento + leva o usuário até o novo card).
- Ajustar tamanho/densidade dos cards para não parecer “tudo espremido/cortado”.
- Finalizar drag-and-drop de regras com prioridade visual clara e persistência da ordem.

Diagnóstico (com base no código + console + screenshots)
1) O comportamento visual (conteúdo ocupando só um pedaço e sobra enorme vazia) é típico de container pai que não está “estendendo” (layout ainda como grid/auto-rows), então os filhos ficam com altura “auto” e sobra espaço não usado.
2) No GA4ConfigDialog e TabsContent existem classes com prefixo “!” (ex: `!flex`, `!mt-0`, `!p-0`). O projeto usa `cn()` (twMerge) nos componentes base (Dialog/Tabs). Se o `!` não for corretamente interpretado pelo merge, o `grid`/`mt-2`/`p-6` “original” pode continuar valendo e quebrar completamente a distribuição de altura (exatamente como nos prints).
3) Há warning de ref no console no ChannelMappingCard (provavelmente não é o motivo do “corte”, mas indica instabilidade e deve ser zerado).
4) Mesmo quando o scroll existe, o último conteúdo pode ficar “debaixo” do footer; falta padding inferior no container rolável.

Estratégia de correção (prioridade máxima: layout/scroll)
A) Consertar o “esqueleto” do modal (para parar o corte nas 3 abas)
1) GA4ConfigDialog.tsx — remover o uso de classes com “!” e deixar o override acontecer via twMerge (cn):
   - Trocar `!flex !flex-col !p-0 !gap-0` por `flex flex-col p-0 gap-0` (e manter `h-[85vh]`, `max-w-5xl`).
   - Trocar `!mt-0` por `mt-0` nos TabsContent.
   - Manter `min-h-0` em todos os níveis necessários (DialogContent → Tabs → área de conteúdo), e garantir que exista exatamente 1 “área rolável” por aba (sem “scroll dentro de scroll” desnecessário).
2) Confirmar que a distribuição vertical fica assim:
   - Header (shrink-0)
   - TabsList (shrink-0)
   - Conteúdo da aba (flex-1 min-h-0 overflow-auto)  ← é aqui que o scroll deve acontecer
   - Footer (shrink-0)
3) Ajuste de “último item escondido”: adicionar padding inferior no container rolável do tab “mapping” (ex: `pb-6` ou `pb-10`) para o último card não ficar encostado no footer.

B) UTMs Descobertas — tabela ocupar a altura toda (sem ficar “mini”)
1) UtmDiscoveredTable.tsx
   - Garantir que o wrapper principal seja `flex-1 min-h-0 flex flex-col` (já está), e que o wrapper da tabela seja `flex-1 min-h-0 overflow-auto`.
   - Se ainda houver “mini-área”, mover a responsabilidade do scroll para o TabsContent (aba) e deixar a tabela sem overflow próprio (ou seja: escolher 1 único nível para rolagem).
2) Melhorar a experiência: manter o header sticky (já existe) e garantir que o “💡” fique abaixo da tabela, sem empurrar a área útil.

C) Regras de Mapeamento — lista de cards não pode cortar (rolagem precisa funcionar)
1) GA4ConfigDialog.tsx (aba mapping)
   - Manter um container rolável único: `div` com `flex-1 min-h-0 overflow-auto pb-*`.
   - Evitar “overflow-hidden” em ancestrais do container rolável (exceto o root do modal), para não criar recortes invisíveis.
2) ChannelMappingCard.tsx
   - Reduzir densidade/altura do card:
     - Ajustar padding do CardHeader/CardContent (ex: `p-4` ao invés de `p-6`), e reduzir `min-h` das textareas (ex: 64px).
     - Tornar grids responsivos: `grid-cols-1 md:grid-cols-2` para não estourar em telas menores e não “quebrar” layout.
   - Garantir que o preview (Collapsible) tenha altura máxima e scroll próprio (já existe `max-h-[150px]`), mas sem “puxar” o card para tamanhos gigantes.

D) “Criar Regra” não faz nada — tornar a ação comprovadamente visível e confiável
1) GA4ConfigDialog.tsx
   - Ao clicar em “Regra” na tabela:
     - Criar mapping (já faz)
     - Mudar aba para “mapping” (já faz)
     - Garantir que o novo card fique visível:
       - Criar estado `pendingScrollToId` (id do new mapping).
       - No render da aba mapping, após mount (useEffect quando `activeTab === "mapping"`), fazer `document.getElementById(pendingScrollToId)?.scrollIntoView({ block: "start" })` e limpar o estado.
   - Adicionar feedback claro: toast “Regra criada — selecione o canal e salve”.
2) Importante: impedir que o `useEffect` que sincroniza `utmMappings → localMappings` sobrescreva regras novas ainda não salvas.
   - Ajustar a regra do effect para:
     - Rodar ao abrir o modal (ex: quando `open` virar true), ou
     - Rodar apenas se não houver “edições locais pendentes” (ex: se existir id começando com `new-`, não sobrescrever).

E) Drag-and-drop: prioridade visual + persistência da ordem (para não “voltar” depois)
1) Hoje: o drag altera só o `localMappings` (visual). Precisamos:
   - Após `handleDragEnd`, recalcular `priority` baseado na ordem atual (ex: topo recebe maior prioridade).
   - Persistir no backend para regras existentes (que não começam com `new-`):
     - Criar mutation específica (ex: `reorderUtmMappings`) que faz update em lote (ou loop controlado) dos `priority`.
     - Após sucesso: invalidar query `utm_mappings` e manter a ordem local.
2) UX:
   - Exibir número de prioridade no card (ex: “#1, #2…”) para ficar “totalmente óbvio”.
   - Mostrar toast “Ordem atualizada”.

F) Limpar warning de ref no console (estabilidade)
1) Revisar como o `setNodeRef` está sendo aplicado no ChannelMappingCard e garantir que ele está indo para um elemento DOM/forwardRef real.
2) Se necessário, criar um wrapper `<div ref={setNodeRef}>` fora do `<Card>` e aplicar `style={transform}` nesse wrapper, mantendo o Card sem ref direto.

Validação (checklist final)
1) Abrir modal GA4 em 1366x768:
   - Aba Conexão: tudo aparece; scroll funciona até o botão “Salvar Configurações”; sem espaço vazio absurdo.
   - Aba UTMs Descobertas: tabela ocupa a altura disponível; rola normalmente; sem corte.
   - Aba Regras de Mapeamento: lista rola; último card acessível; sem ficar “preso”.
2) Clicar “Regra” em uma linha:
   - Muda para “Regras de Mapeamento”
   - Novo card aparece no topo e recebe foco/scroll
3) Drag-and-drop:
   - Reordena visualmente
   - Persistindo: recarregar/reabrir modal mantém a ordem
4) Sem warnings relevantes no console.

Arquivos que serão alterados
- src/components/integrations/GA4ConfigDialog.tsx
  - Remover “!” classes e corrigir layout principal
  - Scroll único por aba
  - “Criar Regra” com scroll/foco e proteção contra sobrescrita do state local
  - Persistência da ordem após drag
- src/components/integrations/UtmDiscoveredTable.tsx
  - Ajustar para garantir preenchimento total e evitar “scroll mini”
- src/components/integrations/ChannelMappingCard.tsx
  - Ajuste de densidade/tamanhos/responsividade
  - Wrapper/ref do dnd-kit para zerar warning
  - Exibir indicador de prioridade

Notas de implementação (detalhes técnicos)
- Evitar o prefixo “!” (important) nesses pontos, porque o merge (twMerge) pode não resolver corretamente e manter classes antigas (grid/padding/margins), causando exatamente o “corte + vazio” que você está vendo.
- Preferir um único container rolável por aba para não criar “scroll dentro de scroll” com thumbs minúsculos.
