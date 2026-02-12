
# Correção: Métricas do GA4 Infladas (Sessões, Usuários, etc.)

## Diagnóstico

Após investigação detalhada dos dados e do código, identifiquei **dois problemas principais**:

### Problema 1: Métricas do GA4 ~2x infladas (sessões, usuários, novos usuários, etc.)

**Causa raiz**: A função `sync-ga4` faz uma única chamada à API do GA4 usando as dimensões `sessionSource` + `sessionMedium` junto com TODAS as métricas. Isso causa inflação porque:

- **Sessões**: Deveria ser aditiva por source/medium, mas em propriedades GA4 com múltiplos data streams ou configurações de cross-domain tracking, cada stream pode gerar contagens duplicadas.
- **Usuários / Novos Usuários**: Esses NÃO são aditivos por source/medium. Um mesmo usuário com sessões de 2 fontes diferentes é contado 2x.
- **Bounce Rate / Duração média**: A média ponderada fica comprometida quando os pesos (sessões) estão inflados.

Dados concretos da Criare Fitness (01-09/Fev):
| Métrica | GA4 UI | App | Razão |
|---------|--------|-----|-------|
| Sessões | 16.376 | 31.312 | 1.91x |
| Usuários | 10.963 | 29.880 | 2.73x |
| Novos Usuários | 9.301 | 17.661 | 1.90x |
| Tempo Engajado | 1m34s | 2m57s | 1.88x |

### Problema 2: Investimento Google Ads zerado

**Causa raiz**: Dois pontos de falha encadeados:
1. A GA4 API retorna `advertiserAdCost = 0` para essa propriedade (Google Ads não está vinculado ao GA4 da Criare).
2. O fallback para a API direta do Google Ads falha com `DEVELOPER_TOKEN_NOT_APPROVED` -- o developer token atual só funciona com contas de teste.

Esse é um **problema de configuração**, não de código:
- O developer token precisa de aprovação para nível "Basic Access" no Google Ads API Center.
- OU o Google Ads precisa ser vinculado à propriedade GA4 para que o custo apareça via GA4 Data API.

## Solução: Abordagem "Dois Relatórios" no sync-ga4

### O que muda

A função `sync-ga4` passará a fazer **2 chamadas** à API do GA4 em vez de 1:

**Relatório 1 -- Totais Agregados** (sem dimensões de source/medium):
- Dimensão: apenas `date`
- Métricas: sessions, totalUsers, newUsers, bounceRate, averageSessionDuration, screenPageViews, addToCarts, checkouts, ecommercePurchases
- Resultado: valores EXATOS que batem com a interface do GA4

**Relatório 2 -- Distribuição por Canal** (com dimensões):
- Dimensões: `date`, `sessionSource`, `sessionMedium`
- Métrica: apenas `sessions`
- Resultado: distribuição proporcional de sessões por canal

A lógica de persistência usará os **totais do Relatório 1** para as colunas agregadas (sessions, users, new_users, bounce_rate, avg_session_duration, view_page, add_to_cart, initiate_checkout, purchase), e calculará os **canais proporcionalmente** usando a distribuição do Relatório 2.

### Exemplo do cálculo proporcional

Se o Relatório 1 diz 1.500 sessões no dia 01/02, e o Relatório 2 distribui:
- google/cpc: 400 sessões (40%)
- facebook/paid: 300 sessões (30%)
- (direct)/(none): 200 sessões (20%)
- organic: 100 sessões (10%)

Resultado final:
- sessions = 1.500 (do Relatório 1)
- sessions_google = 600 (40% de 1.500)
- sessions_facebook = 450 (30% de 1.500)
- sessions_direct = 300 (20% de 1.500)
- sessions_organic = 150 (10% de 1.500)

## Detalhes Técnicos da Implementação

### Arquivo: `supabase/functions/sync-ga4/index.ts`

1. **Nova função `fetchGA4Totals`**: Relatório sem dimensões source/medium para obter totais precisos.

2. **Modificar `fetchGA4Data` existente**: Reduzir para retornar apenas `sessions` como métrica (já que as outras serão do relatório de totais).

3. **Lógica de agregação revisada**: 
   - Totais (sessions, users, etc.) vêm do Relatório 1
   - Distribuição por canal vem do Relatório 2 (proporcionalmente ajustada)
   - UTM discovery continua funcionando normalmente com o Relatório 2

4. **Manter tudo mais inalterado**: Regional data, product data, upsert logic, UTM discovery -- nada disso muda.

### O que NÃO será alterado
- Nenhum outro sync (wbuy, meta_ads, google_ads, magazord)
- Nenhum hook ou componente frontend
- Nenhuma tabela no banco de dados
- A lógica de classificação de canais (UTM mappings)

### Google Ads Spend
O problema do developer token requer ação manual:
- Solicitar aprovação "Basic Access" no Google Ads API Center
- OU vincular a conta Google Ads à propriedade GA4 no painel do GA4

Isso não é corrigível via código -- é uma configuração na conta Google.

## Resumo dos Entregáveis

1. Atualizar `sync-ga4` com abordagem de dois relatórios
2. Após deploy, re-sincronizar os dados da Criare Fitness para corrigir os valores históricos
3. Todas as métricas (sessões, usuários, bounce rate, duração, funil) passarão a bater com o GA4 UI
