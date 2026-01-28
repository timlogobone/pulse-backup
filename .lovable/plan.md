
# Plano: Correções e Melhorias da Página Social Consulting

## Problemas Identificados

1. **Gráfico "Evolução Semanal" ilegível** - Escala muito grande para valores pequenos e problemas de contraste (ex: 48.1k alcance vs 0 seguidores)
2. **Métricas importantes faltando** - Total de seguidores, taxa de engajamento, média de curtidas/comentários
3. **Novos seguidores = 0** - A API do Instagram não retorna dados de crescimento de seguidores corretamente via endpoint `/insights`
4. **Investimento não editável** - O campo está read-only quando deveria ser manual/editável
5. **Falta gráfico de evolução de seguidores** - Por dia ou por mês
6. **Layout desorganizado** - Componentes mal distribuídos

---

## Soluções Propostas

### 1. Corrigir Gráfico "Evolução Semanal"

**Problema:** O gráfico atual usa escala única para métricas com magnitudes muito diferentes (48k alcance vs 0 seguidores), tornando barras pequenas invisíveis.

**Solução:**
- Adicionar largura mínima para o gráfico (min-width)
- Usar YAxis separado para métricas de escalas diferentes
- Adicionar legenda com valores totais
- Alternativa: converter para gráfico de linhas múltiplas com tooltips informativos
- Ajustar cores e contraste
```text
+------------------------+
|   Evolução Semanal     |
|  [Gráfico com escala   |
|   ajustada + tooltips] |
|  Legend: Alcance 218k  |
|          Visitas 35k   |
|          Novos Seg. 0  |
+------------------------+
```

### 2. Adicionar Métricas Faltantes

**Métricas a adicionar:**
- **Total de Seguidores** (já buscado via API: `followers_count`)
- **Taxa de Engajamento** = (Curtidas + Comentários) / Alcance × 100
- **Média de Curtidas** (requer busca por post)
- **Média de Comentários** (requer busca por post)

**Alterações no banco de dados:**
```sql
ALTER TABLE social_instagram_monthly 
ADD COLUMN total_followers bigint DEFAULT 0,
ADD COLUMN avg_likes integer DEFAULT 0,
ADD COLUMN avg_comments integer DEFAULT 0,
ADD COLUMN total_interactions bigint DEFAULT 0;
```

**Alterações no Edge Function:**
- Já retorna `follower_count`, precisa salvar em nova coluna
- Adicionar busca de `total_interactions` e média de engajamento

### 3. Corrigir Sync de Novos Seguidores

**Problema atual:** A API do Instagram não disponibiliza diretamente "novos seguidores" e "seguidores perdidos" como métricas de insights.

**Solução:**
- Usar histórico de `follower_count` para calcular delta
- Armazenar `total_followers` de cada dia
- Calcular `new_followers` = total_current - total_previous + lost_followers (estimado)
- Permitir edição manual como fallback

**Nota:** Instagram não expõe diretamente follows/unfollows via API. A métrica mais confiável é calcular pelo delta de `follower_count` entre períodos.

### 4. Campo de Investimento Editável

**Arquivo:** `SocialInstagramDataCard.tsx`

**Alteração:**
- Converter o campo "Gasto em impulsionamento" de read-only para Input editável
- Adicionar handler `onChange` para atualizar `formData.boost_spend`
- Integrar com o sistema de salvamento existente

```tsx
// De:
<span className="text-sm font-semibold">R$ {formatNumber(data.boost_spend)}</span>

// Para:
<Input 
  type="number"
  value={data.boost_spend}
  onChange={(e) => onBoostSpendChange(parseFloat(e.target.value))}
  className="w-24 text-right"
/>
```

### 5. Novo Gráfico de Evolução de Seguidores

Criar componente `SocialFollowersEvolutionChart.tsx`:

**Funcionalidades:**
- Toggle entre visualização diária e mensal
- Linha de total de seguidores ao longo do tempo
- Barras de novos/perdidos por período
- Mini-cards com resumo (crescimento líquido, média diária)

```text
+--------------------------------+
| Evolução de Seguidores         |
| [Diário | Mensal]              |
|                                |
| Total: 45.2k  Crescimento: +2k |
|                                |
| [AreaChart com linha de total] |
| [Barras verde/vermelho delta]  |
+--------------------------------+
```

### 6. Reorganização do Layout

**Layout Atual (problemático):**
```text
1. Header
2. Annual Overview (grande)
3. Monthly Evolution Chart
4. Profile Analyzer
5. AI Insights
6. [Data Card | Funnel] lado a lado
```

**Novo Layout (proposto):**
```text
1. Header + Quick Stats (Total Followers, Engagement Rate)

2. [Data Card c/ campos editáveis] | [Funnel Analysis]
   (lado a lado, métricas principais primeiro)

3. [Followers Evolution Chart]
   (novo gráfico de evolução de seguidores)

4. [Annual Overview]
   (gráfico de evolução anual)

5. [AI Insights] | [Profile Analyzer]
   (ferramentas de IA lado a lado)
```

---

## Resumo Técnico das Alterações

### Arquivos a Modificar:

| Arquivo | Alteração |
|---------|-----------|
| `SocialInstagramDataCard.tsx` | Adicionar campo editável para boost_spend, exibir total_followers |
| `SocialMonthlyEvolutionChart.tsx` | Corrigir escalas do gráfico, melhorar legibilidade |
| `SocialConsultingPage.tsx` | Reorganizar layout, adicionar novo gráfico de seguidores |
| `useSocialInstagram.ts` | Adicionar suporte a novas métricas (total_followers, avg_likes, etc.) |
| `sync-instagram-insights/index.ts` | Salvar total_followers, calcular novos/perdidos por delta |

### Novos Arquivos:

| Arquivo | Descrição |
|---------|-----------|
| `SocialFollowersEvolutionChart.tsx` | Gráfico de evolução de seguidores (diário/mensal) |
| `SocialQuickStats.tsx` | Cards de resumo rápido (total followers, engagement) |

### Migração de Banco:

```sql
-- Adicionar colunas para métricas adicionais
ALTER TABLE social_instagram_monthly 
ADD COLUMN IF NOT EXISTS total_followers bigint DEFAULT 0,
ADD COLUMN IF NOT EXISTS avg_likes integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS avg_comments integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_interactions bigint DEFAULT 0;
```

---

## Resultado Esperado

1. Gráfico semanal legível com escalas apropriadas
2. Métricas de engajamento visíveis (total followers, engagement rate)
3. Campo de investimento editável manualmente
4. Novo gráfico de evolução de seguidores
5. Layout otimizado com dados principais em destaque
6. Cálculo de novos/perdidos baseado em delta de total_followers
