
## Diagnostico e Plano de Otimizacao de Custos - Edge Functions

### O Problema

O Cloud balance esgotou porque o sistema esta fazendo **invocacoes demais** de Edge Functions. Os dados comprovam:

| Metrica (ultimos 7 dias) | Valor |
|---|---|
| Invocacoes CRON | **6.212** |
| Invocacoes por dia (pico) | **1.288/dia** |
| Integracoes ativas | **26** |
| Tempo total de execucao | **~50 horas** de CPU |

### Causa Raiz: Arquitetura "Fan-Out" do Cron

O `sync-cron-universal` e chamado a cada minuto pelo pg_cron. Para cada execucao:

1. Ele carrega TODAS as 26 integracoes conectadas
2. Para cada integracao elegivel, chama OUTRA Edge Function (sync-wbuy, sync-ga4, etc.) via HTTP
3. Isso gera **1 invocacao do cron + N invocacoes de sync** por ciclo

Resultado: **1 chamada do cron vira 5-10 chamadas** quando varias integracoes precisam sincronizar.

Mesmo com a frequencia configurada em 60 min, o cron roda a cada 1 min para verificar -- e cada verificacao ja e uma invocacao paga. Alem disso, no incremental sync ele chama as funcoes de sync diretamente (linhas 456-472), o que duplica os custos.

### Plano de Otimizacao (3 acoes)

---

### Acao 1: Reduzir frequencia do pg_cron de 1 min para 15 min

O cron roda a cada 1 min, mas a frequencia minima de sync e 15 min. Ou seja, **14 de cada 15 execucoes sao desperdicadas** -- o cron executa, itera 26 integracoes, faz skip em todas, e descarta.

Mudar o cron para rodar a cada 15 min economiza ~93% das invocacoes do orquestrador.

**Impacto**: De ~1.440 invocacoes/dia do cron para ~96/dia.

**Implementacao**: Alterar o schedule do pg_cron job de `* * * * *` para `*/15 * * * *` via SQL migration.

---

### Acao 2: Usar sync via fila (queue) em vez de chamadas diretas no incremental

Atualmente o cron faz chamadas HTTP diretas para cada sync function (fan-out). Isso significa que o `sync-cron-universal` fica **esperando** cada funcao terminar, acumulando tempo de execucao e custos.

A solucao e mudar o modo incremental para APENAS enfileirar jobs na `sync_queue` em vez de chamar as funcoes diretamente. O `process-sync-queue` (que ja existe e roda no cron de 1 min) processa um job por vez.

**Beneficios**:
- O cron-universal executa em <2 segundos (apenas insere na fila)
- Cada sync roda uma unica vez (sem duplicacao)
- Falhas sao recuperaveis automaticamente

**Implementacao**: Refatorar o bloco "INCREMENTAL MODE" (linhas 404-541) para fazer `INSERT INTO sync_queue` em vez de `fetch(syncUrl)`.

---

### Acao 3: Aumentar a frequencia padrao de 60 min para 120 min (2h)

Quase todas as 26 integracoes estao configuradas com `auto_sync_frequency = 60`. Para e-commerce, dados de 2h atras sao perfeitamente aceitaveis para dashboards analiticos.

Mudar o padrao para 120 min corta o numero de syncs pela metade.

**Impacto**: De ~624 syncs/dia para ~312 syncs/dia.

**Implementacao**: 
- Alterar o default na coluna `auto_sync_frequency` de 60 para 120
- Atualizar integracoes existentes com `UPDATE account_integrations SET auto_sync_frequency = 120 WHERE auto_sync_frequency = 60`

---

### Tambem: Mover process-sync-queue para a cada 5 min

O `process-sync-queue` tambem roda a cada 1 min e na maioria das vezes nao tem nada na fila. Mudar para a cada 5 min reduz invocacoes sem impacto perceptivel.

---

### Projecao de Economia

| Cenario | Invocacoes/dia (estimativa) |
|---|---|
| Atual | ~900-1.300 |
| Apos otimizacoes | ~150-200 |
| **Reducao** | **~80-85%** |

---

### Detalhes Tecnicos

**Migration SQL**:
```text
-- 1. Alterar cron de 1min para 15min
SELECT cron.alter_job(
  (SELECT jobid FROM cron.job WHERE jobname = 'sync-cron-universal'),
  schedule := '*/15 * * * *'
);

-- 2. Alterar process-sync-queue de 1min para 5min  
SELECT cron.alter_job(
  (SELECT jobid FROM cron.job WHERE jobname = 'process-sync-queue'),
  schedule := '*/5 * * * *'
);

-- 3. Aumentar frequencia padrao para 2h
UPDATE account_integrations 
SET auto_sync_frequency = 120 
WHERE auto_sync_frequency = 60;

ALTER TABLE account_integrations 
ALTER COLUMN auto_sync_frequency SET DEFAULT 120;
```

**sync-cron-universal/index.ts - Refatoracao do Incremental (Acao 2)**:
Substituir o bloco de chamada HTTP direta (linhas 454-509) por um simples INSERT na sync_queue:

```text
// ANTES: chamada HTTP direta (custosa)
const response = await fetch(syncUrl, { ... });

// DEPOIS: enfileirar na sync_queue (barato)
await supabaseAdmin.from("sync_queue").insert({
  account_id,
  provider,
  date_from: dateFrom,
  date_to: dateTo,
  status: "pending",
  priority: 1,
});
```

**AutoSyncFrequencySelector.tsx**:
Adicionar opcao de 120 min e atualizar o padrao visual.
