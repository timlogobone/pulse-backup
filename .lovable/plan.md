
## Plano: Redesign do Mapeamento de Canais GA4

### Problemas Identificados

1. **Interface confusa**: A tabela atual tem campos muito pequenos e o conceito de "prioridade" não é intuitivo
2. **Canais faltando**: Não existe TikTok, Pinterest, IG Shopping, Linktree, etc.
3. **Falta "Categoria de Agregação"**: Não há como definir que um canal vai para "Mídia Paga" vs "Orgânico" vs "Direto"
4. **Falta descoberta automática de UTMs**: O usuário precisa saber quais UTMs existem na conta antes de mapear

---

### Solução Proposta

Criar um sistema de mapeamento em 2 partes:

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                      MAPEAMENTO DE CANAIS GA4                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  📊 UTMs Descobertas (após sync)                                    │   │
│  │  Lista todas as combinações de utm_source/utm_medium encontradas    │   │
│  │  Mostra sessões por combinação e canal atual atribuído              │   │
│  │  Ação rápida: "Criar regra para este UTM"                           │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  ⚙️ Regras de Mapeamento                                            │   │
│  │  Canal: [Facebook Ads ▼]       Categoria: [Mídia Paga ▼]            │   │
│  │  utm_source contém: [fb, facebook, instagram, meta]                  │   │
│  │  utm_medium contém: [cpc, paid, pago, ads]                           │   │
│  │  [Ativo ✓]                                          [Salvar] [Excluir]│   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

### 1. Alteração no Banco de Dados

#### Nova tabela: `utm_discovered`
Armazena UTMs descobertas durante o sync do GA4.

```sql
CREATE TABLE public.utm_discovered (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES ecommerce_accounts(id) ON DELETE CASCADE,
  utm_source TEXT,
  utm_medium TEXT,
  sessions_count BIGINT DEFAULT 0,
  first_seen_at DATE,
  last_seen_at DATE,
  assigned_channel TEXT, -- Canal atualmente atribuído
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(account_id, utm_source, utm_medium)
);
```

#### Alterar tabela: `utm_channel_mappings`
Adicionar campo `category` para agrupar canais em categorias de soma.

```sql
ALTER TABLE public.utm_channel_mappings 
ADD COLUMN category TEXT DEFAULT 'media'; -- 'media', 'organic', 'direct', 'referral', 'other'
```

---

### 2. Lista Expandida de Canais

Atualizar `CHANNEL_OPTIONS` no `GA4ConfigDialog.tsx`:

| Canal | Value | Categoria Padrão |
|-------|-------|------------------|
| Facebook / Instagram Ads | `facebook` | Mídia Paga |
| Google Ads | `google` | Mídia Paga |
| TikTok Ads | `tiktok` | Mídia Paga |
| Pinterest Ads | `pinterest` | Mídia Paga |
| LinkedIn Ads | `linkedin` | Mídia Paga |
| IG Shopping | `ig_shopping` | Mídia Paga |
| Influenciadores | `influencer` | Mídia Paga |
| E-mail Marketing | `email` | Próprio |
| Grupo VIP (WhatsApp/Telegram) | `vip_group` | Próprio |
| Orgânico (SEO) | `organic` | Orgânico |
| Direto | `direct` | Direto |
| Referência (Linktree, Blogs) | `referral` | Referência |
| Afiliados | `affiliate` | Referência |
| SMS | `sms` | Próprio |
| Push Notification | `push` | Próprio |
| Outros | `other` | Outros |

---

### 3. Categorias de Agregação

Nova constante `CHANNEL_CATEGORIES`:

```typescript
export const CHANNEL_CATEGORIES = [
  { value: "media", label: "Mídia Paga", description: "Sessões contam para métricas de mídia (CPS, ROAS)" },
  { value: "organic", label: "Orgânico", description: "SEO e tráfego natural de buscadores" },
  { value: "direct", label: "Direto", description: "Acesso direto ao site" },
  { value: "referral", label: "Referência", description: "Links de outros sites, Linktree, blogs" },
  { value: "owned", label: "Próprio", description: "E-mail, WhatsApp, SMS, push" },
  { value: "other", label: "Outros", description: "Tráfego não classificado" },
] as const;
```

Isso permite calcular:
- **Sessões Mídia Paga** = Soma de canais com category = "media"
- **Sessões Orgânico** = Soma de canais com category = "organic"

---

### 4. Modificar Edge Function `sync-ga4`

Durante o sync, salvar UTMs únicas descobertas na nova tabela:

