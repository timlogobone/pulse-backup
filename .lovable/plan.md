

# Auto-Mapeamento de UTMs com IA

## Objetivo

Adicionar um botao "Sugerir com IA" na aba de UTMs Descobertas que analisa todas as UTMs nao mapeadas e sugere automaticamente o canal correto para cada uma, permitindo aceitar individualmente ou em lote.

---

## Como Funciona

1. Usuario clica em "Sugerir com IA" na aba de UTMs Descobertas
2. A IA recebe a lista de UTMs nao mapeadas + os canais disponiveis (CHANNEL_OPTIONS)
3. A IA retorna sugestoes de canal para cada UTM com nivel de confianca
4. O usuario ve as sugestoes inline na tabela e pode:
   - Aceitar individualmente (cria a regra automaticamente)
   - Aceitar todas de alta confianca em lote
   - Ignorar/rejeitar sugestoes

```
┌─────────────────────────────────────────────────────────────┐
│  UTMs Descobertas                    [Sugerir com IA]      │
├────────────┬──────────┬────────┬────────────┬──────────────┤
│ utm_source │ medium   │ Sessoes│ Sugestao IA│ Acao         │
├────────────┼──────────┼────────┼────────────┼──────────────┤
│ fb         │ cpc      │ 1.200  │ Facebook   │ [Aceitar][x] │
│ google     │ organic  │ 800    │ Organico   │ [Aceitar][x] │
│ newsletter │ email    │ 350    │ Email Mktg │ [Aceitar][x] │
│ tiktok     │ paid     │ 200    │ TikTok Ads │ [Aceitar][x] │
├────────────┴──────────┴────────┴────────────┴──────────────┤
│  4 sugestoes geradas          [Aceitar Todas (4)]          │
└─────────────────────────────────────────────────────────────┘
```

---

## Arquivos a Criar/Modificar

| Arquivo | Alteracao |
|---------|-----------|
| `supabase/functions/suggest-utm-mappings/index.ts` | **Novo** - Edge Function que recebe UTMs e retorna sugestoes via Lovable AI |
| `src/components/integrations/UtmDiscoveredTable.tsx` | Adicionar botao "Sugerir com IA", coluna de sugestao e acoes de aceitar/rejeitar |
| `src/components/integrations/UtmMappingSection.tsx` | Passar callback para criar regras em lote a partir das sugestoes |
| `supabase/config.toml` | Adicionar config da nova edge function |

---

## Logica da Edge Function

A Edge Function recebe as UTMs nao mapeadas e os canais disponiveis, e usa tool calling para retornar um JSON estruturado:

```typescript
// Input
{
  utms: [
    { id: "xxx", utm_source: "fb", utm_medium: "cpc", sessions_count: 1200 },
    { id: "yyy", utm_source: "google", utm_medium: "organic", sessions_count: 800 }
  ],
  channels: [
    { value: "facebook", label: "Facebook / Instagram Ads" },
    { value: "organic", label: "Organico (SEO)" },
    ...
  ]
}

// Output (via tool calling)
{
  suggestions: [
    { utm_id: "xxx", channel: "facebook", category: "media", confidence: "high", reason: "fb + cpc = Facebook Ads" },
    { utm_id: "yyy", channel: "organic", category: "organic", confidence: "high", reason: "google + organic = SEO" }
  ],
  proposed_rules: [
    { utm_source: "fb", utm_medium: "cpc", channel: "facebook", category: "media" },
    ...
  ]
}
```

A IA tambem sugere **regras agrupadas** (ex: "fb, facebook, ig, instagram" -> Facebook Ads) para consolidar UTMs similares numa unica regra.

---

## Fluxo de Aceitacao

### Aceitar Individual
- Clica "Aceitar" na sugestao
- Cria regra de mapeamento automaticamente (utm_source + utm_medium -> canal sugerido)
- Reclassifica UTMs imediatamente

### Aceitar em Lote
- Botao "Aceitar Todas" cria regras agrupadas (consolida UTMs similares)
- Dialogo de confirmacao mostrando quantas regras serao criadas
- Reclassifica todas apos criar

---

## Detalhes Tecnicos

### Edge Function (`suggest-utm-mappings`)
- Usa `LOVABLE_API_KEY` (ja configurado)
- Modelo: `google/gemini-3-flash-preview` (rapido e barato)
- Tool calling para output estruturado
- Prompt contextualizado com os canais do sistema

### UI Changes
- Badge de confianca: verde (high), amarelo (medium), cinza (low)
- Estado local para sugestoes (`useState<AISuggestion[]>`)
- Loading state enquanto IA processa
- Sugestoes ficam visiveis ate serem aceitas ou rejeitadas

### Prompt da IA
```
Voce e um especialista em marketing digital. 
Analise estas UTMs e classifique cada uma no canal mais adequado.

Canais disponiveis: [lista de CHANNEL_OPTIONS]

Para cada UTM, retorne:
- channel: o valor do canal
- category: a categoria de agregacao
- confidence: high/medium/low
- reason: explicacao curta

Tambem sugira regras agrupadas quando UTMs similares puderem ser consolidadas.
```

---

## Sequencia de Implementacao

1. Criar Edge Function `suggest-utm-mappings` com tool calling
2. Adicionar config em `supabase/config.toml`
3. Atualizar `UtmDiscoveredTable.tsx` com botao, coluna de sugestao e acoes
4. Atualizar `UtmMappingSection.tsx` com callback de criacao em lote
5. Testar com dados reais

