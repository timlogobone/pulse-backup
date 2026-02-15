

## Faixas de valor configuráveis nos cards "Pedidos acima de..." e "Mix de Ticket por Mes"

### Problema
As faixas de valor estao hardcoded (0-100, 100-250, 250-500, 500-1k, 1k+). Para contas com ticket baixo, R$500 ja e muito. Para contas premium, essas faixas sao irrelevantes. O usuario precisa definir seus proprios limites.

### Solucao
Adicionar um editor de faixas customizaveis que permite ao usuario definir os breakpoints (ex: 0, 50, 150, 300, 500). Os dois componentes compartilharao as mesmas faixas.

### Como vai funcionar

1. **Editor de faixas no card "Pedidos acima de..."**: Um campo onde o usuario digita os valores separadores (breakpoints). Exemplo: digitar "50, 150, 300, 500" gera as faixas: 0-50, 50-150, 150-300, 300-500, 500+.

2. **Preset rapido**: Botoes de preset para cenarios comuns:
   - "Baixo ticket" (0, 50, 100, 200, 500)
   - "Medio ticket" (0, 100, 250, 500, 1000)
   - "Alto ticket" (0, 250, 500, 1000, 3000)

3. **Compartilhamento de faixas**: O TicketMixChart usara as mesmas faixas definidas, recebendo-as via props ou estado compartilhado.

### Implementacao tecnica

**Arquivos editados:**

- `src/components/overview/OrdersAboveValueTable.tsx`
  - Adicionar estado `breakpoints: number[]` com default `[0, 100, 250, 500, 1000]`
  - Adicionar input de breakpoints (campo de texto com valores separados por virgula)
  - Adicionar botoes de preset
  - Passar breakpoints para o hook e para o TicketMixChart

- `src/hooks/useOrdersByValueRange.ts`
  - Alterar assinatura para receber `breakpoints: number[]` em vez de apenas `minValue`
  - Gerar faixas dinamicamente a partir dos breakpoints

- `src/components/overview/TicketMixChart.tsx`
  - Receber `breakpoints` como prop (com default para manter retrocompatibilidade)
  - Gerar `RANGES` dinamicamente a partir dos breakpoints recebidos
  - Atualizar keys, labels e cores

- `src/components/overview/MonthlyTrendsSection.tsx`
  - Criar estado de breakpoints no nivel da secao para compartilhar entre OrdersAboveValueTable e TicketMixChart

**Logica de geracao de faixas a partir de breakpoints:**
```text
breakpoints = [0, 100, 250, 500, 1000]
resultado:
  { min: 0, max: 100, label: "0-100" }
  { min: 100, max: 250, label: "100-250" }
  { min: 250, max: 500, label: "250-500" }
  { min: 500, max: 1000, label: "500-1k" }
  { min: 1000, max: Infinity, label: "1k+" }
```

**UI do editor de breakpoints:**
- Campo de texto: "Defina as faixas (ex: 0, 50, 150, 300, 500)"
- Validacao: minimo 2 valores, ordenados crescente, sem duplicatas
- 3 botoes de preset ao lado para aplicacao rapida

