
# Análise Completa do PulseOS: Diagnóstico de Navegação e Proposta de Reorganização

## 1. Análise do Estado Atual

### 1.1 Estrutura de Menus Atual (AccountLayout.tsx)

A sidebar está organizada em **7 grupos** + item fixo "Visão Geral":

| Grupo | Itens | Status |
|-------|-------|--------|
| **Visão Geral** (fixo) | 1 item | ✅ Funcional, com 4 abas internas |
| **Planejamento** | Planejamento Anual, Planejamento de Ações | ⚠️ Ações é placeholder |
| **Acompanhamento** | Diário, Mês, Ano, Forecast, Correlações, Projeções | ⚠️ Ano e Correlações são placeholder |
| **Tarefas** | Quadro de Tarefas | ✅ Funcional |
| **Insights** | Insights (Cortex) | ⚠️ Placeholder |
| **Social** | Social Consulting, Conteúdo Social, Creative Radar | ⚠️ Conteúdo Social é placeholder |
| **Pedidos** | Listagem, Frete, Clientes, Cohort, Retenção | ⚠️ Frete é placeholder |
| **Configurações** | Integrações, Importar, Membros, Configurações | ✅ Funcional |

### 1.2 Estrutura de Abas em Visão Geral (OverviewPage.tsx)

| Aba | Status |
|-----|--------|
| Análises Gerais | ✅ Funcional |
| Resumo 12 Meses | ✅ Funcional |
| Vendas | ✅ Funcional |
| Árvore do KPI | ❌ Desabilitado |
| Tráfego do Site | ✅ Funcional |
| Frete | ❌ Desabilitado |
| ADS | ❌ Desabilitado |
| Análise de Clientes | ❌ Desabilitado |
| Análise de Cupom | ❌ Desabilitado |

---

## 2. Problemas Identificados

### 2.1 Confusão na Organização dos Menus

**Problema Principal:** Os menus estão organizados por "funcionalidade" e não por "intenção de decisão".

| Agrupamento Atual | Problema |
|-------------------|----------|
| Pedidos → Clientes, Cohort, Retenção | Clientes não é sobre "pedidos", é sobre inteligência de base |
| Social → Creative Radar | Creative Radar é sobre Ads/Meta, não "Social" |
| Acompanhamento → 6 itens | Mistura temporal (Diário/Mês/Ano) com análises (Correlações/Projeções) |
| Planejamento → 2 itens | "Planejamento de Ações" gera expectativa de funcionalidade que não existe |

### 2.2 Duplicação Conceitual entre Abas e Menus

| Menu | Aba em Visão Geral | Conflito |
|------|-------------------|----------|
| Pedidos → Frete | Visão Geral → Frete | Onde vou para ver frete? |
| Pedidos → Clientes | Visão Geral → Análise de Clientes | Mesma coisa, locais diferentes |
| N/A | Visão Geral → ADS | Deveria ser menu ou aba? |

### 2.3 Excesso de Placeholders Visíveis

- 9 itens marcados como "Em breve" ou desabilitados
- Isso confunde o usuário sobre o que realmente funciona

### 2.4 Abas Demais em Visão Geral

- 9 abas é excessivo para navegação horizontal
- Em mobile, a experiência é prejudicada

---

## 3. Proposta de Reorganização

### 3.1 Nova Arquitetura de Menus (Baseada em Intenção)

Reorganizar seguindo o princípio do PRD: **"menus por intenção de decisão (Operar / Analisar / Planejar)"**

