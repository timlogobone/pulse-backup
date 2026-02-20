

# Analise Critica: O que falta para o Cockpit de Ads ser "2 bilhoes"

## O que temos hoje

O dashboard atual e funcional mas opera como um **relatorio passivo**: mostra numeros e espera que o usuario interprete. Para a filosofia "99% sistema / 1% usuario", ainda estamos em ~60% sistema / 40% usuario.

---

## Os 10 gaps que separam "bom" de "o Zuckerberg quer comprar"

### 1. FUNIL VISUAL DE CONVERSAO (o usuario nao ve ONDE esta perdendo dinheiro)

Hoje temos 16 KPI cards soltos. O usuario precisa mentalmente conectar: Impressoes -> ThumbStop -> Clique -> Sessao -> Compra.

**Proposta:** Um funil horizontal interativo com barras proporcionais mostrando:

```text
Impressoes (100%) -> 3s Views (X%) -> Cliques Link (Y%) -> Sessoes (Z%) -> Compras (W%)
```

Cada etapa mostra o **drop-off %** e um semaforo (verde/amarelo/vermelho) baseado em benchmarks do segmento. O usuario bate o olho e sabe: "estou perdendo no hook" ou "estou perdendo no site".

### 2. ANOMALY DETECTION AUTOMATICO (ninguem precisa clicar "Gerar Analise")

Hoje a IA Cognitiva so roda quando o usuario clica no botao. Isso e 1% sistema / 99% usuario.

**Proposta:** Ao carregar a pagina, o sistema roda automaticamente uma deteccao de anomalias local (sem LLM) que gera alertas no topo:
- "CPM subiu 32% vs semana passada -- possivel saturacao"
- "Criativo X teve queda de 60% no ROAS em 3 dias"
- "Frequencia media acima de 3.5 -- renovar criativos"

Formato: banner de alertas com severidade (critico/atencao/info), clicavel para ir ao detalhe.

### 3. HEALTH SCORE GLOBAL (nota unica de saude da conta)

O usuario abre a pagina e nao sabe se "esta bom ou ruim" sem ler 16 numeros.

**Proposta:** Um score de 0-100 no topo, com cor (vermelho/amarelo/verde) calculado automaticamente ponderando:
- ROAS vs meta (30%)
- Tendencia de CPM 7d (20%)
- Frequencia media (15%)
- CTR Link vs benchmark (15%)
- % criativos em status "Pausar" (20%)

Mostra a nota, a tendencia (subindo/caindo) e a frase resumo: "Conta saudavel, mas CPM subindo -- atencao nos proximos 3 dias."

### 4. CRIATIVOS COM SPARKLINES E TENDENCIA (nao so numeros estaticos)

A tabela de criativos mostra numeros agregados do periodo. Nao mostra se o criativo esta **melhorando ou piorando**.

**Proposta:** Adicionar uma mini sparkline (7 ultimos dias) na coluna de ROAS de cada criativo. O usuario ve instantaneamente: "esse criativo esta em curva descendente" vs "esse esta acelerando". Isso muda completamente a decisao de escalar ou pausar.

### 5. BUDGET SIMULATOR / "E SE?" (decisao com 1 clique)

O usuario ve os dados mas nao consegue simular: "se eu aumentar o budget em 30%, o que acontece?"

**Proposta:** Slider interativo que simula cenarios:
- Input: % de aumento/reducao de budget
- Output estimado: projecao de CPA, ROAS e receita baseado nas curvas atuais
- Alerta se o cenario ultrapassa o ponto de saturacao (baseado na curva CPM x Spend)

### 6. COMPARATIVO LADO-A-LADO DE CRIATIVOS (radar chart)

O usuario nao consegue comparar 2-3 criativos facilmente na tabela.

**Proposta:** Checkbox nos criativos para selecionar 2-3 e abrir um radar chart comparativo com eixos: ROAS, CTR, ThumbStop, Hook Rate, CPA, Frequencia. Visual instantaneo de qual criativo e melhor em que.

### 7. CORRELACAO SPEND vs ROAS (curva de saturacao)

Ninguem mostra isso e e CRITICO para decisao de escala. O grafico de investimento e ROAS sao separados -- o usuario nao ve a relacao.

**Proposta:** Scatter plot com Spend no eixo X e ROAS no eixo Y, cada ponto e um dia. Mostra visualmente o "ponto de inflexao" onde mais investimento começa a dar retorno decrescente. Linha de tendencia automatica.

