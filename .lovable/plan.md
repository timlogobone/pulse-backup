
# Plano de Melhoria: Sistema de Mapeamento de Canais GA4

## Problemas Identificados

### Problema 1: UTMs Descobertas Acumulam Infinitamente
A tabela `utm_discovered` recebe upserts a cada sincronização do GA4 (linhas 715-737 do `sync-ga4/index.ts`), mas:
- A contagem de sessões (`sessions_count`) é **substituída** a cada sync, não acumulada
- UTMs já mapeadas continuam aparecendo na lista de "descobertas"
- Não há diferenciação visual clara entre UTMs mapeadas e não mapeadas

### Problema 2: Preview das Regras Mostra TODAS as UTMs
No `ChannelMappingCard.tsx`, a função `getMatchingUtms` filtra UTMs que correspondem ao padrão da regra, mas:
- Mostra tanto UTMs já atribuídas quanto não atribuídas
- Não há opção de filtrar apenas UTMs **não atribuídas**
- Isso confunde o usuário sobre o impacto real da regra

### Problema 3: Regras de Mapeamento Fragmentadas
O sistema tem regras criadas manualmente sem consolidação:
- Múltiplas regras para o mesmo canal (ex: 3 regras para "facebook")
- Padrões duplicados ou sobrepostos
- Difícil visualizar cobertura total

### Problema 4: Relatórios Não Refletem Canais Corretamente
O `kpi_daily` só tem colunas fixas para canais específicos (`sessions_facebook`, `sessions_google`, etc.):
- Canais como "social", "whatsapp", "email" só são populados pela **categoria**
- Canais como "ig_shopping", "influencer" não têm coluna dedicada
- Regras de mapeamento atualizadas não recalculam dados históricos

---

## Soluções Propostas

### Solução 1: Separar UTMs Mapeadas de Não Mapeadas

**Arquivo:** `src/components/integrations/UtmDiscoveredTable.tsx`

Adicionar filtro de status com 3 opções:
1. "Todas" - mostra tudo
2. "Não mapeadas" - apenas `assigned_channel = null` ou `other`
3. "Mapeadas" - apenas com canal atribuído

```typescript
// Novo estado para filtro
const [statusFilter, setStatusFilter] = useState<"all" | "unmapped" | "mapped">("unmapped");

// Filtro aplicado
const filteredByStatus = filteredData.filter(row => {
  if (statusFilter === "all") return true;
  const isMapped = row.assigned_channel && row.assigned_channel !== "other";
  return statusFilter === "mapped" ? isMapped : !isMapped;
});
```

**UI:** Adicionar ToggleGroup antes da tabela:
```
[Não Mapeadas (5)] [Mapeadas (23)] [Todas (28)]
```

### Solução 2: Filtro de UTMs Não Atribuídas no Preview das Regras

**Arquivo:** `src/components/integrations/ChannelMappingCard.tsx`

Modificar o preview para mostrar APENAS UTMs que:
1. Correspondem ao padrão da regra
2. Ainda NÃO têm canal atribuído (ou têm `other`)

```typescript
const unmappedMatchingUtms = matchingUtms.filter(
  utm => !utm.assigned_channel || utm.assigned_channel === "other"
);

// E mostrar contador separado
{matchingUtms.length > 0 && (
  <Badge variant="secondary" className="ml-2 text-xs">
    {unmappedMatchingUtms.length} não atribuídas / {matchingUtms.length} total
  </Badge>
)}
```

Adicionar toggle no preview para alternar entre:
- "Apenas não atribuídas" (padrão)
- "Todas que correspondem"

### Solução 3: Consolidador de Regras

**Novo Arquivo:** `src/components/integrations/RuleConsolidator.tsx`

Criar ferramenta para analisar e consolidar regras fragmentadas:

```
┌────────────────────────────────────────────────────────────────┐
│  Analisar Regras                                               │
├────────────────────────────────────────────────────────────────┤
│                                                                │
│  ⚠️ Detectamos 3 regras para "Facebook" que podem ser         │
│     consolidadas em 1 regra:                                   │
│                                                                │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Regra #1: utm_source contém "instagram_ads"              │  │
│  │ Regra #8: utm_source contém "ig"                         │  │
│  │ Regra #10: utm_source contém "ads, ades"                 │  │
│  │                                                          │  │
│  │ → Sugestão: Consolidar em:                               │  │
│  │   utm_source: instagram_ads, ig, ads, ades               │  │
│  │   utm_medium: cpc, paid, pago, instagram_ads             │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                │
│  [Aplicar Consolidação]   [Ignorar]                            │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

### Solução 4: Re-Classificação em Lote

**Novo Endpoint:** Quando regras são salvas, oferecer opção de re-classificar UTMs descobertas:

**Arquivo:** `src/hooks/useIntegrations.ts`

```typescript
// Nova mutation para re-classificar UTMs após salvar regra
const reclassifyUtms = useMutation({
  mutationFn: async () => {
    const { data: mappings } = await supabase
      .from("utm_channel_mappings")
      .select("*")
      .eq("account_id", accountId)
      .eq("is_active", true)
      .order("priority", { ascending: false });

    const { data: utms } = await supabase
      .from("utm_discovered")
      .select("*")
      .eq("account_id", accountId);

    // Re-classificar cada UTM baseado nas regras atuais
    for (const utm of utms || []) {
      const newChannel = classifyChannelLocally(utm.utm_source, utm.utm_medium, mappings || []);
      await supabase
        .from("utm_discovered")
        .update({ assigned_channel: newChannel })
        .eq("id", utm.id);
    }
  },
});
```

### Solução 5: Melhoria na UI da Tabela de UTMs Descobertas

**Arquivo:** `src/components/integrations/UtmDiscoveredTable.tsx`

Adicionar:
1. Coluna de "Ações" com botão "Aplicar Regra"
2. Checkbox para seleção múltipla
3. Botão "Criar Regra para Selecionados"
4. Ordenação por diferentes colunas (sessões, canal, data)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  [ ] utm_source        utm_medium       Sessões    Canal         Ações     │
├─────────────────────────────────────────────────────────────────────────────┤
│  [x] instagram_ads     cpc              5.425      📘 Facebook   ✓ Mapeado │
│  [ ] (not set)         (not set)        2.040      ❓ Outros     [+ Regra] │
│  [ ] l.instagram.com   referral         1.509      🔗 Referral   ✓ Mapeado │
│  [x] ig                Instagram_Feed   444        ❓ Outros     [+ Regra] │
│  [x] rptn              whatsapp         233        ❓ Outros     [+ Regra] │
├─────────────────────────────────────────────────────────────────────────────┤
│  [2 selecionados]  [Criar Regra para Selecionados ▼]                        │
│                    ├─ WhatsApp (rptn)                                       │
│                    └─ Social (ig)                                           │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Solução 6: Melhorar Sincronização de Canais nos Relatórios

**Problema identificado:** O `sync-ga4` classifica sessões apenas em colunas fixas no `kpi_daily`:

```typescript
// sync-ga4 linha 490-512:
if (channelName === "facebook") dailyData[...].sessions_facebook += sessions;
else if (channelName === "google") dailyData[...].sessions_google += sessions;
// ... apenas 5 canais hardcoded
```

Canais como `ig_shopping`, `influencer`, etc. caem em "Outros".

**Opção A (Curto Prazo):** Mapear mais canais para categorias existentes:
```typescript
// Em sync-ga4, expandir mapeamento:
const channelToColumn: Record<string, string> = {
  facebook: "sessions_facebook",
  google: "sessions_google",
  tiktok: "sessions_tiktok",
  ig_shopping: "sessions_facebook", // IG Shopping → Facebook
  influencer: "sessions_social",    // Influencer → Social
  // ...
};
```

**Opção B (Médio Prazo):** Criar tabela `kpi_daily_by_channel` mais flexível:
```sql
CREATE TABLE kpi_daily_by_channel (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES ecommerce_accounts(id),
  date DATE NOT NULL,
  channel TEXT NOT NULL,
  category TEXT NOT NULL,
  sessions INTEGER DEFAULT 0,
  UNIQUE(account_id, date, channel)
);
```

---

## Arquivos a Modificar

| Arquivo | Mudança |
|---------|---------|
| `src/components/integrations/UtmDiscoveredTable.tsx` | Adicionar filtro de status (mapeado/não mapeado), seleção múltipla |
| `src/components/integrations/ChannelMappingCard.tsx` | Filtrar preview para mostrar apenas UTMs não atribuídas |
| `src/components/integrations/UtmMappingSection.tsx` | Adicionar botão "Reclassificar UTMs" e consolidador de regras |
| `src/hooks/useIntegrations.ts` | Adicionar mutation `reclassifyUtms` |
| `supabase/functions/sync-ga4/index.ts` | Expandir mapeamento de canais para colunas de sessão |

---

## Fluxo de Trabalho Melhorado

```text
1. DESCOBERTA
   ┌──────────────────────────────────────────────────────┐
   │ sync-ga4 sincroniza e descobre UTMs                  │
   │ utm_discovered recebe upsert                         │
   │ assigned_channel é calculado na hora                 │
   └──────────────────────────────────────────────────────┘
                           ↓
