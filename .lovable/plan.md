

## Melhoria na Selecao de Comparativo - Visao Geral

### Problema Atual

O seletor de comparativo tem opcoes que geram comparacoes injustas dependendo do periodo selecionado. Exemplo: selecionar "Ontem" e comparar com "MTD" puxa o mes inteiro, gerando quedas obvias em tudo. Faltam opcoes uteis como "nao comparar" e "mesmo periodo do mes anterior".

### Mudancas Propostas

**1. Novas opcoes de comparativo**

Substituir as opcoes atuais por:

| Opcao | Comportamento | Exemplo (selecao: 07/02 a 14/02 = 8 dias) |
|-------|---------------|---------------------------------------------|
| Nao comparar | Sem comparativo, remove badges de variacao | — |
| Periodo equivalente | Periodo imediatamente anterior com mesma duracao | 30/01 a 06/02 (8 dias antes) |
| Mesmo periodo mes anterior | Mesmas datas no mes anterior | 07/01 a 14/01 |
| Mesmo periodo ano anterior | Mesmas datas no ano anterior | 07/02/2025 a 14/02/2025 |
| Media diaria MTD | Media diaria do MTD, multiplicada pelos dias selecionados | Se MTD (01/02-19/02) tem R$190k em 19 dias, compara com (190k/19)*8 = R$80k |
| Media diaria YTD | Mesma logica do MTD mas para o ano | Se YTD (01/01-19/02) tem R$1.2M em 50 dias, compara com (1.2M/50)*8 = R$192k |

**2. Tratamento do "Nao comparar"**

Quando selecionado, o sistema passa `null` como periodo de comparacao. Os hooks e componentes que recebem `compStartDate`/`compEndDate` serao ajustados para aceitar `null`, e nesse caso:
- Os hooks nao fazem a query de comparacao
- Os componentes nao exibem badges de variacao (setas verde/vermelha)
- Os graficos de comparacao ficam ocultos

**3. MTD e YTD com media diaria proporcional**

Em vez de comparar o total bruto do MTD/YTD (que e sempre maior quando o periodo selecionado e curto), o sistema calcula a media diaria do MTD/YTD e projeta para o mesmo numero de dias selecionado. Isso torna a comparacao justa e significativa.

---

### Detalhes Tecnicos

**Arquivo: `src/pages/app/OverviewPage.tsx`**

- Atualizar `COMPARISON_OPTIONS` com as 6 novas opcoes
- Atualizar o tipo `ComparisonType` para incluir `"none" | "equivalent_period" | "same_period_last_month" | "same_period_last_year" | "avg_mtd" | "avg_ytd"`
- Refatorar `getComparisonPeriod` para retornar `null` quando `type === "none"`, e calcular corretamente cada modo
- Para `avg_mtd` e `avg_ytd`: o periodo de comparacao retornado sera o MTD/YTD completo, mas com um flag `normalize: true` e `selectedDays: N` que os hooks usarao para dividir os totais pelo numero de dias do MTD/YTD e multiplicar pelos dias selecionados
- Ajustar `comparisonPeriod` para aceitar tipo `| null`
- Quando `null`, passar `null` para os hooks em vez de datas

**Arquivo: `src/hooks/useOverviewMetrics.ts`**

- Alterar assinatura para aceitar `compStartDate: Date | null, compEndDate: Date | null`
- Quando `null`, pular a query de comparacao e retornar metricas sem variacao
- Quando `normalize` esta ativo (MTD/YTD proporcional), dividir cada metrica de comparacao pelo numero de dias do periodo de comparacao e multiplicar pelo numero de dias do periodo selecionado

**Arquivo: `src/hooks/useOverviewCharts.ts`**

- Mesma logica: aceitar `null` e pular query de comparacao quando nao ha comparativo

**Arquivos de componentes (OverviewMetricsGrid, OverviewMetricCard, etc.)**

- Tratar `comparisonLabel` como `string | null`
- Quando `null`, nao renderizar badges de variacao
- O componente `OverviewComparisonCharts` fica oculto quando nao ha comparativo

**Arquivo: `src/components/traffic/TrafficTab.tsx` e `src/components/sales/SalesTab.tsx`**

- Ajustar props para aceitar `compStartDate: Date | null` e propagar a logica de "sem comparativo"

### Resultado

O usuario tera comparacoes que fazem sentido independente do periodo selecionado, com a opcao de desligar o comparativo completamente. O MTD e YTD passam a ser proporcionais ao periodo selecionado, eliminando a confusao de comparar 1 dia com 19 dias de dados.
