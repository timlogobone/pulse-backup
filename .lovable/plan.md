

# Plano de Melhoria Completo do PulseOS
## Diagnóstico do Estado Atual vs. Implementação das Fases

---

## 1. Resumo do Progresso Atual

### 1.1 O Que Foi Implementado (Fases 0-3)

| Fase | Item | Status | Observações |
|------|------|--------|-------------|
| **0 - Navegação** | Reorganização por intenção | ✅ Completo | Operar/Analisar/Planejar |
| **0 - Navegação** | Abas simplificadas (4 core) | ✅ Completo | Análises/Vendas/Tráfego/12M |
| **0 - Navegação** | Grupo "Operar" expandido | ✅ Completo | Default no estado |
| **1 - Clientes** | Tempo entre compras | ✅ Completo | `PurchaseIntervalChart.tsx` |
| **1 - Clientes** | Clusters comportamentais | ✅ Existente | `CustomerClusterSection.tsx` |
| **1 - Clientes** | Agente Cognitivo IA | ✅ Existente | `CustomerCognitiveAgent.tsx` |
| **2 - Operações** | Curva ABC Produtos | ✅ Completo | `ProductABCChart.tsx` + página dedicada |
| **2 - Operações** | Módulo de Frete | ✅ Completo | `ShippingPage.tsx` com análise por UF |
| **2 - Operações** | Módulo de Cupons | ✅ Completo | `CouponsPage.tsx` com impacto no ticket |
| **3 - Insights** | Feed de IA | ✅ Completo | `InsightsPage.tsx` com filtros e ações |

### 1.2 O Que Está Pendente (Identificado no PRD)

| Funcionalidade | Prioridade | Status Atual |
|----------------|-----------|--------------|
| Página de Tarefas funcional (Kanban) | Alta | ✅ Completo |
| Busca global (Ctrl+K) | Média | ✅ Completo |
| Breadcrumbs | Baixa | ✅ Completo |
| Badge de insights não lidos | Baixa | ✅ Completo |
| Página de Correlações | Média | ✅ Completo |
| Exportação para Google Sheets | Baixa | ❌ Não existe |
| Margem Ads por estado | Média | ❌ Não existe |
| Página "Ano" agregada | Baixa | ❌ Placeholder |
| Conteúdo Social | Baixa | ❌ Placeholder |
| Planejamento de Ações | Média | ❌ Placeholder |

---

## 2. Gaps Identificados e Melhorias Necessárias

### 2.1 Funcionalidades Prioritárias (Alta Prioridade)

#### 2.1.1 Página de Tarefas - Transformar em Kanban Funcional

**Problema:** A página `/tasks` é apenas um placeholder sem funcionalidade real.

**Solução:**
- Implementar quadro Kanban com 4 colunas: Backlog, Em Progresso, Review, Concluído
- Campos: título, descrição, prazo, ICE score (Impact, Confidence, Ease)
- Drag-and-drop entre colunas
- Persistir no banco de dados (tabela `tasks`)

**Arquivos a criar/modificar:**
- Criar tabela `tasks` no banco
- `src/pages/app/TasksPage.tsx` - Reescrever completamente
- `src/components/tasks/TaskBoard.tsx` - Novo componente Kanban
- `src/components/tasks/TaskCard.tsx` - Card individual
- `src/hooks/useTasks.ts` - Hook para CRUD

---

#### 2.1.2 RFV Expandido com Clusters Comportamentais

**Problema:** Os clusters existentes são básicos. Falta detalhe de comportamento.

**Solução:**
- Adicionar campos calculados:
  - `avg_days_between_orders` - média de dias entre compras
  - `ltv_predicted` - LTV projetado baseado em frequência
  - `churn_probability` - probabilidade de churn
- Expandir visualização do mapa de risco com tooltips detalhados
- Adicionar exportação de segmentos para campanhas

**Arquivos a modificar:**
- `src/hooks/useCustomerIntelligence.ts` - Adicionar cálculos
- `src/components/customers/CustomerRiskMap.tsx` - Expandir visualização
- `src/components/customers/CustomerTable.tsx` - Adicionar coluna de exportação

---

### 2.2 Funcionalidades Médias (Média Prioridade)

#### 2.2.1 Busca Global (Ctrl+K / Command Palette)

**Problema:** Usuários não conseguem navegar rapidamente entre páginas.

**Solução:**
- Implementar command palette usando `cmdk` (já instalado)
- Indexar todas as rotas do menu
- Adicionar atalhos de teclado

