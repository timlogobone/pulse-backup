
## Plano: Simplificar Fluxo de Sincronização de Integrações

### Problema Atual

O fluxo de sincronização está confuso:
1. Ao configurar, o usuário define o período histórico E isso já dispara a primeira sync
2. Não há separação clara entre "Primeira Sincronização" e "Syncs Incrementais"
3. O botão "Refazer histórico" existe mas sua relação com o fluxo inicial não está clara
4. Os syncs automáticos ESTÃO funcionando (a cada ~30 min), mas a API Wbuy pode ter delay na indexação

### Investigação: Por que os novos pedidos não aparecem?

Analisando os logs:
- Wbuy syncs automáticos a cada ~30 minutos: 20:45, 21:15, 21:45, 22:15, 22:45
- Cada sync retorna apenas 2 registros
- O último pedido sincronizado: 18:41 (capturado no sync de 21:45)
- Pedidos posteriores (após 15:41 da tela) podem estar com status ainda não finalizado

**Hipótese**: A API Wbuy pode ter delay na disponibilização de pedidos recém-criados, ou os pedidos mais novos ainda estão em status que não são capturados.

---

### Solução Proposta: UX Mais Clara com 3 Estados

#### 1. Estado "Não Conectado" → Botão "Conectar"
- Abre dialog de credenciais
- Usuário informa API User + Password
- **Salva credenciais e configura período histórico**
- Não dispara sync ainda

#### 2. Estado "Conectado (Pendente)" → Botão "Iniciar Primeira Sincronização"
- Novo estado intermediário após conectar credenciais
- Mostra card amarelo: "Aguardando primeira sincronização"
- Botão primário: **"Sincronizar Histórico"**
- Ao clicar: cria jobs na fila para todo o período configurado

#### 3. Estado "Conectado (Sincronizado)" → Botões "Sync Manual" + "Refazer Histórico"
- Histórico completo (`initial_sync_complete = true`)
- Syncs incrementais automáticos conforme frequência configurada
- Botão **"Sync Manual"**: atualiza últimos N dias
- Botão **"Refazer Histórico"**: reprocessa todo o período (já existe)

---

### Mudanças Técnicas

#### 1. Novo campo `credentials_saved` no estado

Diferenciar:
- `status = "pending"`: Não conectado
- `status = "connected" + initial_sync_complete = false + credentials_saved = true`: Aguardando primeira sync
- `status = "connected" + initial_sync_complete = true`: Totalmente sincronizado

**Alternativa sem novo campo**: Usar `sync_from_date` como indicador:
- Se `sync_from_date` existe mas `initial_sync_complete = false` → aguardando primeira sync

#### 2. Modificar `WbuyConfigDialog.tsx`

**Antes**: Ao salvar, define `status: "connected"` e dispara backfill

**Depois**: Ao salvar credenciais:
```typescript
await upsertIntegration.mutateAsync({
  provider: "wbuy",
  status: "connected",
  // ...outras configs
  // NÃO dispara backfill aqui - apenas salva
});
```

Remover o trigger automático de `sync-cron-universal` no `upsertIntegration`.

#### 3. Modificar `IntegrationCard.tsx`

Adicionar novo estado visual:

```typescript
// Estado: credenciais OK, mas histórico não iniciado
const awaitingFirstSync = isConnected && 
  !initialSyncComplete && 
  pendingJobs === 0 && 
  !hasBackfillInProgress &&
  integration?.sync_from_date; // tem data configurada

{awaitingFirstSync && (
  <div className="mb-3 p-3 rounded-lg bg-amber-50 border border-amber-200">
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium text-amber-800">
        Pronto para sincronizar
      </span>
      <Button size="sm" onClick={onStartFirstSync}>
        Iniciar Primeira Sincronização
      </Button>
    </div>
    <p className="text-xs text-amber-600 mt-1">
      Período configurado: {sync_from_date} até hoje
    </p>
  </div>
)}
```

