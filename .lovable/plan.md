
# Plano: Melhorias Avançadas da Página Social Consulting

## Resumo
Este plano aborda 6 melhorias principais na página Social Consulting: (1) Integração com Instagram Insights API, (2) Toggle ano atual vs últimos 12 meses, (3) Gráfico de evolução dentro do mês, (4) Análise de perfil por IA via link, (5) Atualização das margens/tooltips do funil, e (6) Layout visual aprimorado da leitura do funil.

---

## 1. Integração com Instagram Insights API

### Desafio Técnico
A API do Instagram Graph requer:
- Uma conta Business ou Creator conectada a uma Facebook Page
- OAuth via Facebook Login com scopes específicos: `instagram_basic`, `instagram_manage_insights`, `pages_read_engagement`
- Um Instagram Business Account ID vinculado

### Métricas Disponíveis via API
```text
GET /{ig-user-id}/insights?metric=reach,profile_views,website_clicks,follower_count&period=day
```

| Métrica API | Campo DB | Disponibilidade |
|-------------|----------|-----------------|
| reach | reach | Diário/Semanal/28 dias |
| profile_views | profile_visits | Diário |
| website_clicks | link_clicks | Diário |
| follower_count | (calculado) | Lifetime |
| follows_and_unfollows | new_followers, lost_followers | Lifetime (últimos 30 dias) |

### Implementação

#### 1.1 Atualizar OAuth Meta para incluir scopes do Instagram
```typescript
// supabase/functions/meta-oauth-start/index.ts
const SCOPES = [
  "ads_read",
  "business_management", 
  "public_profile",
  // Novos scopes para Instagram
  "instagram_basic",
  "instagram_manage_insights",
  "pages_read_engagement",
].join(",");
```

#### 1.2 Nova Edge Function: `sync-instagram-insights`
```typescript
// Endpoint: GET /{ig-user-id}/insights
// Métricas: reach, profile_views, website_clicks
// Período: month (últimos 30 dias), agregado por dia
```

#### 1.3 Nova Coluna na Tabela `account_integrations`
Adicionar campo `instagram_business_id` no JSON `settings` para armazenar o ID da conta Instagram Business.

#### 1.4 Cron Job Diário
Configurar `pg_cron` para executar `sync-instagram-insights` diariamente às 06:00 (horário de Brasília).

### Componentes a Criar
- `SocialInstagramConnectCard.tsx` - Card para conectar conta Instagram
- `useSocialInstagramSync.ts` - Hook para gerenciar sincronização

---

## 2. Toggle Ano Atual vs Últimos 12 Meses

### Lógica
```text
┌─────────────────────────────────────────────────────────────────┐
│ Evolução (2026)                    [Ano ▼] [Últimos 12m ○]      │
│                                                                 │
│ Quando "Ano": Jan-Dez do ano selecionado                        │
│ Quando "Últimos 12m": Fev/25-Jan/26 (rolling 12 months)         │
└─────────────────────────────────────────────────────────────────┘
```

### Implementação
- Adicionar ToggleGroup no `SocialAnnualOverview.tsx`
- Modificar query no `useSocialInstagram.ts` para suportar "rolling 12 months"
- Ajustar labels do eixo X para formato "Fev/25", "Mar/25", etc.

---

## 3. Gráfico de Evolução Dentro do Mês

### Desafio
Atualmente os dados são mensais. Para ter evolução diária, precisamos:
1. Uma nova tabela `social_instagram_daily` OU
2. Usar dados diários da sincronização via API

### Proposta
Criar visualização simplificada mostrando:
- Gráfico de barras com 4 semanas do mês (W1-W4)
- Projeção linear baseada nos dias decorridos

### Componente
`SocialMonthlyEvolutionChart.tsx` - Gráfico de barras semanais dentro do mês selecionado.

---

## 4. Análise de Perfil por IA (Link do Instagram)