```typescript
// Dentro do processamento de rows do GA4
const utmCombinations = new Map<string, { sessions: number, source: string, medium: string }>();

for (const row of data.rows) {
  const source = row.dimensionValues[1].value || "(not set)";
  const medium = row.dimensionValues[2].value || "(not set)";
  const sessions = parseInt(row.metricValues[0].value) || 0;
  const key = `${source}|${medium}`;
  
  if (!utmCombinations.has(key)) {
    utmCombinations.set(key, { sessions: 0, source, medium });
  }
  utmCombinations.get(key)!.sessions += sessions;
}

// Upsert discovered UTMs
for (const [key, data] of utmCombinations) {
  await supabaseClient
    .from("utm_discovered")
    .upsert({
      account_id: accountId,
      utm_source: data.source,
      utm_medium: data.medium,
      sessions_count: data.sessions,
      last_seen_at: endDate,
      assigned_channel: classifyChannel(data.source, data.medium, utmMappings)
    }, { onConflict: "account_id,utm_source,utm_medium" });
}
```

---

### 5. Redesign da Interface

#### Nova estrutura de abas no GA4ConfigDialog:

| Aba | Conteúdo |
|-----|----------|
| **Conexão** | Property ID, período de sync, frequência (já existe) |
| **UTMs Descobertas** | NOVA - Lista UTMs encontradas no sync |
| **Regras de Mapeamento** | Redesign - Cards expansíveis em vez de tabela |

#### Aba "UTMs Descobertas":

- Tabela mostrando todas as combinações `utm_source` + `utm_medium` encontradas
- Colunas: Source, Medium, Sessões (últimos 30d), Canal Atual, Ações
- Ordenado por sessões (maior primeiro)
- Botão "Criar Regra" para adicionar mapeamento rápido
- Badge colorido mostrando o canal atual atribuído

#### Aba "Regras de Mapeamento":

Substituir tabela por cards expansíveis mais legíveis:

```text
┌────────────────────────────────────────────────────────────────┐
│ 📱 Facebook / Instagram Ads                    [Ativo ✓]  [X] │
│ Categoria: Mídia Paga                                          │
├────────────────────────────────────────────────────────────────┤
│ utm_source contém:                                             │
│ ┌──────────────────────────────────────────────────────────┐  │
│ │ fb, facebook, ig, instagram, meta                         │  │
│ └──────────────────────────────────────────────────────────┘  │
│                                                                │
│ utm_medium contém:                                             │
│ ┌──────────────────────────────────────────────────────────┐  │
│ │ cpc, paid, pago, ads                                      │  │
│ └──────────────────────────────────────────────────────────┘  │
│                                                                │
│                                           [Salvar] [Remover]  │
└────────────────────────────────────────────────────────────────┘
```

Cada card:
- Header com nome do canal, switch de ativo/inativo, botão remover
- Select para categoria de agregação
- Textarea/Input grande para utm_source (mais legível)
- Textarea/Input grande para utm_medium
- Botões de ação no footer

---

### 6. Hook Atualizado: `useIntegrations`

Adicionar:
- `utmDiscovered`: Query para buscar UTMs descobertas
- `fetchUtmDiscovered()`: Refetch manual
- `updateUtmDiscoveredChannel()`: Mutation para atualizar canal atribuído

---

### 7. Impacto na Aba "Tráfego do Site"

Com as categorias, podemos:
- Mostrar breakdown por categoria (Mídia Paga vs Orgânico vs Direto)
- Calcular CPS e ROAS apenas para sessões de Mídia Paga
- Exibir gráfico de pizza com categorias em vez de canais individuais

---

### Arquivos a Criar/Modificar

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| **Migration** | Criar | Tabela `utm_discovered` + coluna `category` |
| `src/lib/constants.ts` | Modificar | Adicionar `CHANNEL_OPTIONS` e `CHANNEL_CATEGORIES` |
| `src/hooks/useIntegrations.ts` | Modificar | Adicionar queries para UTMs descobertas |
| `src/components/integrations/GA4ConfigDialog.tsx` | Modificar | Redesign completo com 3 abas |
| `src/components/integrations/UtmDiscoveredTable.tsx` | Criar | Tabela de UTMs descobertas |
| `src/components/integrations/ChannelMappingCard.tsx` | Criar | Card de regra de mapeamento |
| `supabase/functions/sync-ga4/index.ts` | Modificar | Salvar UTMs descobertas durante sync |

---

### Resultado Esperado

| Antes | Depois |
|-------|--------|
| Tabela com campos pequenos | Cards expansíveis com mais espaço |
| "Prioridade" confusa | Removido - ordem visual define prioridade |
| 8 canais disponíveis | 16+ canais incluindo TikTok, Pinterest, Linktree |
| Sem categorias | Categorias para agregar (Mídia, Orgânico, Direto) |
| Usuário adivinha UTMs | Lista de UTMs descobertas após sync |
| Mapeamento isolado | Mapeamento integrado com dados reais |

---

### Fluxo do Usuário

1. Conecta GA4 e faz primeiro sync
2. Sistema popula tabela `utm_discovered` com todas as combinações encontradas
3. Usuário acessa aba "UTMs Descobertas" e vê lista de fontes de tráfego
4. Clica em "Criar Regra" para UTMs não mapeadas
5. Define canal e categoria de agregação
6. Próximo sync já classifica corretamente
7. Aba "Tráfego do Site" mostra breakdown por categoria

