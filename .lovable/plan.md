
# Plano: Reorganização do Menu Lateral (Pulse)

## Resumo
Reestruturar o menu lateral do aplicativo para um sistema hierárquico de menus e submenus, renomeando o app para "Pulse" e organizando as funcionalidades em 7 categorias principais com seções colapsáveis.

---

## Nova Estrutura do Menu

```text
┌─────────────────────────────────────┐
│  [Logo] PULSE                       │
├─────────────────────────────────────┤
│  [Org Selector]                     │
│  [Account Selector]                 │
├─────────────────────────────────────┤
│  📊 Visão Geral                     │
├─────────────────────────────────────┤
│  🎯 Planejamento               [▼]  │
│     ├ Planejamento Anual            │
│     └ Planejamento de Ações (nova)  │
├─────────────────────────────────────┤
│  📈 Acompanhamento             [▼]  │
│     ├ Diário                        │
│     ├ Mês                           │
│     ├ Ano (nova)                    │
│     ├ Forecast                      │
│     ├ Correlações (nova)            │
│     └ Projeções                     │
├─────────────────────────────────────┤
│  ✅ Tarefas                    [▼]  │
│     └ Quadro de Tarefas             │
├─────────────────────────────────────┤
│  💡 Insights                   [▼]  │
│     └ Insights (Cortex)             │
├─────────────────────────────────────┤
│  📱 Social                     [▼]  │
│     ├ Social Consulting (nova)      │
│     └ Conteúdo Social (nova)        │
├─────────────────────────────────────┤
│  🛒 Pedidos                    [▼]  │
│     ├ Listagem de Pedidos           │
│     ├ Frete (nova)                  │
│     ├ Clientes (nova)               │
│     ├ Análise Cohort (nova)         │
│     └ Retenção (nova)               │
├─────────────────────────────────────┤
│  ⚙️ Configurações              [▼]  │
│     ├ Integrações                   │
│     ├ Importar Dados                │
│     └ Usuários & Acessos            │
├─────────────────────────────────────┤
│  [← Voltar para Contas]             │
├─────────────────────────────────────┤
│  [ADMIN] (se superadmin)            │
└─────────────────────────────────────┘
```

---

## Páginas Existentes vs Novas

### Páginas Existentes (reutilizadas)
| Localização Atual | Nova Localização |
|-------------------|------------------|
| `/overview` | Visão Geral (sem grupo) |
| `/planning/:year` | Planejamento > Planejamento Anual |
| `/daily` | Acompanhamento > Diário |
| `/month/:month` | Acompanhamento > Mês |
| `/forecast` | Acompanhamento > Forecast |
| `/projections` | Acompanhamento > Projeções |
| `/tasks` | Tarefas > Quadro de Tarefas |
| `/insights` | Insights > Insights (Cortex) |
| `/orders` | Pedidos > Listagem de Pedidos |
| `/integrations` | Configurações > Integrações |
| `/import-data` | Configurações > Importar Dados |
| `/settings` | Configurações > Usuários & Acessos |

### Novas Páginas (placeholder)
| Rota | Descrição |
|------|-----------|
| `/action-planning` | Planejamento de Ações (semanas fixas) |
| `/year` | Acompanhamento > Ano (overview consolidado) |
| `/correlations` | Acompanhamento > Correlações |
| `/social-consulting` | Social > Social Consulting |
| `/social-content` | Social > Conteúdo Social |
| `/shipping` | Pedidos > Frete |
| `/customers` | Pedidos > Clientes |
| `/cohort` | Pedidos > Análise Cohort |
| `/retention` | Pedidos > Retenção |

---

## Implementação Técnica

### 1. Atualizar AppLayout.tsx
- Renomear logo de "GCOS" para "PULSE"
- Substituir estrutura flat `accountNavItems` por estrutura hierárquica com grupos
- Implementar componentes colapsáveis usando `Collapsible` do Radix UI
- Manter estado de grupos abertos no localStorage
- Auto-expandir grupo que contém a rota ativa

### 2. Nova Estrutura de Dados do Menu
```typescript
interface NavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  items: NavItem[];
}

interface NavItem {
  path: string;
  label: string;
  icon?: LucideIcon;
  isNew?: boolean; // Para badges "Em breve"
}
```

### 3. Criar Páginas Placeholder
Criar 9 novas páginas com estrutura básica informando "Funcionalidade em implementação":
- `ActionPlanningPage.tsx`
- `YearPage.tsx`
- `CorrelationsPage.tsx`
- `SocialConsultingPage.tsx`
- `SocialContentPage.tsx`
- `ShippingPage.tsx`
- `CustomersPage.tsx`
- `CohortPage.tsx`
- `RetentionPage.tsx`

### 4. Atualizar Rotas em App.tsx
Adicionar as novas rotas mantendo o padrão existente:
```
/app/org/:orgId/account/:accountId/action-planning
/app/org/:orgId/account/:accountId/year
/app/org/:orgId/account/:accountId/correlations
/app/org/:orgId/account/:accountId/social-consulting
/app/org/:orgId/account/:accountId/social-content
/app/org/:orgId/account/:accountId/shipping
/app/org/:orgId/account/:accountId/customers
/app/org/:orgId/account/:accountId/cohort
/app/org/:orgId/account/:accountId/retention
```

### 5. Comportamento do Menu Colapsável
- Quando sidebar está expandida: mostrar grupos com chevron para expandir/colapsar
- Quando sidebar está minimizada: mostrar apenas ícones dos grupos, com submenu em tooltip/popover ao hover
- Persistir estado de grupos abertos em localStorage
- Auto-abrir grupo quando navegar para item dentro dele

### 6. Ícones por Grupo
| Grupo | Ícone |
|-------|-------|
| Visão Geral | `LayoutDashboard` |
| Planejamento | `Target` |
| Acompanhamento | `TrendingUp` |
| Tarefas | `CheckSquare` |
| Insights | `Lightbulb` ou `Brain` |
| Social | `Instagram` ou `Share2` |
| Pedidos | `ShoppingBag` |
| Configurações | `Settings` |

---

## Arquivos a Serem Modificados

1. **`src/components/layouts/AppLayout.tsx`**
   - Renomear para "PULSE"
   - Implementar menu hierárquico com grupos colapsáveis
   - Adicionar lógica de auto-expansão

2. **`src/App.tsx`**
   - Adicionar 9 novas rotas

3. **Criar 9 novas páginas em `src/pages/app/`**
   - Todas seguindo o padrão de placeholder existente

---

## UX Detalhada

### Sidebar Expandida
- Grupos aparecem como seções com header clicável
- Chevron indica estado (▶ fechado, ▼ aberto)
- Itens do grupo aparecem indentados quando expandido
- Itens novos (placeholder) mostram badge "Em breve" discreto

### Sidebar Minimizada
- Apenas ícones dos grupos visíveis
- Hover no ícone mostra tooltip com nome do grupo
- Click abre popover com lista de subitens

### Persistência
- Estado de cada grupo (aberto/fechado) salvo em localStorage
- Ao carregar, restaurar estado anterior
- Exceção: sempre abrir grupo da rota atual
