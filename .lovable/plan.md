# Org Dashboard V2 — Plano de Implementacao

Dado o volume de melhorias solicitadas, o plano esta dividido em **3 fases** para que cada entrega ja funcione de forma independente. A Fase 1 cobre as melhorias de maior impacto com menor esforco.

---

## Fase 1 — KPI Cards com Variacao + Saude da Org + Ranking Melhorado

### 1.1 Refatorar `useOrgAccountsRanking` para incluir dados do periodo anterior

O hook atual ja busca 30 dias de `kpi_daily`. Sera expandido para buscar tambem o periodo anterior (dia 30-59 atras), permitindo calcular deltas (variacao %).

Novos campos retornados por conta:

- `prevRevenue`, `prevSpend`, `prevOrders` (periodo anterior)
- `revenueChange` (delta %)
- `riskStatus`: badge semaforo baseado em regras (queda receita > 20%, ROAS < 1, sem sync > 24h)

Novos campos retornados no consolidado:

- `totalSpend`, `totalOrders`, `avgTicket` (periodo atual)
- `prevTotalRevenue`, `prevTotalSpend`, `prevTotalOrders`, `prevAvgTicket`, `prevAvgRoas` (periodo anterior)

Tambem sera adicionada a busca por `account_integrations.last_error` e `status` para o diagnostico de integracao.

### 1.2 KPI Cards com variacao (VS periodo anterior)

Os 4 cards atuais serao expandidos para **6 cards** com delta %:

1. Receita (30d) + delta vs 30d anteriores
2. Investimento (30d) + delta
3. Pedidos (30d) + delta
4. Ticket Medio + delta
5. ROAS Medio + delta
6. Contas Ativas (sem delta, manter como esta)

Cada card usara o componente `VariationBadge` que ja existe no projeto para mostrar seta + percentual.

### 1.3 Card "Saude da Org" (semaforo de contas em risco)

Um novo card abaixo dos KPIs com 4 indicadores:

- **Queda de receita > 20%** — conta vermelha se caiu muito vs periodo anterior
- **ROAS abaixo de 1.0** — conta com retorno negativo
- **Sem sync > 24h** — integracao desatualizada
- **Sem pedidos no periodo** — conta ativa mas sem atividade

Cada indicador mostra contagem + lista expansivel (clicavel para navegar direto a conta).

### 1.4 Card "Qualidade dos Dados"

Card com checklist visual:

- Contas sem pedidos sincronizados (0 orders nos 30d)
- Contas com Ads desconectado (sem `account_integrations` com provider meta/google)
- Contas sem integracao nenhuma
- Ultimo sync por provedor (resumo)

### 1.5 Ranking melhorado

Adicionar colunas a tabela existente:

- **Delta Receita %** — variacao vs periodo anterior com `VariationBadge`
- **Status de Risco** — badge colorido (verde/amarelo/vermelho)
- **Status de integracao** — melhorar para mostrar icone de erro quando `last_error` nao for null

### 1.6 Atalhos Admin

Bloco compacto abaixo do header com:

- Convites pendentes (contagem) + link para `/org/invites`
- Membros ativos (contagem) + link para `/org/users`

---

## Fase 2 — Analitica Avancada + Projecao

### 2.1 Concentracao Pareto

Card com barra horizontal mostrando:

- % da receita no Top 1 conta
- % da receita no Top 3 contas
- % da receita no Top 5 contas

Usa os dados ja calculados no ranking (ordenado por receita).

### 2.2 Distribuicao de Performance

Tabela compacta com percentis P25 / P50 / P75 de:

- Receita
- ROAS
- Ticket Medio

Calculado client-side a partir do ranking ja carregado.

### 2.3 Projecao MTD

Usando o `calculateProjection` de `src/lib/projections.ts` que ja existe, gerar projecao consolidada da org:

- Receita MTD atual
- Projecao fim do mes (base / otimista / pessimista)
- Gap para meta (se existir `plan_month_targets` para alguma conta)

Requer buscar dados MTD (dia 1 do mes ate hoje) separadamente no hook.

---

## Fase 3 — Insights Cognitivos + Filtros Globais

### 3.1 Card IA Cognitiva da Organizacao

Card com botao "Gerar Analise" que chama uma edge function dedicada (`generate-org-insights`) com payload consolidado:

- Top 3 oportunidades + Top 3 riscos
- 1 recomendacao por conta critica
- Botao "Abrir Feed de Insights" (link para `/insights` da conta em questao)

Requer nova edge function + secret `LOVABLE_API_KEY` (ja existe).

### 3.2 Filtros Globais no Topo

Seletor de periodo fixo no topo da pagina:

- Hoje / Ontem / 7d / 30d / MTD / Mês passado / Personalizado
- Toggle "vs periodo anterior" (ja sera implementado na Fase 1 com 30d fixo)

Isso exige parametrizar o hook `useOrgAccountsRanking` para aceitar periodo dinamico.

---

## Detalhes Tecnicos

### Arquivos a criar

- `src/components/org/OrgHealthCard.tsx` — semaforo de contas em risco
- `src/components/org/OrgDataQualityCard.tsx` — qualidade dos dados
- `src/components/org/OrgParetoCard.tsx` — concentracao Pareto (Fase 2)
- `src/components/org/OrgDistributionCard.tsx` — percentis (Fase 2)
- `src/components/org/OrgProjectionCard.tsx` — projecao MTD (Fase 2)
- `supabase/functions/generate-org-insights/index.ts` — edge function IA (Fase 3)

### Arquivos a editar

- `src/hooks/useOrgAccountsRanking.ts` — expandir queries e interface de retorno
- `src/hooks/useOrgStats.ts` — adicionar totais de pedidos, ticket, spend e deltas
- `src/pages/org/OrgDashboardPage.tsx` — montar nova UI com todos os componentes

### Dependencias

- Nenhuma nova dependencia necessaria
- Reutiliza `recharts`, `VariationBadge`, `calculateProjection`, `formatCurrency`/`formatNumber`

---

## Recomendacao

Implementar a **Fase 1 completa** agora (KPI cards com delta, saude da org, qualidade dos dados, ranking melhorado e atalhos admin). Isso ja resolve os problemas mais criticos: "onde eu foco hoje?" e "meus dados estao saudaveis?". As Fases 2 e 3 podem ser implementadas em sequencia.