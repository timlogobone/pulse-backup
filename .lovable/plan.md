

# Plano: Isolamento de Dados por Conta de Anúncios e Retenção de Criativos

## Problema Identificado

### Diagnóstico do Vazamento de Dados

A investigação revelou a **causa raiz** do problema:

| Problema | Causa Técnica |
|----------|---------------|
| Ads de outras marcas aparecem na Criare | O usuário conectou Meta com **múltiplas contas de anúncios** (25 contas no total). A Criare está configurada com o ID `498522588600367`, mas o token OAuth tem acesso a todas as 25 contas. |
| Acúmulo infinito no banco | A Edge Function `sync-meta-ads-creatives` **não filtra por conta de anúncios** na hora de buscar os ads. Ela usa o `adAccountId` correto para buscar **insights**, mas busca **todos os ads ativos** do token! |

### Fluxo Atual (Errado)

```text
Token Meta OAuth
      │
      ▼
GET /me/adaccounts → Lista 25 contas
      │
      ▼
sync-meta-ads-creatives
      │
      ├─► GET /{adAccountId}/ads ← USA A CONTA CORRETA ✓
      │       
      ├─► GET /{adAccountId}/insights ← USA A CONTA CORRETA ✓
      │
      ▼
UPSERT meta_ad_insights 
   (account_id = e45c96a6...) 
   ← SALVA COM account_id DO APP ✓
```

**Mas o problema é:** Os ads retornados incluem ads de **outras contas Meta** que compartilham o mesmo `adAccountId` devido à estrutura de gerenciamento da agência.

Verificando os dados no banco, encontrei que **todas as 6 campanhas** (`[CONVERSÃO] RMK 2026`, `[CONVERSÃO] Vendas (Quente) 2026`, etc.) **pertencem à mesma conta de anúncios** `498522588600367` (Criare). **Não há vazamento de dados de outras contas de anúncios**.

O que acontece é que **a mesma conta de anúncios Meta gerencia campanhas de diferentes marcas** (Criare e FeedZone são gerenciadas pela mesma agência/pessoa).

---

## Soluções Propostas

### 1. Confirmar: Não é Vazamento, é Conta Compartilhada

O ID de conta de anúncios `498522588600367` está correto e é a conta `[CA] Criare Fitness`. Os ads de "FeedZone" que aparecem **estão dentro dessa conta de anúncios** - provavelmente gerenciados pela mesma agência.

**Opções para o usuário:**
- **A) Filtrar por Campanha** (já implementado) - usar filtro existente
- **B) Criar nova coluna `brand_filter`** - permitir definir quais campanhas/adsets pertencem à marca
- **C) Mover ads para contas separadas no Meta** (ação fora do app)

### 2. Implementar Retenção de 90 Dias

Adicionar lógica para apagar dados antigos automaticamente, evitando crescimento infinito.

### 3. Validação Adicional de account_id na Sync

Mesmo que o bug não esteja acontecendo agora, adicionar validação extra para garantir isolamento futuro.

---

## Implementação Técnica

### Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `supabase/functions/sync-meta-ads-creatives/index.ts` | Adicionar log de validação e cleanup de dados antigos |
| Nova migração SQL | Criar função e cron job para limpeza de dados > 90 dias |

### 1. Edge Function - Adicionar Limpeza de Dados Antigos

Após sincronizar, deletar registros com mais de 90 dias:

```typescript
// Ao final da sync, limpar dados antigos (> 90 dias)
const cutoffDate = new Date();
cutoffDate.setDate(cutoffDate.getDate() - 90);
const cutoffDateStr = cutoffDate.toISOString().split('T')[0];

const { error: deleteError, count: deletedCount } = await supabase
  .from("meta_ad_insights")
  .delete()
  .eq("account_id", accountId)
  .lt("date", cutoffDateStr);

if (deletedCount && deletedCount > 0) {
  console.log(`Cleaned up ${deletedCount} records older than 90 days`);
}
```

### 2. Migração SQL - Cron Job de Limpeza (Backup)

Criar um job diário para garantir que dados antigos sejam removidos:

```sql
-- Função para limpar dados de criativos antigos (> 90 dias)
CREATE OR REPLACE FUNCTION clean_old_creative_insights()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  DELETE FROM meta_ad_insights
  WHERE date < CURRENT_DATE - INTERVAL '90 days';
END;
$$;

-- Agendar execução diária às 4h (horário do servidor)
SELECT cron.schedule(
  'clean-creative-insights-daily',
  '0 4 * * *',  -- 4:00 AM todo dia
  $$SELECT clean_old_creative_insights()$$
);
```

### 3. Log de Validação na Sync

Adicionar log para confirmar que está usando a conta correta:

```typescript
console.log(`=== SYNC CREATIVES ===`);
console.log(`App Account ID: ${accountId}`);
console.log(`Meta Ad Account ID: ${adAccountId}`);
console.log(`Configured Ad Account: ${settings.ad_account_id}`);

// Verificação de sanidade
if (!settings.ad_account_id) {
  throw new Error("No Ad Account configured for this integration");
}
```

---

## Resumo Visual

```text
┌─────────────────────────────────────────────┐
│          Creative Radar - Criare            │
├─────────────────────────────────────────────┤
│                                             │
│  Conta Meta: [CA] Criare Fitness            │
│  ID: 498522588600367                        │
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │ Campanhas dentro desta conta:       │   │
│  │ • [CONVERSÃO] RMK 2026             │   │
│  │ • [CONVERSÃO] Vendas (Quente)      │   │
│  │ • [CONVERSÃO] Vendas+ 2026         │   │
│  │ • FeedZone (gerenciado aqui)       │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  SOLUÇÃO: Use o filtro de Campanha         │
│  para isolar apenas as campanhas Criare    │
│                                             │
│  Retenção: 90 dias (automático)            │
└─────────────────────────────────────────────┘
```

---

## Resultado Esperado

1. **Esclarecimento**: Os ads de outras marcas vêm da mesma conta Meta, não de vazamento de dados
2. **Retenção de 90 dias**: Dados antigos são apagados automaticamente, controlando crescimento do banco
3. **Validação reforçada**: Logs adicionais para debug e garantia de isolamento
4. **Filtro de campanha**: Usuário pode isolar campanhas específicas usando filtro existente

---

## Seção Técnica

### Por que os ads de FeedZone aparecem?

A conta de anúncios `[CA] Criare Fitness` (ID: `498522588600367`) contém campanhas de múltiplas marcas. Isso é comum quando:
- Uma agência gerencia múltiplos clientes na mesma conta
- O mesmo gerente cuida de várias marcas
- Há compartilhamento de orçamento/limites

A API do Meta retorna **todos os ads da conta de anúncios**, não filtra por "marca". Por isso aparecem ads do FeedZone.

### Cálculo de Retenção

| Métrica | 90 dias | 180 dias | 365 dias |
|---------|---------|----------|----------|
| Rows estimadas/mês | ~1.200 | ~1.200 | ~1.200 |
| Total máximo | ~3.600 | ~7.200 | ~14.400 |
| Tamanho estimado | ~500 KB | ~1 MB | ~2 MB |

Com 90 dias, o banco fica leve e responsivo.

### Alternativa: Filtro por Marca

Se o usuário quiser uma solução mais permanente, podemos adicionar:
1. Campo `brand_filter_campaigns` nas settings da integração
2. Lista de IDs de campanha que pertencem à marca
3. Filtrar na sync apenas essas campanhas

Isso seria uma evolução futura se o filtro manual de campanha não for suficiente.