### Fluxo
```text
┌─────────────────────────────────────────────────────────────────┐
│ 🔍 Analisar Perfil                                              │
│                                                                 │
│ [https://instagram.com/exemplo_____] [Analisar]                 │
│                                                                 │
│ Análise completa do perfil por IA:                              │
│ - Nota geral (0-10)                                             │
│ - Bio (clareza, CTA)                                            │
│ - Destaques                                                     │
│ - Feed visual                                                   │
│ - Frequência de posts                                           │
│ - Sugestões de melhoria                                         │
└─────────────────────────────────────────────────────────────────┘
```

### Implementação

#### 4.1 Usar Firecrawl para Scraping
O projeto já tem acesso ao Firecrawl connector. Usaremos para extrair dados públicos do perfil.

```typescript
// Edge Function: analyze-instagram-profile
// 1. Usa Firecrawl para extrair dados do perfil público
// 2. Envia para IA (Lovable AI) para análise
// 3. Retorna score, análise e sugestões
```

#### 4.2 Nova Edge Function: `analyze-instagram-profile`
```typescript
interface ProfileAnalysis {
  score: number; // 0-10
  bio: {
    score: number;
    analysis: string;
    suggestions: string[];
  };
  highlights: {
    score: number;
    analysis: string;
  };
  feed: {
    score: number;
    consistency: string;
    suggestions: string[];
  };
  overallSuggestions: string[];
}
```

#### 4.3 Componente
`SocialProfileAnalyzer.tsx` - Input de URL + card de resultados expandível.

---

## 5. Atualização das Margens e Tooltips do Funil

### Novas Margens de Referência
```typescript
const FUNNEL_THRESHOLDS = {
  reachToProfile: { // Visitas ao perfil / Alcance
    critical: 10, // 0-10% vermelho
    warning: 25,  // 10-25% amarelo
    // >25% verde
  },
  profileToLink: { // Cliques / Visitas
    critical: 10,
    warning: 25,
  },
  reachToFollowers: { // Novos seguidores / Alcance
    critical: 10,
    warning: 25,
  },
  profileToFollowers: { // Novos seguidores / Visitas
    critical: 10,
    warning: 25,
  },
  churnRate: { // Inverso: menor é melhor
    good: 5,      // 0-5% verde
    warning: 10,  // 6-10% amarelo
    // >10% vermelho
  },
};
```

### Tooltips Atualizados
```typescript
const FUNNEL_TOOLTIPS = {
  reachToProfile: "De cada 100 contas alcançadas, quantas entram no seu perfil. Se estiver baixo, falta curiosidade/CTA no conteúdo para levar ao perfil.",
  profileToLink: "De cada 100 visitas ao perfil, quantas viram clique no link. Mede clareza da bio, promessa do link e força do CTA.",
  reachToFollowers: "De cada 100 contas alcançadas, quantas viraram seguidoras. É sua métrica de crescimento.",
  profileToFollowers: "Percentual de visitantes do perfil que viraram seguidores. Mede o quão convincente é a página do perfil.",
  churnRate: "Percentual de seguidores perdidos em relação aos novos. Seguidores perdidos ÷ Novos seguidores × 100.",
};
```

---

## 6. Layout Visual Aprimorado do Funil

### Referência Visual (imagem clara enviada)
O layout deve seguir o estilo "cards empilhados" com:
- Fundo claro para os cards principais do funil
- Cada etapa em um card separado com valor grande e badge de conversão
- Cores semânticas baseadas nas margens (verde/amarelo/vermelho)
- Seção de gargalo destacada em vermelho/rosa

