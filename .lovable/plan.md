
# Plano: Social Consulting - Check-in Mensal de Performance do Instagram

## Resumo
Criar uma ferramenta de Social Consulting focada em analise estrategica mensal do Instagram, permitindo check-in de metricas, calculo automatico de funil e geracao de insights por IA. A pagina segue uma logica consultiva (nao relatorio), priorizando leitura, decisao e acao.

---

## Estrutura Visual (baseada no PDF)

```text
┌──────────────────────────────────────────────────────────────────┐
│ Social Consulting                                                │
│ [Account Name] · Sincronizado                                    │
├──────────────────────────────────────────────────────────────────┤
│ 📱 Social Consulting                         [Janeiro ▼] [2026 ▼]│
│    Check-in mensal de performance (Instagram)           [Salvar] │
│    "Instagram bom nao e o que cresce.                            │
│     E o que leva gente para o proximo passo."                    │
├──────────────────────────────────────────────────────────────────┤
│ 📈 Evolucao do ano (2026)                                        │
│                                                                  │
│ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────────┐       │
│ │ALCANCE │ │VISITAS │ │CLIQUES │ │ NOVOS  │ │CHURN MEDIA │       │
│ │  125k  │ │  8.5k  │ │  1.2k  │ │  450   │ │   12.5%    │       │
│ └────────┘ └────────┘ └────────┘ └────────┘ └────────────┘       │
│                                                                  │
│ [Grafico de Linhas últimos 12 meses com todas as metricas)       │
├──────────────────────────────────────────────────────────────────┤
│ 💡 Insight da I.A. — Leitura do Funil (01/2026)           [▼]    │
│ "Preencha os dados do mes para gerar insights estrategicos."     │
├──────────────────────────────────────────────────────────────────┤
│ ┌─────────────────────────┐  ┌─────────────────────────────────┐ │
│ │ 📊 Dados do Instagram   │  │ 📈 Leitura do Funil             │ │
│ │    Janeiro 2026         │  │                                 │ │
│ │                         │  │  Alcance                        │ │
│ │ ALCANCE                 │  │  ───────────────────────────    │ │
│ │ Contas alcancadas [___] │  │  Visitas ao Perfil              │ │
│ │                         │  │  ───────────────────────────    │ │
│ │ INTERESSE               │  │  Cliques no Link                │ │
│ │ Visitas ao perfil [___] │  │  ───────────────────────────    │ │
│ │ Cliques link bio  [___] │  │  Novos Seguidores               │ │
│ │                         │  │                                 │ │
│ │ CRESCIMENTO             │  │  Alcance→Perfil: 6.8% ⓘ         │ │
│ │ Novos seguidores  [___] │  │  Perfil→Link: 14.1% ⓘ          │ │
│ │ Seguidores perdidos[__] │  │  Alcance→Seguid: 0.36% ⓘ        │ │
│ │                         │  │  Perfil→Seguid: 5.3% ⓘ          │ │
│ │                         │  │                                 │ │
│ │                         │  │  Taxa de Churn: 15.2%           │ │
│ │                         │  │  Custo por Seguidor: R$ 2.45    │ │
│ │                         │  │                                 │ │
│ │                         │  │  ⚠️ Gargalo do mes:              │ │
│ │                         │  │  Alcance → Visitas ao Perfil    │ │
│ │                         │  │                                 │ │
│ │                         │  │  📝 Leitura do mes:              │ │
│ │                         │  │  [Texto estrategico gerado]     │ │
│ │                         │  │                                 │ │
│ │                         │  │  🎯 Foco do proximo mes:         │ │
│ │                         │  │  [Recomendacao de acao]         │ │
│ └─────────────────────────┘  └─────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

---

## Nova Tabela no Banco de Dados

### `social_instagram_monthly`
Armazenara os dados mensais de Instagram por conta.

| Coluna | Tipo | Descricao |
|--------|------|-----------|
| `id` | uuid | Chave primaria |
| `account_id` | uuid | FK para ecommerce_accounts |
| `year` | integer | Ano do check-in |
| `month` | integer | Mes do check-in (1-12) |
| `reach` | bigint | Contas alcancadas |
| `profile_visits` | bigint | Visitas ao perfil |
| `link_clicks` | bigint | Cliques no link da bio |
| `new_followers` | bigint | Novos seguidores no periodo |
| `lost_followers` | bigint | Seguidores perdidos |
| `boost_spend` | numeric | Valor investido em impulsionamento (opcional) |
| `notes` | text | Observacoes do mes |
| `created_at` | timestamptz | Data de criacao |
| `updated_at` | timestamptz | Data de atualizacao |

**Constraint Unico:** `account_id, year, month`

**RLS Policies:** Mesma logica das outras tabelas (`can_access_account(account_id)`)

---

## Arquivos a Serem Criados/Modificados

### 1. **Migracao de Banco de Dados**
Criar tabela `social_instagram_monthly` com RLS.

### 2. **`src/hooks/useSocialInstagram.ts`** (NOVO)
Hook para gerenciar dados de Instagram:
- Buscar dados do ano inteiro
- Salvar/atualizar mes especifico
- Calcular metricas derivadas (taxas do funil, churn, etc.)

### 3. **`src/hooks/useSocialInsights.ts`** (NOVO)
Hook para gerar insights de IA baseado nos dados do mes:
- Chamar edge function para analise
- Retornar diagnostico, gargalo e foco recomendado

### 4. **`supabase/functions/generate-social-insights/index.ts`** (NOVO)
Edge function para gerar insights estrategicos:
- Recebe metricas do funil
- Identifica gargalo automaticamente
- Gera leitura estrategica do mes
- Sugere foco para proximo mes

### 5. **`src/pages/app/SocialConsultingPage.tsx`** (ATUALIZAR)
Componente principal da pagina, dividido em:
- `SocialConsultingHeader` - Titulo, framing e controles
- `SocialAnnualOverview` - Cards e grafico anual
- `SocialAIInsightCard` - Bloco de insight da IA (colapsavel)
- `SocialMonthlyCheckin` - Formulario de inputs
- `SocialFunnelAnalysis` - Leitura automatica do funil

---

## Detalhamento Tecnico

### Componentes a Criar

#### `SocialConsultingHeader.tsx`
```typescript
interface Props {
  accountName: string;
  isSync: boolean;
  month: number;
  year: number;
  onMonthChange: (m: number) => void;
  onYearChange: (y: number) => void;
  onSave: () => void;
  isSaving: boolean;
}
```

#### `SocialAnnualOverview.tsx`
- 5 cards com totais do ano (Alcance, Visitas, Cliques, Novos, Churn Media)
- Grafico de linhas (Recharts) Jan-Dez com 5 series

#### `SocialMonthlyCheckin.tsx`
- 3 secoes: Alcance, Interesse, Crescimento
- Cada input com tooltip explicativo ("Onde encontro esse dado?")
- Campos numericos com formatacao brasileira

#### `SocialFunnelAnalysis.tsx`
- Visualizacao vertical do funil com percentuais entre cada etapa
- Calculo automatico das taxas
- Identificacao visual do gargalo (maior queda)
- Exibicao de Churn e Custo por Seguidor (se houver investimento)

#### `SocialAIInsightCard.tsx`
- Card colapsavel
- Estado vazio: "Preencha os dados do mes para gerar insights estrategicos."
- Com dados: Leitura do mes + Gargalo + Foco recomendado

### Formulas de Calculo

```typescript
// Taxas do Funil
const reachToProfile = (profile_visits / reach) * 100;
const profileToLink = (link_clicks / profile_visits) * 100;
const reachToFollowers = (new_followers / reach) * 100;
const profileToFollowers = (new_followers / profile_visits) * 100;