2. TRIAGEM (novo!)
   ┌──────────────────────────────────────────────────────┐
   │ UI mostra aba "Não Mapeadas" por padrão              │
   │ Usuário vê apenas o que precisa de atenção           │
   │ Contador "5 não mapeados" aparece no badge           │
   └──────────────────────────────────────────────────────┘
                           ↓
3. CRIAÇÃO DE REGRA
   ┌──────────────────────────────────────────────────────┐
   │ Usuário seleciona UTMs não mapeadas                  │
   │ Clica "Criar Regra" → abre card com padrões sugeridos│
   │ Salva regra                                          │
   └──────────────────────────────────────────────────────┘
                           ↓
4. RE-CLASSIFICAÇÃO (novo!)
   ┌──────────────────────────────────────────────────────┐
   │ Ao salvar regra, aparece modal:                      │
   │ "Deseja re-classificar 5 UTMs com a nova regra?"     │
   │ [Sim] atualiza assigned_channel imediatamente        │
   └──────────────────────────────────────────────────────┘
                           ↓
5. VALIDAÇÃO
   ┌──────────────────────────────────────────────────────┐
   │ Preview da regra mostra apenas UTMs NÃO atribuídas   │
   │ Usuário confirma que a regra captura o esperado      │
   │ Badge de "não mapeados" diminui para 0               │
   └──────────────────────────────────────────────────────┘
                           ↓
6. RELATÓRIOS (próxima sync)
   ┌──────────────────────────────────────────────────────┐
   │ sync-ga4 usa regras atualizadas                      │
   │ kpi_daily recebe sessões nos canais corretos         │
   │ Gráficos de distribuição refletem dados atualizados  │
   └──────────────────────────────────────────────────────┘
```

---

## Prioridade de Implementação

| Prioridade | Tarefa | Impacto |
|------------|--------|---------|
| 1 | Filtro mapeado/não mapeado na tabela UTM | Organiza a visualização imediatamente |
| 2 | Filtro no preview das regras | Evita confusão sobre impacto da regra |
| 3 | Reclassificação ao salvar regra | UTMs são atualizadas sem re-sync |
| 4 | Expandir mapeamento no sync-ga4 | Relatórios refletem mais canais |
| 5 | Consolidador de regras | Reduz fragmentação |

---

## Resultado Esperado

1. **Tabela organizada**: Usuário vê por padrão apenas UTMs que precisam de ação
2. **Preview preciso**: Ao editar regra, vê apenas UTMs que serão NOVAS capturas
3. **Classificação instantânea**: Ao salvar regra, UTMs já existentes são reclassificadas
4. **Relatórios corretos**: Distribuição de canais reflete mapeamentos configurados
5. **Menos fragmentação**: Ferramenta sugere consolidação de regras similares
