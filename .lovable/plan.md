

## Filtro interativo nas legendas do grafico de Sessoes por Canal

### Problema
Clicar nas legendas do grafico nao filtra as series. O comportamento esperado e: clicar em "Meta Ads" mostra apenas Meta Ads; clicar em "Direto" adiciona Direto; e um botao "Todos" reativa todas as series.

### Solucao

Adicionar estado local `visibleChannels` (um `Set<string>`) ao componente `TrafficSessionsChart` que controla quais canais estao visiveis.

**Comportamento:**
- Inicialmente todos os 6 canais estao ativos
- Clicar numa legenda faz toggle daquele canal (liga/desliga)
- Legendas desativadas ficam com opacidade reduzida e texto riscado
- Um botao "Todos" no header do card reativa todos os canais de uma vez
- Series desativadas nao sao renderizadas no grafico (removidas do map, nao apenas escondidas)
- O grafico deixa de ser `stackId="1"` quando ha filtro ativo, para facilitar a comparacao visual entre canais individuais

### Detalhes tecnicos

**Arquivo editado:** `src/components/traffic/TrafficSessionsChart.tsx`

1. **Estado:** `useState<Set<string>>` inicializado com todas as keys do `chartConfig`
2. **Legenda customizada:** Substituir o `<Legend />` padrao do Recharts por um componente inline com chips clicaveis, cada um mostrando a cor e o label do canal
3. **Toggle logic:**
   - Click simples: toggle do canal individual
   - Se todos estiverem desligados, reativa o clicado sozinho
4. **Botao "Todos":** Um `<Button variant="ghost" size="sm">` no `CardHeader` ao lado do titulo, que faz `setVisibleChannels(new Set(allKeys))`
5. **Renderizacao condicional:** O `.map()` que gera os `<Area>` filtra apenas os canais presentes em `visibleChannels`
6. **Estilo das legendas inativas:** `opacity-40 line-through` para indicar claramente que o canal esta filtrado

Nenhuma outra mudanca em outros arquivos e necessaria.