// Churn Rate
const churnRate = (lost_followers / new_followers) * 100;

// Custo por Seguidor (se houver investimento)
const costPerFollower = boost_spend / new_followers;

// Gargalo = menor taxa de conversao entre etapas
const bottleneck = findLowestRate([
  { step: "Alcance → Perfil", rate: reachToProfile },
  { step: "Perfil → Link", rate: profileToLink },
  { step: "Alcance → Seguidores", rate: reachToFollowers },
]);
```

### Edge Function: `generate-social-insights`

**Entrada:**
```typescript
{
  year: number;
  month: number;
  reach: number;
  profile_visits: number;
  link_clicks: number;
  new_followers: number;
  lost_followers: number;
  boost_spend?: number;
  funnelRates: {
    reachToProfile: number;
    profileToLink: number;
    reachToFollowers: number;
    profileToFollowers: number;
  };
  bottleneck: string;
  churnRate: number;
  previousMonth?: SocialData; // Para comparacao
}
```

**Saida:**
```typescript
{
  monthlyReading: string;      // Leitura estrategica do mes (consultiva)
  bottleneckInsight: string;   // Insight sobre o gargalo identificado
  nextMonthFocus: string;      // Foco recomendado para proximo mes
  severity: "low" | "medium" | "high";
}
```

**Prompt de IA:**
```
Voce e um consultor de social media especializado em Instagram para e-commerce.
Analise os dados do funil social e forneca:
1. Uma leitura estrategica do mes (linguagem consultiva, nao tecnica)
2. Analise do gargalo identificado
3. Recomendacao de foco para o proximo mes

