
# Análise: Expansão de Filtros Comportamentais na Aba Clientes

## O que já existe vs. o que falta

### Já implementado:
| Recurso | Status |
|---------|--------|
| Clusters RFV básicos (VIP, Recorrente, Novo, Risco, Perdido, One-timer) | ✅ Completo |
| Filtro por cluster na listagem | ✅ Completo |
| Busca por nome/email/cidade/estado | ✅ Completo |
| Exportação CSV | ✅ Completo |
| Mapa de Risco (Recência × Frequência) | ✅ Completo |
| KPIs de saúde da base | ✅ Completo |

### O que falta (baseado na sua lista):

| Categoria | Filtros Propostos | Dados Disponíveis |
|-----------|-------------------|-------------------|
| **Recência granular** | 1x 30/60/90d, 2x 30/60/90d, 3x+ 60/90d | ✅ `days_since_last_order` + `total_orders` |
| **Valor de compra** | Ticket >R$100/200/300, Ticket baixo | ✅ `avg_ticket`, `total_revenue` |
| **Janela de compra** | Dias 1-5, 6-10, 11-20, 21-31 | ✅ `days_since_last_order` |
| **Estágio da jornada** | Pós-1ª, Pós-2ª, Base quente, Base fria | ✅ `total_orders` + `time_to_2nd/3rd` |
| **Localização** | Estados, Capitais, Interior | ✅ `city`, `state` |
| **Categoria/Produto** | Categoria específica | ⚠️ Parcial (tem em `kpi_daily_by_product`, mas não linkado ao cliente) |
| **Campanha** | UTM source/campaign | ❌ Não disponível por cliente |

---

## Proposta: Sistema de Filtros Avançados

### 1. Filtros Comportamentais Combinados

Adicionar um painel de filtros expandível no topo da listagem com:

```text
┌─────────────────────────────────────────────────────────────────────┐
│ 🔍 Filtros Avançados                                    [Expandir ▼] │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│ RECÊNCIA              FREQUÊNCIA            VALOR                   │
│ ○ 0-30 dias           ○ 1 pedido            ○ <R$100               │
│ ○ 31-60 dias          ○ 2 pedidos           ○ R$100-300            │
│ ○ 61-90 dias          ○ 3-4 pedidos         ○ R$300-500            │
│ ○ 91-180 dias         ○ 5+ pedidos          ○ >R$500               │
│ ○ >180 dias           ○ Qualquer            ○ Qualquer             │
│                                                                      │
│ LOCALIZAÇÃO           ESTÁGIO               RISCO                   │
│ □ São Paulo           ○ Pós-1ª compra       ○ Baixo (score >60)    │
│ □ Rio de Janeiro      ○ Pós-2ª compra       ○ Médio (30-60)        │
│ □ Outras capitais     ○ Recorrente          ○ Alto (score <30)     │
│ □ Interior            ○ VIP                 ○ Qualquer             │
│                                                                      │
│ [Aplicar Filtros]  [Limpar Tudo]  [Salvar como Lista]              │
└─────────────────────────────────────────────────────────────────────┘
```

### 2. Listas Salvas (Operacionais)

Permitir salvar combinações de filtros como "listas" reutilizáveis:
- "VIPs de SP para campanha Black Friday"
- "One-timers 30-60d para reativação"
- "Clientes ticket alto inativos"

### 3. Filtros Cruzados Pré-definidos

Além dos filtros manuais, oferecer "receitas prontas":

| Nome | Lógica |
|------|--------|
| **Winback Urgente** | 2+ pedidos E 60-90 dias E ticket > R$200 |
| **Aceleração 2ª Compra** | 1 pedido E 15-45 dias |
| **VIPs para Upsell** | 3+ pedidos E <30 dias E ticket > R$300 |
| **Inativos Alto Valor** | >90 dias E LTV > R$500 |
| **Novos Promissores** | 1 pedido E <30 dias E ticket > R$150 |

---

## Limitação: Categoria/Produto por Cliente

Atualmente, os dados de categoria (`kpi_daily_by_product`) não estão linkados ao `customer_email`. Para habilitar filtros como "Clientes que compraram categoria X", seria necessário:

1. Expandir a tabela `ecommerce_orders` para incluir `items` (array de produtos)
2. Ou criar uma tabela `customer_categories` materializada

**Recomendação**: Implementar os filtros com dados atuais primeiro, adicionar categoria como evolução futura.

---

## Arquivos a Modificar

| Arquivo | Mudança |
|---------|---------|
| `CustomerTable.tsx` | Adicionar painel de filtros avançados colapsável |
| `useCustomerIntelligence.ts` | Adicionar lógica de filtros combinados |
| Nova tabela (opcional) | `customer_saved_lists` para listas salvas |

---

## Complexidade e Priorização

| Funcionalidade | Esforço | Impacto |
|----------------|---------|---------|
| Filtros de recência/frequência/valor | Médio | Alto |
| Filtros de localização | Baixo | Médio |
| Receitas pré-definidas | Baixo | Alto |
| Listas salvas | Alto | Médio |
| Categoria por cliente | Alto | Alto |

**Sugestão**: Começar com filtros básicos + receitas prontas (maior impacto, menor esforço).

---

## Resumo

A aba Clientes já cobre bem a segmentação RFV básica. O que falta são:

1. **Filtros granulares combinados** (recência + frequência + valor + localização)
2. **Receitas prontas** para casos de uso comuns (winback, upsell, etc.)
3. **Listas salvas** para operação recorrente

Isso transforma a aba de "visualização" para "operação" - permitindo extrair listas acionáveis rapidamente.
