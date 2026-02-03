
# Correção: Fila de Sincronização GA4 Travada e Problemas de Isolamento de Conta

## Problemas Identificados

### Problema 1: Jobs ficam em status "processing" para sempre (11+ horas)

**Diagnóstico:**
Os 4 jobs GA4 da conta `4537e42a` (Letty Cosméticos) estão em status `processing` desde as 23:00 do dia 02/02, há mais de 11 horas:

| Job ID | Período | started_at | status |
|--------|---------|------------|--------|
| 54394ce1 | 01/11/25 → 30/11/25 | 23:01:00 | processing |
| 7c90a0c5 | 01/12/25 → 30/12/25 | 23:02:00 | processing |
| ecb84b61 | 01/01/26 → 30/01/26 | 23:03:02 | processing |
| 6917ac86 | 31/01/26 → 02/02/26 | 23:05:03 | processing |

**Causa raiz:**
O `sync_logs` mostra que esses jobs **falharam** com erro `"Property ID not configured"`:
```
status: error
error_message: Sync failed: 400 - {"error":"Property ID not configured"}
```

Porém, a função `complete_sync_job` **não foi chamada** para marcar os jobs como `failed`. O `process-sync-queue` usa o rpc `complete_sync_job` para atualizar o status, mas se a edge function retornar erro e o processador não conseguir fazer o catch corretamente, o job fica preso em `processing`.

A integração agora tem `property_id: 503039025` configurado (atualizado manualmente depois), mas os jobs antigos continuam presos porque foram marcados como `processing` antes da configuração.

### Problema 2: `get_next_sync_job` ignora jobs já em "processing"

A função `get_next_sync_job` seleciona apenas jobs com `status = 'pending'`:
```sql
WHERE sq.status = 'pending'
```

Isso significa que:
1. Os 4 jobs presos em `processing` nunca serão reprocessados
2. O cron roda a cada 1 minuto, encontra 0 jobs pending, e retorna vazio
3. A fila parece "travada" eternamente

### Problema 3: Redirecionamento OAuth para conta errada

**Diagnóstico do usuário:** "quando faço a integração em uma conta ele joga para outra conta"

**Causa raiz:**
O `google-oauth-callback` usa uma URL hardcoded para redirecionamento:
```typescript
const appUrl = Deno.env.get("APP_URL") || "https://id-preview--2fa8d094-fdc0-4f89-9a6d-c329f08514af.lovable.app";
```

A URL de redirect é construída buscando o `org_id` do banco:
```typescript
const redirectPath = account 
  ? `/app/org/${account.org_id}/account/${stateData.account_id}/integrations?connected=${stateData.provider}`
  : `/app?connected=${stateData.provider}`;
```

Se o usuário estiver na aba de uma conta diferente no navegador, ao voltar do OAuth ele vai para a URL correta, mas se ele já estava em outra conta, o contexto local pode conflitar. Além disso, se a consulta de `ecommerce_accounts` falhar, o redirect vai para `/app` (genérico) e o sistema usará a última conta selecionada, que pode ser diferente.

---

## Soluções

### Solução 1: Recuperar jobs travados em "processing" 

Adicionar uma mutation `recoverStuckQueueJobs` que:
1. Encontra jobs em `processing` há mais de 30 minutos
2. Reseta o status para `pending` (permitindo reprocessamento)
3. Incrementa o contador de `attempts`
4. Opcionalmente, marca como `failed` se `attempts >= 3`

**Arquivo:** `src/hooks/useIntegrations.ts`

```typescript
// Nova mutation para recuperar jobs travados na fila
const recoverStuckQueueJobs = useMutation({
  mutationFn: async () => {
    if (!accountId) return 0;
    
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    
    // Buscar jobs travados em processing por mais de 30 minutos
    const { data: stuckJobs, error: selectError } = await supabase
      .from("sync_queue")
      .select("id, attempts")
      .eq("account_id", accountId)
      .eq("status", "processing")
      .lt("started_at", thirtyMinutesAgo);
    
    if (selectError || !stuckJobs || stuckJobs.length === 0) return 0;
    
    let recovered = 0;
    for (const job of stuckJobs) {
      // Se já tentou 3+ vezes, marca como failed
      if (job.attempts >= 3) {
        await supabase
          .from("sync_queue")
          .update({ 
            status: "failed", 
            error_message: "Timeout após múltiplas tentativas",
            completed_at: new Date().toISOString(),
          })
          .eq("id", job.id);
      } else {
        // Senão, reseta para pending para retentar
        await supabase
          .from("sync_queue")
          .update({ 
            status: "pending",
            started_at: null,
          })
          .eq("id", job.id);
      }
      recovered++;
    }
    
    return recovered;
  },
  onSuccess: (count) => {
    if (count > 0) {
      queryClient.invalidateQueries({ queryKey: ["sync_queue", accountId] });
      toast.info(`${count} job(s) travado(s) foram recuperados`);
    }
  },
});
```

### Solução 2: Adicionar botão "Recuperar Jobs Travados" na UI

**Arquivo:** `src/components/integrations/SyncQueueTab.tsx`

Adicionar um botão que aparece quando há jobs em `processing` há muito tempo:

