

# Plano: Correção do Creative Radar - Dados Não Aparecem

## Diagnóstico

A sincronização dos dados Meta Ads está funcionando (201 registros reportados), mas os dados não aparecem na interface por **dois bugs críticos** na edge function `sync-meta-ads-creatives`:

### Bug 1: Data Fixa em Todos os Registros
A edge function usa `date: dateFrom` (linha 156) para todos os registros, ignorando o campo `date_start` retornado pela API Meta.

**Resultado:** Todos os 201 registros diários são salvos com a mesma data (2025-12-31), e o constraint unique `(account_id, ad_id, date)` faz com que apenas 10 anúncios únicos sejam salvos.

### Bug 2: Range de Datas Não Coberto
O hook `useCreativeRadar` busca dados de "últimos 30 dias" (2025-12-31 a 2026-01-29), mas como todos os registros têm data 2025-12-31 e a query usa `gte` (maior ou igual), os dados deveriam aparecer. No entanto, pela forma como as queries de período anterior estão montadas, há incompatibilidade.

---

## Solução

### 1. Corrigir Edge Function: Usar `date_start` da API Meta

A API Meta retorna `date_start` em cada linha quando usamos `time_increment=1`. Precisamos extrair essa data e usar no insert:

```typescript
// ANTES (ERRADO):
date: dateFrom, // Fixa todas as linhas na mesma data

// DEPOIS (CORRETO):
date: row.date_start || dateFrom, // Usa a data real de cada registro
```

### 2. Adicionar Log de Debug na Edge Function

Para facilitar troubleshooting, adicionar logs que mostrem quantos registros foram processados por data.

### 3. Limpar Dados Corrompidos e Re-sincronizar

Após a correção, os dados antigos (todos com data 2025-12-31) devem ser reprocessados ou limpos para permitir uma sincronização correta.

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `supabase/functions/sync-meta-ads-creatives/index.ts` | Usar `row.date_start` em vez de `dateFrom` fixo |

---

## Mudanças Detalhadas

### `supabase/functions/sync-meta-ads-creatives/index.ts`

**Linha 108-139 - Parsing da resposta:**

```typescript
// ANTES:
for (const row of dataRows) {
  // Parse actions
  const actions = row.actions || [];
  // ...
  insights.push({
    ad_id: row.ad_id,
    // ...
  });
}

// DEPOIS:
for (const row of dataRows) {
  // Capturar a data real do registro
  const rowDate = row.date_start || dateFrom;
  
  // Parse actions
  const actions = row.actions || [];
  // ...
  insights.push({
    ad_id: row.ad_id,
    date: rowDate, // Adicionar data ao objeto
    // ...
  });
}
```

**Linhas 144-174 - Upsert:**

```typescript
// ANTES:
for (const insight of insights) {
  const { error: upsertError } = await supabase
    .from("meta_ad_insights")
    .upsert(
      {
        account_id: accountId,
        // ...
        date: dateFrom, // ← BUG: Data fixa
        // ...
      },
      { onConflict: "account_id,ad_id,date" }
    );
}

// DEPOIS:
for (const insight of insights) {
  const { error: upsertError } = await supabase
    .from("meta_ad_insights")
    .upsert(
      {
        account_id: accountId,
        // ...
        date: insight.date, // ← CORREÇÃO: Data do registro
        // ...
      },
      { onConflict: "account_id,ad_id,date" }
    );
}
```

**Adicionar Interface com campo date:**

```typescript
interface AdInsight {
  ad_id: string;
  ad_name: string;
  date: string; // Adicionar campo
  // ... outros campos
}
```

---

## Resultado Esperado

Após a correção:

1. Cada linha retornada pela API Meta será salva com sua data real (`date_start`)
2. Um período de 30 dias gerará ~30 registros por anúncio ativo
3. A query do frontend retornará os dados corretos
4. Os cards de criativos aparecerão na interface

---

## Seção Técnica

### Fluxo Correto da API Meta

A API Meta Ads com `time_increment=1` retorna:
```json
{
  "data": [
    {
      "ad_id": "123",
      "ad_name": "Meu Anúncio",
      "date_start": "2026-01-15",
      "date_stop": "2026-01-15",
      "spend": "50.00",
      "impressions": "1000"
    },
    {
      "ad_id": "123",
      "ad_name": "Meu Anúncio",
      "date_start": "2026-01-16",
      "date_stop": "2026-01-16",
      "spend": "45.00",
      "impressions": "950"
    }
  ]
}
```

O campo `date_start` indica a data específica de cada registro diário.

### Limpeza de Dados (Opcional)

Após aplicar a correção, pode ser necessário limpar os dados antigos com data incorreta:

```sql
DELETE FROM meta_ad_insights 
WHERE account_id = 'e45c96a6-19a3-4e95-9ddd-6f684dbe3d60'
AND date = '2025-12-31';
```

E então re-sincronizar via botão na interface.

