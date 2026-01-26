

## Plano: Otimizar sync-ga4 para Evitar "CPU Time Exceeded"

### Diagnóstico

O erro **"WORKER_LIMIT" / "CPU Time exceeded"** ocorre porque a Edge Function está:

1. Processando 3 APIs em paralelo (main + regional + product)
2. Executando **upserts individuais** em loop para cada registro
3. Com períodos grandes (90 dias de backfill), gera milhares de registros

O limite de CPU time em Edge Functions é muito baixo (~50ms), e o código atual faz operações O(n) para cada registro.

---

### Solução: Batch Upserts

Substituir upserts individuais por **upserts em batch** usando arrays de registros.

---

### Mudanças Técnicas

**Arquivo**: `supabase/functions/sync-ga4/index.ts`

#### 1. Batch upsert para kpi_daily (linhas 515-548)

**Antes**:
```typescript
for (const [date, data] of Object.entries(dailyData)) {
  const { error: upsertError } = await supabase
    .from("kpi_daily")
    .upsert({ ... }, { onConflict: "account_id,date" });
  if (!upsertError) recordsSynced++;
}
```

**Depois**:
```typescript
// Prepare all records first
const kpiDailyRecords = Object.entries(dailyData).map(([date, data]) => {
  const bounceRate = data.bounce_rate_count > 0 
    ? (data.bounce_rate_sum / data.bounce_rate_count) * 100 : 0;
  const avgSessionDuration = data.avg_session_duration_count > 0
    ? data.avg_session_duration_sum / data.avg_session_duration_count : 0;
  return {
    account_id, date,
    sessions: data.sessions, users: data.users, new_users: data.new_users,
    bounce_rate: bounceRate, avg_session_duration: avgSessionDuration,
    sessions_facebook: data.sessions_facebook, sessions_google: data.sessions_google,
    sessions_organic: data.sessions_organic, sessions_direct: data.sessions_direct,
    sessions_tiktok: data.sessions_tiktok, view_page: data.view_page,
    add_to_cart: data.add_to_cart, initiate_checkout: data.initiate_checkout,
    purchase: data.purchase,
  };
});

// Batch upsert in chunks of 100
for (let i = 0; i < kpiDailyRecords.length; i += 100) {
  const chunk = kpiDailyRecords.slice(i, i + 100);
  const { error } = await supabase
    .from("kpi_daily")
    .upsert(chunk, { onConflict: "account_id,date" });
  if (!error) recordsSynced += chunk.length;
}
```

#### 2. Batch upsert para kpi_daily_by_region (linhas 550-572)

**Depois**:
```typescript
const regionalRecords: any[] = [];
for (const [date, regions] of Object.entries(regionalDailyData)) {
  for (const [region, data] of Object.entries(regions)) {
    regionalRecords.push({
      account_id, date, region, country: "BR",
      sessions: data.sessions, users: data.users, new_users: data.new_users,
      page_views: data.page_views, add_to_cart: data.add_to_cart,
      initiate_checkout: data.initiate_checkout,
    });
  }
}

for (let i = 0; i < regionalRecords.length; i += 100) {
  const chunk = regionalRecords.slice(i, i + 100);
  const { error } = await supabase
    .from("kpi_daily_by_region")
    .upsert(chunk, { onConflict: "account_id,date,region" });
  if (!error) regionalRecordsSynced += chunk.length;
}
```

#### 3. Batch upsert para kpi_daily_by_product (linhas 626-648)

**Depois**:
```typescript
const productRecords: any[] = [];
for (const [date, products] of Object.entries(productDailyData)) {
  for (const [itemId, data] of Object.entries(products)) {
    productRecords.push({
      account_id, date, item_id: itemId,
      item_name: data.item_name, item_category: data.item_category,
      view_item: data.view_item, add_to_cart: data.add_to_cart,
      begin_checkout: data.begin_checkout, purchase: data.purchase,
      revenue: data.revenue,
    });
  }
}

for (let i = 0; i < productRecords.length; i += 100) {
  const chunk = productRecords.slice(i, i + 100);
  const { error } = await supabase
    .from("kpi_daily_by_product")
    .upsert(chunk, { onConflict: "account_id,date,item_id" });
  if (!error) productRecordsSynced += chunk.length;
}
```

---

### Otimização Adicional: Reduzir Chunk Size do Backfill

**Arquivo**: `supabase/functions/sync-cron-universal/index.ts`

Reduzir o chunk size do GA4 de 90 dias para **30 dias** para diminuir a quantidade de dados processados por invocação.

---

### Resumo das Mudanças

| Aspecto | Antes | Depois |
|---------|-------|--------|
| Upserts kpi_daily | 1 query por registro | 1 query por 100 registros |
| Upserts kpi_daily_by_region | 1 query por registro | 1 query por 100 registros |
| Upserts kpi_daily_by_product | 1 query por registro | 1 query por 100 registros |
| GA4 chunk size (backfill) | 90 dias | 30 dias |

---

### Resultado Esperado

- Redução de **90%+ no número de queries** ao banco
- Menor consumo de CPU time
- Syncs GA4 devem completar sem erro "WORKER_LIMIT"

---

### Arquivos a Modificar

| Arquivo | Tipo |
|---------|------|
| `supabase/functions/sync-ga4/index.ts` | Modificar |
| `supabase/functions/sync-cron-universal/index.ts` | Modificar (chunk size) |