### Estrutura
```text
┌─────────────────────────────────────────────────────────────────┐
│ Alcance                                                         │
│ 1.000                                                           │
├─────────────────────────────────────────────────────────────────┤
│ Visitas ao Perfil                    Alcance → Perfil [25.0%] ⓘ │
│ 250                                                             │
├─────────────────────────────────────────────────────────────────┤
│ Cliques no Link                      Perfil → Link [40.0%] ⓘ    │
│ 100                                                             │
├─────────────────────────────────────────────────────────────────┤
│ Novos Seguidores no Período   Alcance → Seguidores [5.0%] ⓘ     │
│ 50                                        (PRINCIPAL)           │
│ ─────────────────── BORDA DESTACADA (gargalo) ───────────────── │
├─────────────────────────────────────────────────────────────────┤
│ Interesse ao entrar no perfil        Perfil → Seguidores [20%]  │
│ Relação entre Visitas e Novos Seguidores                        │
├─────────────────────────────────────────────────────────────────┤
│ Taxa de churn                                           40.0%   │
│ Seguidores perdidos ÷ Novos seguidores × 100                    │
├─────────────────────────────────────────────────────────────────┤
│ Custo por Seguidor                                         —    │
│ Impulsionamento (R$ 0,00) ÷ Novos seguidores (50)               │
├─────────────────────────────────────────────────────────────────┤
│ ⚠️ Gargalo do mês                                               │
│    Maior perda no funil: Alcance → Novos Seguidores             │
├─────────────────────────────────────────────────────────────────┤
│ Leitura do mês                                                  │
│ [Texto gerado pela IA com análise consultiva]                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Arquivos a Modificar/Criar

### Edge Functions (Novas)
1. `supabase/functions/sync-instagram-insights/index.ts` - Sincronização diária
2. `supabase/functions/analyze-instagram-profile/index.ts` - Análise de perfil por IA

### Hooks (Novos/Modificados)
3. `src/hooks/useSocialInstagramSync.ts` - Gerenciar conexão e sync
4. `src/hooks/useProfileAnalysis.ts` - Hook para análise de perfil
5. `src/hooks/useSocialInstagram.ts` - Adicionar suporte a "rolling 12 months"

### Componentes (Novos/Modificados)
6. `src/components/social/SocialAnnualOverview.tsx` - Adicionar toggle ano/12m
7. `src/components/social/SocialMonthlyEvolutionChart.tsx` (NOVO) - Evolução dentro do mês
8. `src/components/social/SocialFunnelAnalysis.tsx` - Novo layout visual + margens
9. `src/components/social/SocialProfileAnalyzer.tsx` (NOVO) - Analisador de perfil
10. `src/components/social/SocialInstagramConnectCard.tsx` (NOVO) - Conexão Instagram

### Página Principal
11. `src/pages/app/SocialConsultingPage.tsx` - Integrar novos componentes

### Configuração
12. `supabase/functions/meta-oauth-start/index.ts` - Adicionar scopes Instagram
13. `supabase/config.toml` - Registrar novas edge functions

### Migração de Banco
14. Adicionar campos para Instagram Business ID e sync status na tabela `account_integrations`

---

## Ordem de Implementação Sugerida

### Fase 1 - Quick Wins (sem dependências de API)
1. ✅ Toggle ano atual vs últimos 12 meses
2. ✅ Atualização das margens e tooltips do funil
3. ✅ Novo layout visual do funil (estilo cards claros)
4. ✅ Gráfico de evolução mensal (simplificado)

### Fase 2 - Análise de Perfil por IA
5. Verificar connector Firecrawl disponível
6. Criar edge function `analyze-instagram-profile`
7. Criar componente `SocialProfileAnalyzer`

### Fase 3 - Integração Instagram Insights API
8. Atualizar OAuth Meta com scopes Instagram
9. Criar edge function `sync-instagram-insights`
10. Criar UI de conexão Instagram
11. Configurar cron job diário

---

## Considerações Técnicas

### Instagram API Limitations
- Dados de insights só disponíveis para contas Business/Creator
- Limite de 200 requisições/hora por usuário
- Dados de follower_count são lifetime (não diários nativamente)
- Dados de unfollows só disponíveis nos últimos 30 dias

### Alternativa ao Scraping (Firecrawl)
O Instagram pode bloquear scraping. A análise de perfil funcionará melhor com:
1. Dados públicos do perfil (bio, número de posts)
2. Screenshots para análise visual (não implementável via scraping)

Recomendação: Limitar a análise a dados textuais (bio, quantidade de posts, proporção followers/following).