**Arquivos a criar:**
- `src/components/shared/CommandPalette.tsx` - Componente de busca
- `src/components/layouts/AccountLayout.tsx` - Adicionar listener de teclado

---

#### 2.2.2 Página de Correlações

**Problema:** Placeholder sem funcionalidade.

**Solução:**
- Implementar análise de correlação entre métricas:
  - Investimento vs. Receita
  - Sessões vs. Conversão
  - Frete vs. Taxa de Abandono
- Visualização com scatter plot e linha de tendência
- Calcular coeficiente de correlação (Pearson)

**Arquivos a criar:**
- `src/pages/app/CorrelationsPage.tsx` - Reescrever
- `src/hooks/useCorrelationAnalysis.ts` - Lógica de cálculo
- `src/components/correlations/CorrelationChart.tsx` - Visualização

---

#### 2.2.3 Planejamento de Ações (Semanas Fixas)

**Problema:** Placeholder sem funcionalidade.

**Solução:**
- Implementar visão de 4 semanas fixas do mês (W1: 1-7, W2: 8-15, W3: 16-23, W4: 24-fim)
- Permitir criar "ações" por semana com objetivos e responsáveis
- Integrar com insights de IA para sugestões

**Arquivos a criar:**
- `src/pages/app/ActionPlanningPage.tsx` - Reescrever
- `src/hooks/useActionPlanning.ts` - Lógica
- `src/components/planning/WeeklyActionsCard.tsx` - Cards por semana

---

#### 2.2.4 Margem de Ads por Estado

**Problema:** Não existe análise de ROAS/margem por UF.

**Solução:**
- Adicionar aba ou seção em Creative Radar
- Cruzar dados de `kpi_daily` (investimento por canal) com `ecommerce_orders` (estado)
- Calcular margem = (Receita do estado - Custo estimado) / Receita

**Arquivos a modificar:**
- `src/pages/app/CreativeRadarPage.tsx` - Adicionar seção
- `src/hooks/useCreativeRadar.ts` - Adicionar cálculo por UF

---

### 2.3 Funcionalidades de Baixa Prioridade

#### 2.3.1 Breadcrumbs

**Solução:** Adicionar componente de breadcrumb no `PageHeader`

**Arquivos a modificar:**
- `src/components/shared/PageHeader.tsx` - Adicionar prop `breadcrumbs`
- `src/components/shared/Breadcrumb.tsx` - Novo componente

---

#### 2.3.2 Exportação para Google Sheets

**Solução:** Implementar edge function para exportar dados

**Arquivos a criar:**
- `supabase/functions/export-to-sheets/index.ts`
- Componente de botão "Exportar" em tabelas principais

---

#### 2.3.3 Página "Ano" (Agregação Anual)

**Solução:** Implementar visão de métricas agregadas por ano

**Arquivos a modificar:**
- `src/pages/app/YearPage.tsx` - Reescrever
- `src/hooks/useYearlyMetrics.ts` - Novo hook

---

## 3. Melhorias de UX Identificadas

### 3.1 Navegação

| Melhoria | Esforço | Impacto |
|----------|---------|---------|
| Adicionar tooltip nos ícones quando sidebar colapsada | Baixo | Médio |
| Highlight visual do grupo ativo | Baixo | Alto |
| Contador de insights não lidos na sidebar | Baixo | Alto |

### 3.2 Visualizações

| Melhoria | Esforço | Impacto |
|----------|---------|---------|
| Adicionar modo de comparação lado a lado em gráficos | Médio | Alto |
| Implementar "mini-sparks" nos KPI cards | Baixo | Médio |
| Adicionar animações suaves nas transições de tabs | Baixo | Médio |

### 3.3 Responsividade

| Melhoria | Esforço | Impacto |
|----------|---------|---------|
| Otimizar tabelas para mobile (cards em vez de tabelas) | Médio | Alto |
| Melhorar experiência de swipe em abas mobile | Baixo | Médio |

---

## 4. Plano de Implementação Priorizado

### Fase 4: Tarefas e Produtividade (Próxima)

**Objetivo:** Tornar o módulo de Tarefas funcional para gestão diária.