```
┌─────────────────────────────────────────────────────────────────┐
│  NOVA ESTRUTURA DE MENUS                                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  📊 Visão Geral (fixo, sem expandir)                            │
│     → Leva para /overview com abas simplificadas                │
│                                                                 │
│  📈 Operar (uso diário - aberto por padrão)                     │
│     ├─ Diário                                                   │
│     ├─ Mês (Pacing)                                             │
│     └─ Tarefas                                                  │
│                                                                 │
│  🔍 Analisar (deep-dives semanais)                              │
│     ├─ Clientes (Customer Intelligence)                         │
│     ├─ Produtos*                                                │
│     ├─ Tráfego / Canais*                                        │
│     ├─ Ads / Criativos (Creative Radar)                         │
│     └─ Cohort & Retenção                                        │
│                                                                 │
│  🎯 Planejar (mensal/trimestral)                                │
│     ├─ Planejamento Anual                                       │
│     ├─ Forecast                                                 │
│     └─ Projeções                                                │
│                                                                 │
│  💡 Insights (IA - quando tiver conteúdo)                       │
│     └─ Feed de Diagnósticos                                     │
│                                                                 │
│  📱 Social (separado por ser diferente contexto)                │
│     ├─ Social Consulting                                        │
│     └─ Conteúdo*                                                │
│                                                                 │
│  📦 Operações (backoffice)                                      │
│     ├─ Pedidos                                                  │
│     ├─ Frete*                                                   │
│     └─ Cupons*                                                  │
│                                                                 │
│  ⚙️ Configurações                                               │
│     ├─ Integrações                                              │
│     ├─ Importar Dados                                           │
│     ├─ Membros                                                  │
│     └─ Configurações                                            │
│                                                                 │
│  * = Em desenvolvimento                                         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 3.2 Simplificação das Abas em Visão Geral

Manter apenas **4 abas core** (como o PRD recomenda):

| Aba | Conteúdo |
|-----|----------|
| **Análises Gerais** | KPIs, gráficos, breakdown, clientes (resumo) |
| **Vendas** | Produtos, categorias, pagamentos, regiões |
| **Tráfego** | Canais, funil, conversão |
| **Resumo 12 Meses** | Tendências históricas |

**Remover das abas (mover para menus dedicados):**
- Frete → Menu "Operações → Frete"
- ADS → Menu "Analisar → Ads / Criativos"
- Análise de Clientes → Menu "Analisar → Clientes"
- Análise de Cupom → Menu "Operações → Cupons"
- Árvore do KPI → Ocultar até implementação


---

## 4. Comparativo: O Que Existe vs. O Que Falta

### 4.1 Páginas Funcionais

| Página | Status | Observações |
|--------|--------|-------------|
| Visão Geral | ✅ | Core funcional |
| Diário | ✅ | Core funcional |
| Mês (Pacing) | ✅ | Core funcional |
| Planejamento Anual | ✅ | Funcional com drivers |
| Forecast | ✅ | Modelo de distribuição semanal |
| Projeções | ✅ | Simulador interativo |
| Tarefas | ✅ | Quadro Kanban |
| Pedidos | ✅ | Listagem com filtros |
| Clientes | ✅ | Customer Intelligence básico |
| Cohort | ✅ | Heatmap e curvas |
| Retenção | ✅ | Predição de churn |
| Creative Radar | ✅ | Análise de criativos Meta |
| Social Consulting | ✅ | Métricas Instagram |
| Integrações | ✅ | GA4, Wbuy, Meta |
| Importar Dados | ✅ | CSV upload |
| Membros | ✅ | Gerenciamento de acesso |
| Configurações | ✅ | Preferências |

### 4.2 Páginas Placeholder (Não Funcionais)

| Página | Status | Dependência |
|--------|--------|-------------|
| Planejamento de Ações | ❌ | Design de semanas fixas |
| Ano | ❌ | Agregação anual |
| Correlações | ❌ | Lógica de correlação |
| Frete | ❌ | Dados de custo vs receita |
| Conteúdo Social | ❌ | Módulo de conteúdo |
| Insights (Cortex) | ❌ | Feed de IA |

### 4.3 Funcionalidades Ausentes (do PRD)

| Feature | Prioridade | Esforço |
|---------|-----------|---------|
| RFV completo com clusters comportamentais | Alta | Médio |
| Tempo entre compras (1→2, 2→3) | Alta | Baixo |
| Curva ABC (Pareto) para produtos | Média | Médio |
| Margem Ads por estado | Média | Alto |
| Cupons: volume, desconto médio, impacto | Média | Médio |
| Feed de Insights com histórico | Média | Alto |
| Busca no menu (Ctrl+K) | Baixa | Baixo |
| Breadcrumbs | Baixa | Baixo |
| Exportação para Google Sheets | Baixa | Médio |

---

## 5. Plano de Implementação em Fases

### Fase 0: UX e Navegação (Prioridade Máxima)

**Objetivo:** Reorganizar sem quebrar funcionalidades existentes.

**Mudanças no AccountLayout.tsx:**

1. Reorganizar grupos de navegação conforme nova estrutura
2. Ocultar itens placeholder (não mostrar no menu)
3. Remover badge "Em breve" dos menus
4. Manter grupo "Operar" expandido por padrão

**Mudanças no OverviewPage.tsx:**

1. Reduzir para 4 abas: Análises Gerais, Vendas, Tráfego, Resumo 12M
2. Remover abas desabilitadas do array

**Arquivos a modificar:**
- `src/components/layouts/AccountLayout.tsx` - Reorganizar navGroups
- `src/pages/app/OverviewPage.tsx` - Simplificar TABS array

### Fase 1: Clientes Completo

**Objetivo:** Tornar o módulo de Customer Intelligence prioritário.

**Melhorias:**
- Adicionar tempo entre compras
- Expandir clusters comportamentais
- Melhorar card de IA com ações específicas
- Integrar com feed de Insights

### Fase 2: Análises Operacionais

**Objetivo:** Completar módulos de análise.

**Implementar:**
- Curva ABC em Produtos
- Módulo de Frete (custo vs receita por UF)
- Módulo de Cupons (análise de desconto)

### Fase 3: Insights Hub

**Objetivo:** Criar o feed central de IA.

**Implementar:**
- Página /insights com feed histórico
- Ações para marcar como resolvido/ignorar
- Correlações guiadas

---

## 6. Mudanças Técnicas Detalhadas

### 6.1 Novo Array de Navegação

```typescript
const accountNavGroups: NavGroup[] = [
  {
    id: "operar",
    label: "Operar",
    icon: Activity,
    items: [
      { path: "daily", label: "Diário", icon: Calendar },
      { path: "month", label: "Mês", icon: BarChart3 },
      { path: "tasks", label: "Tarefas", icon: ListTodo },
    ],
  },
  {
    id: "analisar",
    label: "Analisar",
    icon: Search,
    items: [
      { path: "customers", label: "Clientes", icon: Users },
      { path: "creative-radar", label: "Ads / Criativos", icon: Radar },
      { path: "cohort", label: "Cohort", icon: Grid3X3 },
      { path: "retention", label: "Retenção", icon: RefreshCw },
    ],
  },
  {
    id: "planejar",
    label: "Planejar",
    icon: Target,
    items: [
      { path: "planning", label: "Planejamento Anual", icon: Target },
      { path: "forecast", label: "Forecast", icon: TrendingUp },
      { path: "projections", label: "Projeções", icon: LineChart },
    ],
  },
  {
    id: "social",
    label: "Social",
    icon: Instagram,
    items: [
      { path: "social-consulting", label: "Social Consulting", icon: Instagram },
    ],
  },
  {
    id: "operacoes",
    label: "Operações",
    icon: ShoppingBag,
    items: [
      { path: "orders", label: "Pedidos", icon: ShoppingBag },
    ],
  },
  {
    id: "configuracoes",
    label: "Configurações",
    icon: Settings,
    items: [
      { path: "integrations", label: "Integrações", icon: Plug },
      { path: "import-data", label: "Importar Dados", icon: Upload },
      { path: "members", label: "Membros", icon: Users },
      { path: "settings", label: "Configurações", icon: Settings },
    ],
  },
];
```

### 6.2 Abas Simplificadas em Visão Geral

```typescript
const TABS = [
  { value: "analises-gerais", label: "Análises Gerais", enabled: true },
  { value: "vendas", label: "Vendas", enabled: true },
  { value: "trafego", label: "Tráfego", enabled: true },
  { value: "resumo-12m", label: "Resumo 12 Meses", enabled: true },
];
```

### 6.3 Expandir Grupo "Operar" por Padrão

```typescript
const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
  // ...existing logic...
  // Default: expand "operar" group
  return saved || { operar: true };
});
```

---

## 7. Resumo Executivo

### Diagnóstico Principal
A navegação atual mistura conceitos (features vs. intenção) e exibe muitos placeholders, gerando confusão sobre o que funciona e onde encontrar cada análise.

### Solução Proposta
Reorganizar por **intenção de uso** (Operar → Analisar → Planejar) e **ocultar funcionalidades não implementadas** até estarem prontas.

### Impacto Esperado
- Usuário encontra rapidamente o que precisa para o dia a dia (Operar)
- Deep-dives organizados logicamente (Analisar)
- Planejamento separado para não poluir navegação diária
- Menos frustração com placeholders

### Próximos Passos
1. Aprovar reorganização proposta
2. Implementar Fase 0 (navegação e abas)
3. Validar com uso real
4. Iterar nas próximas fases