#### 4. Nova função `startFirstSync` em `useIntegrations.ts`

```typescript
const startFirstSync = useMutation({
  mutationFn: async (provider: IntegrationProvider) => {
    // Dispara o backfill agora
    await supabase.functions.invoke('sync-cron-universal', {
      body: { mode: 'backfill', accountId: accountId }
    });
  },
  onSuccess: () => {
    toast.success("Sincronização iniciada! Acompanhe o progresso na aba Fila.");
    queryClient.invalidateQueries({ queryKey: ["sync_queue", accountId] });
  }
});
```

#### 5. Atualizar labels e tooltips

| Botão | Texto Atual | Texto Proposto |
|-------|-------------|----------------|
| Sync (ícone) | - | "Atualizar (últimos X dias)" |
| History (ícone) | "Refazer histórico completo (13 meses)" | "Reimportar todo o histórico" |
| - | - | "Iniciar Primeira Sincronização" (novo) |

---

### Fluxo Visual Final

```text
┌─────────────────────────────────────────────────────────────────┐
│  Estado 1: NÃO CONECTADO                                        │
│  [Conectar] → Abre dialog de credenciais                        │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Estado 2: AGUARDANDO PRIMEIRA SYNC                             │
│  ⚠️ Pronto para sincronizar                                     │
│  Período: 01/01/2025 até hoje                                   │
│  [Configurar] [Iniciar Primeira Sincronização]                  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Estado 3: IMPORTANDO HISTÓRICO                                 │
│  📊 Importando histórico: 45% (23/50 jobs)                      │
│  Tempo restante: ~15 min                                        │
│  [Configurar] [Cancelar]                                        │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  Estado 4: SINCRONIZADO                                         │
│  ✅ Histórico completo • Atualização a cada 15 min              │
│  Manual: há 5 min • Automático: há 12 min                       │
│  [Configurar] [🔄 Sync] [📜 Refazer Histórico] [🔌 Desconectar] │
└─────────────────────────────────────────────────────────────────┘
```

---

### Arquivos a Modificar

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| `src/hooks/useIntegrations.ts` | Modificar | Remover auto-trigger no upsert, adicionar `startFirstSync` |
| `src/components/integrations/IntegrationCard.tsx` | Modificar | Adicionar estado "aguardando primeira sync" |
| `src/components/integrations/WbuyConfigDialog.tsx` | Modificar | Remover trigger automático após salvar |
| `src/components/integrations/GA4ConfigDialog.tsx` | Modificar | Mesma lógica |
| `src/components/integrations/GoogleAdsConfigDialog.tsx` | Modificar | Mesma lógica |
| `src/components/integrations/MetaAdsConfigDialog.tsx` | Modificar | Mesma lógica |
| `src/pages/app/IntegrationsPage.tsx` | Modificar | Passar nova prop `onStartFirstSync` |

---

### Resultado Esperado

1. **Fluxo mais claro**: Separação entre "configurar credenciais" e "iniciar sync"
2. **Controle explícito**: Usuário decide quando iniciar a importação
3. **Transparência**: Estados visuais claros para cada etapa
4. **Mantém funcionalidade**: "Refazer histórico" continua disponível para reimportações

---

### Sobre os Pedidos Não Aparecendo

O sync automático ESTÁ funcionando (logs confirmam). O problema pode ser:

1. **Delay da API Wbuy**: Pedidos recém-criados podem levar alguns minutos para aparecer na API
2. **Sync incremental de 1 dia**: A config atual busca apenas "último dia" - se um pedido foi feito agora (16h) e o sync rodou às 15:45, ele não será capturado até o próximo sync
3. **Horário de corte**: O sync usa datas (não timestamps), então pedidos de "hoje" podem estar sendo buscados corretamente

**Recomendação adicional**: Aumentar o `incremental_sync_days` de 1 para 3 para garantir que pedidos com delay de indexação sejam capturados.