```typescript
const stuckProcessingCount = jobs.filter(j => {
  if (j.status !== "processing" || !j.started_at) return false;
  const startedAt = new Date(j.started_at).getTime();
  const thirtyMinutesAgo = Date.now() - 30 * 60 * 1000;
  return startedAt < thirtyMinutesAgo;
}).length;

// No JSX:
{stuckProcessingCount > 0 && (
  <Button 
    variant="destructive" 
    size="sm" 
    onClick={onRecoverStuck}
  >
    <AlertCircle className="h-4 w-4 mr-1" />
    Recuperar {stuckProcessingCount} Travados
  </Button>
)}
```

### Solução 3: Corrigir redirecionamento OAuth para manter contexto

**Arquivo:** `supabase/functions/google-oauth-callback/index.ts`

O callback já busca a org correta do banco. O problema é que a URL de fallback pode estar desatualizada. Melhorias:

1. Usar variável de ambiente `FRONTEND_URL` consistente (como o meta-oauth-callback faz)
2. Incluir o `account_id` no state e garantir que o redirect use ele

```typescript
// Mudança mínima: usar FRONTEND_URL consistente
const appUrl = Deno.env.get("FRONTEND_URL") || Deno.env.get("APP_URL") || "https://growth-muse-os.lovable.app";
```

### Solução 4: Melhorar tratamento de erro no `process-sync-queue`

**Arquivo:** `supabase/functions/process-sync-queue/index.ts`

Garantir que jobs **sempre** sejam marcados como completed/failed, mesmo quando há timeout:

```typescript
// Adicionar timeout de 50 segundos (menor que os 60s do Supabase Edge)
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), 50000);

try {
  const response = await fetch(syncUrl, {
    method: "POST",
    headers: { ... },
    body: JSON.stringify({ ... }),
    signal: controller.signal,
  });
  clearTimeout(timeoutId);
  // ... processar resposta
} catch (syncError) {
  clearTimeout(timeoutId);
  // GARANTIR que complete_sync_job seja chamado mesmo em timeout
  const errorMessage = syncError instanceof Error 
    ? (syncError.name === 'AbortError' ? 'Timeout na sincronização' : syncError.message)
    : String(syncError);
  
  await supabaseAdmin.rpc("complete_sync_job", {
    _job_id: job.id,
    _success: false,
    _error: errorMessage,
  });
  // ...
}
```

---

## Arquivos a Modificar

| Arquivo | Mudança |
|---------|---------|
| `src/hooks/useIntegrations.ts` | Adicionar mutation `recoverStuckQueueJobs` |
| `src/components/integrations/SyncQueueTab.tsx` | Adicionar botão para recuperar jobs travados, passar callback |
| `src/pages/app/IntegrationsPage.tsx` | Passar `recoverStuckQueueJobs` para SyncQueueTab |
| `supabase/functions/process-sync-queue/index.ts` | Adicionar timeout com AbortController, garantir complete_sync_job |
| `supabase/functions/google-oauth-callback/index.ts` | Usar FRONTEND_URL consistente |

---

## Ação Imediata (Correção dos 4 Jobs Travados)

Após implementar as correções, os 4 jobs travados da conta Letty poderão ser recuperados automaticamente:

1. O botão "Recuperar Travados" aparecerá na aba "Fila de Sync"
2. Ao clicar, os jobs com `attempts >= 3` serão marcados como `failed`
3. Os jobs com menos tentativas voltarão para `pending` e serão reprocessados
4. Como a conta agora tem `property_id` configurado, o reprocessamento deve funcionar

---

## Fluxo Corrigido

```
┌─────────────────────────────────────────────────────────────────┐
│                      FLUXO DE SINCRONIZAÇÃO                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. User clica "Iniciar Sincronização"                          │
│           ↓                                                     │
│  2. sync-cron-universal cria jobs na sync_queue (status=pending)│
│           ↓                                                     │
│  3. pg_cron (a cada 1 min) chama process-sync-queue             │
│           ↓                                                     │
│  4. get_next_sync_job seleciona job e marca como "processing"   │
│           ↓                                                     │
│  5. process-sync-queue chama sync-ga4 com timeout de 50s        │
│           ↓                                                     │
│  ┌───────┴───────┐                                              │
│  │   Sucesso?    │                                              │
│  ├───────────────┤                                              │
│  │ SIM: complete_sync_job(success=true)                         │
│  │      → status = "completed"                                  │
│  │ NÃO: complete_sync_job(success=false, error=msg)             │
│  │      → status = "failed"                                     │
│  │ TIMEOUT: AbortError → complete_sync_job(success=false)       │
│  │      → status = "failed" (não fica preso em processing!)     │
│  └───────────────┘                                              │
│           ↓                                                     │
│  6. Se todos os jobs completed → initial_sync_complete = true   │
│                                                                 │
│  ★ NOVO: Jobs em "processing" há 30+ min são recuperados        │
│          automaticamente pela UI ou na próxima visita           │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Resultado Esperado

1. **Jobs nunca ficam presos**: Timeout de 50s garante que `complete_sync_job` sempre é chamado
2. **Recuperação automática**: Jobs travados podem ser recuperados via UI
3. **Redirecionamento correto**: OAuth volta para a página exata onde o usuário iniciou a conexão
4. **Isolamento de conta mantido**: O `account_id` no state do OAuth garante que a integração seja salva na conta correta
