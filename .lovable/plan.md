
## Ajustes na aba Meta Ads

### Problema 1: Nenhum dado aparecendo
O filtro de periodo padrao e "Mes Atual" (fevereiro 2026), mas os dados mais recentes no banco sao de **29/jan/2026**. Por isso todas as queries retornam vazio.

**Solucao:** Alterar o periodo padrao em `AdsDateFilters.tsx` de `"current_month"` para `"last30days"` (ultimos 30 dias). Isso garante que o usuario veja dados imediatamente ao abrir a pagina, mesmo que a sincronizacao esteja atrasada.

---

### Problema 2: Graficos -- mostrar apenas 3, cada um em 1 linha
Atualmente o componente `AdsTimeSeriesCharts` exibe 5 graficos em grid (3 colunas). O pedido e mostrar apenas **3 graficos**, cada um ocupando **1 linha inteira**:

1. **CPM por dia**
2. **CTR Link por dia**
3. **Investimento por dia**

**Solucao:** Editar `AdsTimeSeriesCharts.tsx`:
- Alterar o array `CHARTS` para conter apenas CPM, CTR Link e Investimento (Spend)
- Trocar o layout de `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3` para `grid grid-cols-1` (cada grafico ocupa a largura total)
- Aumentar a altura dos graficos de `h-48` para `h-64` para melhor leitura

---

### Problema 3: Top Criativos vazio
Mesmo problema do item 1 -- sem dados no periodo de fevereiro. Sera resolvido com a mudanca do periodo padrao para "last30days".

---

### Problema 4: Semana a Semana -- logica de semanas
Atualmente o accordion mostra W1 (1-7), W2 (8-14), W3 (15-21), W4 (22-fim) do mes selecionado, que e uma logica de "semanas fixas do mes".

O pedido e diferente: mostrar as **ultimas 4 semanas** (seg-dom), com a **semana atual no topo** e as anteriores abaixo.

**Solucao:**

1. Editar `useMetaAdsAnalysis.ts` -- mudar a logica de calculo de `weeks`:
   - Calcular a semana atual (segunda a hoje)
   - Calcular as 3 semanas anteriores completas (seg-dom)
   - Rotular como "Semana Atual", "Semana passada", "2 semanas atras", "3 semanas atras"
   - Filtrar os rows do periodo para cada intervalo de semana

2. Editar `AdsWeeklyAccordion.tsx`:
   - Ajustar os labels para usar os novos nomes das semanas
   - Mostrar datas reais (ex: "10/02 - 16/02") em vez de "Dias 1-7"
   - Manter o defaultValue como a primeira semana (atual)

---

### Detalhes Tecnicos

**Arquivos a editar:**

| Arquivo | Mudanca |
|---------|---------|
| `src/components/ads/AdsDateFilters.tsx` | Mudar default de `"current_month"` para `"last30days"` |
| `src/components/ads/AdsTimeSeriesCharts.tsx` | Reduzir para 3 graficos (CPM, CTR Link, Invest), layout 1 coluna |
| `src/hooks/useMetaAdsAnalysis.ts` | Refazer logica de semanas: ultimas 4 semanas reais (seg-dom) |
| `src/components/ads/AdsWeeklyAccordion.tsx` | Atualizar labels e exibir datas reais das semanas |

**Logica das semanas (detalhe):**

```text
Semana Atual:    segunda desta semana -> hoje
Semana passada:  segunda anterior -> domingo anterior
2 semanas atras: segunda -14d -> domingo -7d
3 semanas atras: segunda -21d -> domingo -14d
```

Os dados serao filtrados pelo campo `date` de cada row, verificando se a data cai dentro de cada intervalo de semana.
