
# Suporte a Multiplas Contas de Anuncio Meta Ads

## Problema Atual

A tabela `account_integrations` tem uma constraint `UNIQUE (account_id, provider)`, ou seja, so pode existir **uma** linha `meta_ads` por conta. Toda a logica (UI, hooks, sync, OAuth) assume um unico `ad_account_id` por integracao.

## Abordagem Proposta

Em vez de criar uma segunda integracao (o que exigiria reestruturar dezenas de arquivos e a fila de sync), a solucao mais simples e eficiente e **permitir multiplas contas de anuncio dentro da mesma integracao Meta Ads**. O token OAuth ja e compartilhado (mesmo usuario Facebook), entao basta sincronizar dados de mais de um `ad_account_id`.

## Mudancas Necessarias

### 1. Schema de Settings (sem migracao SQL)
O campo `settings` (JSONB) passara a ter um array `ad_accounts` em vez de um unico `ad_account_id`:

```text
Antes:
{
  "ad_account_id": "123",
  "ad_account_name": "Conta Principal",
  "available_accounts": [...]
}

Depois:
{
  "ad_accounts": [
    { "id": "123", "name": "Conta Principal", "is_active": true },
    { "id": "456", "name": "Conta Secundaria", "is_active": true }
  ],
  "ad_account_id": "123",        // mantido para retrocompatibilidade
  "ad_account_name": "Conta Principal",
  "available_accounts": [...]
}
```

Nao precisa de migracao SQL pois `settings` ja e JSONB flexivel.

### 2. MetaAdsConfigDialog.tsx
- Trocar a selecao de uma unica conta por uma **lista de contas ativas** com checkboxes
- Permitir selecionar multiplas contas da lista `available_accounts`
- Permitir adicionar contas manualmente via input
- Exibir as contas selecionadas como chips/badges removiveis
- Salvar no formato `ad_accounts: [{ id, name, is_active }]`

### 3. sync-meta-ads (Edge Function)
- Ao iniciar a sync, ler `settings.ad_accounts` (com fallback para `settings.ad_account_id` para retrocompatibilidade)
- Iterar sobre cada conta de anuncio ativa
- Para cada conta: buscar insights nacionais e regionais, somando os resultados no `kpi_daily` e `ads_spend_by_region`
- Os dados de spend de ambas as contas serao agregados por dia (somados)

### 4. sync-meta-ads-creatives (Edge Function)
- Iterar sobre cada conta de anuncio para buscar criativos de todas as contas
- Marcar em `meta_ad_insights` de qual conta veio cada criativo (opcional, via campo no JSONB)

### 5. IntegrationsPage.tsx
- Exibir na descricao do card quantas contas estao ativas (ex: "2 contas de anuncio conectadas")

### 6. meta-oauth-callback
- Ao conectar, salvar todas as contas disponiveis em `available_accounts` (ja faz isso)
- Converter o `ad_account_id` singular para o novo formato `ad_accounts` com a primeira conta

## Secao Tecnica

### Arquivos a modificar:
1. `src/components/integrations/MetaAdsConfigDialog.tsx` - UI multi-selecao
2. `src/hooks/useIntegrations.ts` - Atualizar `IntegrationSettings` type
3. `supabase/functions/sync-meta-ads/index.ts` - Loop multi-conta
4. `supabase/functions/sync-meta-ads-creatives/index.ts` - Loop multi-conta
5. `supabase/functions/meta-oauth-callback/index.ts` - Salvar no novo formato
6. `src/pages/app/IntegrationsPage.tsx` - Exibir badge multi-conta

### Retrocompatibilidade:
- Todas as funcoes farao fallback para `ad_account_id` se `ad_accounts` nao existir
- Contas existentes continuarao funcionando sem nenhuma acao do usuario
- Na proxima vez que o usuario abrir o config dialog, a conta unica sera migrada automaticamente para o formato array

### Fluxo de dados na sync:

```text
sync-meta-ads recebe account_id
  |
  v
Le integration.settings.ad_accounts (ou fallback ad_account_id)
  |
  v
Para cada ad_account ativo:
  |-- Busca insights nacionais -> agrega em kpi_daily (soma spend)
  |-- Busca insights regionais -> agrega em ads_spend_by_region
  |
  v
Total records = soma de todas as contas
```