### 8. SEMANA A SEMANA COM HEATMAP DE METRICAS

O accordion semanal mostra numeros mas nao mostra visualmente a evolucao entre semanas.

**Proposta:** Adicionar acima do accordion uma tabela-heatmap compacta:

```text
              | Spend    | ROAS  | CPM    | CTR   | CPA    | Freq
Semana Atual  | R$ 3.2k  | 2.1   | R$ 28  | 1.2%  | R$ 85  | 2.1
Semana -1     | R$ 3.0k  | 2.4   | R$ 25  | 1.4%  | R$ 72  | 1.9
Semana -2     | R$ 2.8k  | 2.8   | R$ 22  | 1.5%  | R$ 65  | 1.7
Semana -3     | R$ 2.5k  | 3.1   | R$ 20  | 1.6%  | R$ 58  | 1.5
```

Cada celula com cor de fundo baseada na performance (verde = bom, vermelho = ruim). O usuario bate o olho e ve que "CPM esta ficando vermelho toda semana" = tendencia clara.

### 9. ACOES ONE-CLICK (criar tarefa direto do diagnostico)

Hoje o sistema fala "Pausar criativo X" mas o usuario precisa sair do dashboard, ir em tarefas, criar manualmente.

**Proposta:** Botao "Criar Tarefa" ao lado de cada acao recomendada (na tabela de criativos, no diagnostico semanal, na IA cognitiva). Um clique cria a tarefa automaticamente com titulo, descricao e due date pre-preenchidos.

### 10. INTEGRACAO CREATIVE RADAR <-> ADS (contexto unificado)

Existe um "Creative Radar" separado e um "Ads" separado. O usuario precisa navegar entre dois para entender criativos.

**Proposta:** Na tabela de Top Criativos, adicionar link "Ver no Radar" que abre o creative radar filtrado naquele criativo. E no topo da aba Meta Ads, mostrar um resumo: "X champions, Y em fadiga, Z para pausar" vindo da logica do Creative Radar.

---

## Priorizacao de Implementacao

| # | Feature | Impacto | Complexidade | Prioridade |
|---|---------|---------|-------------|------------|
| 1 | Health Score Global | Altissimo | Baixa | P0 |
| 2 | Alertas Automaticos (anomaly) | Altissimo | Media | P0 |
| 3 | Funil Visual de Conversao | Alto | Media | P0 |
| 8 | Heatmap Semanal | Alto | Baixa | P1 |
| 9 | Acoes One-Click (criar tarefa) | Alto | Baixa | P1 |
| 4 | Sparklines nos Criativos | Alto | Media | P1 |
| 7 | Scatter Spend vs ROAS | Alto | Media | P1 |
| 10 | Integracao Creative Radar | Medio | Baixa | P2 |
| 5 | Budget Simulator | Alto | Alta | P2 |
| 6 | Radar Chart Comparativo | Medio | Media | P2 |

---

## Detalhes Tecnicos

**Todos os calculos sao client-side** usando os dados ja carregados pelo `useMetaAdsAnalysis`. Nao requer novas tabelas ou edge functions (exceto para o one-click de tarefas que ja usa a tabela `tasks`).

**Arquivos novos a criar:**
- `src/components/ads/AdsHealthScore.tsx` -- Score 0-100 com gauge visual
- `src/components/ads/AdsAlertBanner.tsx` -- Alertas automaticos de anomalias
- `src/components/ads/AdsFunnelChart.tsx` -- Funil horizontal interativo
- `src/components/ads/AdsWeeklyHeatmap.tsx` -- Tabela heatmap 4 semanas
- `src/components/ads/AdsSpendRoasScatter.tsx` -- Scatter plot correlacao

**Arquivos a editar:**
- `src/components/ads/TopCreativesTable.tsx` -- Sparklines + botao criar tarefa
- `src/components/ads/AdsWeeklyAccordion.tsx` -- Integrar heatmap acima
- `src/pages/app/AdsPage.tsx` -- Reorganizar layout: Health Score -> Alertas -> Funil -> KPIs -> Graficos -> Heatmap Semanal -> Criativos -> Causas -> IA
- `src/hooks/useMetaAdsAnalysis.ts` -- Retornar dados adicionais para sparklines por criativo (daily breakdown por ad_id)

**Dependencias:** Recharts ja instalado (scatter, sparkline). Tabela `tasks` ja existe para one-click.