| Ordem | Item | Esforço | Arquivos |
|-------|------|---------|----------|
| 4.1 | Criar tabela `tasks` com RLS | Baixo | Migration SQL |
| 4.2 | Hook `useTasks` para CRUD | Baixo | `src/hooks/useTasks.ts` |
| 4.3 | Componente `TaskBoard` Kanban | Médio | `src/components/tasks/TaskBoard.tsx` |
| 4.4 | Componente `TaskCard` | Baixo | `src/components/tasks/TaskCard.tsx` |
| 4.5 | Integrar drag-and-drop | Médio | Usar `@dnd-kit` (já instalado) |
| 4.6 | Página completa | Baixo | `src/pages/app/TasksPage.tsx` |

---

### Fase 5: Navegação Avançada

**Objetivo:** Melhorar a descoberta e navegação.

| Ordem | Item | Esforço | Arquivos |
|-------|------|---------|----------|
| 5.1 | Command Palette (Ctrl+K) | Médio | `src/components/shared/CommandPalette.tsx` |
| 5.2 | Breadcrumbs | Baixo | `src/components/shared/Breadcrumb.tsx` |
| 5.3 | Badge de insights não lidos | Baixo | `AccountLayout.tsx` |

---

### Fase 6: Análises Avançadas

**Objetivo:** Completar módulos de análise.

| Ordem | Item | Esforço | Arquivos |
|-------|------|---------|----------|
| 6.1 | Página de Correlações funcional | Alto | `CorrelationsPage.tsx` + hook |
| 6.2 | Margem Ads por UF | Médio | `CreativeRadarPage.tsx` |
| 6.3 | Página "Ano" | Médio | `YearPage.tsx` + hook |

---

### Fase 7: Planejamento Tático

**Objetivo:** Implementar planejamento de ações semanais.

| Ordem | Item | Esforço | Arquivos |
|-------|------|---------|----------|
| 7.1 | Criar tabela `action_plans` | Baixo | Migration SQL |
| 7.2 | Componentes de semanas fixas | Médio | `WeeklyActionsCard.tsx` |
| 7.3 | Integrar sugestões de IA | Alto | Edge function |

---

## 5. Resumo de Arquivos a Criar/Modificar

### Novos Arquivos (15)

```text
src/components/tasks/TaskBoard.tsx
src/components/tasks/TaskCard.tsx
src/components/tasks/TaskDialog.tsx
src/hooks/useTasks.ts (reescrever)
src/components/shared/CommandPalette.tsx
src/components/shared/Breadcrumb.tsx
src/hooks/useCorrelationAnalysis.ts
src/components/correlations/CorrelationChart.tsx
src/hooks/useYearlyMetrics.ts
src/hooks/useActionPlanning.ts
src/components/planning/WeeklyActionsCard.tsx
supabase/functions/export-to-sheets/index.ts
```

### Arquivos a Reescrever (4)

```text
src/pages/app/TasksPage.tsx (placeholder → funcional)
src/pages/app/CorrelationsPage.tsx (placeholder → funcional)
src/pages/app/YearPage.tsx (placeholder → funcional)
src/pages/app/ActionPlanningPage.tsx (placeholder → funcional)
```

### Arquivos a Modificar (8)

```text
src/components/layouts/AccountLayout.tsx (Command Palette + badge insights)
src/components/shared/PageHeader.tsx (breadcrumbs)
src/hooks/useCustomerIntelligence.ts (RFV expandido)
src/components/customers/CustomerRiskMap.tsx (tooltips)
src/components/customers/CustomerTable.tsx (exportação)
src/pages/app/CreativeRadarPage.tsx (margem por UF)
```

### Migrações de Banco (2)

```sql
-- 1. Tabela tasks
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'backlog' CHECK (status IN ('backlog', 'in_progress', 'review', 'done')),
  priority INTEGER DEFAULT 0,
  ice_impact INTEGER,
  ice_confidence INTEGER,
  ice_ease INTEGER,
  due_date DATE,
  assigned_to UUID REFERENCES app_users(id),
  created_by UUID REFERENCES app_users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabela action_plans
CREATE TABLE action_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES accounts(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  week INTEGER NOT NULL CHECK (week BETWEEN 1 AND 4),
  title TEXT NOT NULL,
  objectives TEXT[],
  owner UUID REFERENCES app_users(id),
  status TEXT DEFAULT 'planned',
  created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 6. Métricas de Sucesso

| Métrica | Estado Atual | Meta |
|---------|--------------|------|
| Páginas placeholder | 6 | 0 |
| Cobertura de funcionalidades do PRD | ~70% | 95% |
| Itens de menu funcionais | 18/24 | 24/24 |
| Tempo médio para encontrar uma análise | Desconhecido | < 3 cliques |