Nao use jargoes tecnicos. Fale como um consultor falaria para o dono do negocio.
Priorize acao e decisao, nao apenas dados.
```

---

## UX e Tom

### Diretrizes de Linguagem
- **Consultiva:** "Seu Instagram esta convertendo bem interesse em acao..."
- **Estrategica:** "O proximo mes deve focar em..."
- **Simples:** Evitar termos como "CTR", "engagement rate" - usar "cliques", "interesse"

### Estados da Pagina
1. **Sem dados:** Cards zerados, grafico vazio, insight com mensagem padrao
2. **Dados parciais:** Calculos funcionam com valores disponiveis
3. **Dados completos:** Funil calculado, insight gerado

### Tooltips Informativos
Cada campo de input tera tooltip explicando onde encontrar o dado:
- "Disponivel em Instagram Insights > Contas alcancadas"
- "Disponivel em Instagram Insights > Interacoes > Visitas ao perfil"

---

## Fluxo de Dados

```
┌─────────────────┐     ┌────────────────────┐     ┌───────────────────┐
│ Usuario preenche│────▶│ useSocialInstagram │────▶│ Supabase          │
│ check-in mensal │     │ (hook)             │     │ social_instagram  │
└─────────────────┘     └────────────────────┘     │ _monthly          │
                                │                  └───────────────────┘
                                │
                                ▼
                        ┌────────────────────┐
                        │ Calculos locais    │
                        │ (taxas, gargalo)   │
                        └────────────────────┘
                                │
                                ▼
                        ┌────────────────────┐     ┌───────────────────┐
                        │ useSocialInsights  │────▶│ Edge Function     │
                        │ (hook)             │     │ generate-social-  │
                        └────────────────────┘     │ insights          │
                                │                  └───────────────────┘
                                │
                                ▼
                        ┌────────────────────┐
                        │ Renderiza insights │
                        │ e recomendacoes    │
                        └────────────────────┘
```

---

## Comparacao com Mes Anterior

O toggle "Comparar mes anterior" ativara:
- Exibicao de variacao percentual em cada metrica
- Cores verde/vermelho indicando melhora/piora
- Contexto adicional no insight da IA

---

## Sincronizacao de Dados (Futuro)

Atualmente os dados serao inseridos manualmente. No futuro:
- Integracao com Instagram Graph API (requer aprovacao Meta)
- Sincronizacao automatica mensal
- O campo "Sincronizado" no header refletira o status

---

## Ordem de Implementacao

1. Criar migracao da tabela `social_instagram_monthly`
2. Criar hook `useSocialInstagram.ts`
3. Criar edge function `generate-social-insights`
4. Criar componentes da pagina:
   - SocialConsultingHeader
   - SocialAnnualOverview
   - SocialMonthlyCheckin
   - SocialFunnelAnalysis
   - SocialAIInsightCard
5. Atualizar `SocialConsultingPage.tsx` integrando tudo
6. Atualizar `supabase/config.toml` para nova edge function
