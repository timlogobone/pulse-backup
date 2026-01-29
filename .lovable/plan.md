

# Plano: Correções e Melhorias no Creative Radar

## Diagnóstico dos Problemas

### 1. Dados Cruzados Entre Contas (NÃO é o caso!)
Após análise no banco de dados, verifiquei que os dados estão corretamente associados à conta Criare:
- `account_id: e45c96a6-19a3-4e95-9ddd-6f684dbe3d60` (Criare Fitness)
- 40 registros, 9 anúncios únicos, 2 campanhas
- Campanhas: "[TRAFEGO] Seguidores" e "[CONVERSAO] Vendas Site"

**Conclusão:** Os dados da Criare estão corretos. O problema é que você mencionou 4 campanhas ativas, mas a API Meta só retornou 2 com gastos no período.

### 2. Campanhas Faltando
A API Meta Ads só retorna insights de anúncios/campanhas que tiveram **gastos no período** consultado. Campanhas ativas sem gastos não aparecem.

**Solução:** Consultar também o endpoint `/ads` para listar todos os anúncios ativos (mesmo sem gastos) e enriquecer com dados de insights.

### 3. Mídia (Imagem/Vídeo) Não Aparece
A Edge Function `sync-meta-ads-creatives` não está buscando a thumbnail nem o creative do anúncio. Precisamos:
- Buscar creative_id de cada anúncio
- Consultar o endpoint de creative para obter `thumbnail_url`
- Para vídeos, buscar o video source URL

### 4. Insights de IA Muito Rasos
O prompt atual está muito resumido. Precisa:
- Usar o prompt completo fornecido pelo usuário
- Estruturar saída com 7 seções operacionais
- Integrar com a Edge Function real (atualmente usando mock)

---

## Soluções Detalhadas

### 1. Buscar Anúncios Ativos + Thumbnails

Modificar `sync-meta-ads-creatives` para:
1. Buscar lista de anúncios ativos via `/ads?effective_status=['ACTIVE']`
2. Para cada anúncio, buscar creative_id
3. Para cada creative, buscar `thumbnail_url` com dimensões específicas
4. Identificar formato (vídeo/imagem/carrossel) pelo tipo do creative

**Endpoints Meta API necessários:**

```text
GET /act_{ad_account_id}/ads
  ?fields=id,name,adset_id,campaign_id,creative{id,thumbnail_url,object_type}
  &effective_status=['ACTIVE']
  &limit=500
```

```text
GET /{creative_id}
  ?fields=thumbnail_url,object_type,video_id,image_url
  &thumbnail_width=400
  &thumbnail_height=400
```

### 2. Modal de Visualização de Mídia

Criar componente `CreativeMediaModal`:
- Exibir imagem em tamanho maior
- Para vídeos: usar player embed ou video source URL
- Botão de play overlay no card que abre o modal

### 3. Melhorar Prompt e Estrutura da IA

Atualizar `generate-creative-insights` com o prompt completo de 7 seções:
1. LEITURA RÁPIDA DO PAINEL
2. DIAGNÓSTICO DO MIX CRIATIVO
3. RANKING OPERACIONAL (TOP AÇÕES)
4. OPORTUNIDADES (ALAVANCAS)
5. PLANO DE TESTES (CRIATIVO)
6. REGRAS DE ORÇAMENTO E ROTINA (SOP)
7. DADOS FALTANTES

### 4. Integrar IA Real na Página

Criar hook `useCreativeAIInsights` que:
- Chama a Edge Function `generate-creative-insights`
- Passa todos os dados de criativos e KPIs
- Cacheia resultado por 5 minutos
- Botão para re-gerar análise

---

## Arquivos a Criar

| Arquivo | Descrição |
|---------|-----------|
| `src/components/creative/CreativeMediaModal.tsx` | Modal para visualizar mídia em tela cheia |
| `src/hooks/useCreativeAIInsights.ts` | Hook para chamar IA e gerenciar estado |

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `supabase/functions/sync-meta-ads-creatives/index.ts` | Buscar lista de anúncios ativos + thumbnails + formato |
| `supabase/functions/generate-creative-insights/index.ts` | Atualizar prompt completo com 7 seções |
| `src/components/creative/CreativeCard.tsx` | Adicionar click para abrir modal de mídia |
| `src/pages/app/CreativeRadarPage.tsx` | Integrar IA real e adicionar modal |
| `src/components/creative/CreativeRadarAIInsights.tsx` | Expandir para suportar 7 seções estruturadas |
| `src/components/creative/index.ts` | Exportar novo componente |

---

## Mudanças Detalhadas

### 1. Edge Function: `sync-meta-ads-creatives`

**Novo fluxo:**
1. Buscar todos os anúncios ativos com creative info
2. Buscar insights por data
3. Merge anúncios com insights
4. Extrair thumbnails e formato do creative

```typescript
// Passo 1: Buscar anúncios ativos com creatives
const adsUrl = `https://graph.facebook.com/v21.0/${adAccountId}/ads` +
  `?fields=id,name,adset_id,adset_name,campaign_id,campaign_name,` +
  `creative{id,thumbnail_url,object_type,video_id,image_url}` +
  `&effective_status=["ACTIVE"]` +
  `&limit=500` +
  `&access_token=${accessToken}`;

const adsResponse = await fetch(adsUrl);
const adsData = await adsResponse.json();

// Processar cada anúncio
for (const ad of adsData.data) {
  const creative = ad.creative;
  const thumbnailUrl = creative?.thumbnail_url;
  const format = mapObjectType(creative?.object_type); // video/image/carousel
  
  // Buscar thumbnail em alta resolução se necessário
  if (creative?.id && !thumbnailUrl) {
    const thumbUrl = `https://graph.facebook.com/v21.0/${creative.id}` +
      `?fields=thumbnail_url&thumbnail_width=400&thumbnail_height=400` +
      `&access_token=${accessToken}`;
    // ...
  }
}
```

### 2. Edge Function: `generate-creative-insights` - Prompt Completo

```typescript
const SYSTEM_PROMPT = `Você é um Head de Mídia Paga (10+ anos) focado em alta performance, escala sustentável e redução de desperdício.
Você está dentro do app "Creative Radar" e deve analisar dados de criativos e gerar decisões objetivas.

OBJETIVO
Transformar os dados do painel em:
1) Diagnóstico do período (saúde do mix criativo)
2) Identificação de vencedores, perdedores e oportunidades
3) Plano de ação com prioridades (o que fazer hoje, nesta semana, neste mês)
4) Recomendações de testes criativos com hipóteses claras
5) Regras de orçamento (scale up / scale down) e critérios de pausa

ENTRADA (será fornecida em JSON)
- context: {org, account, period, primaryMetric}
- kpis: {ctr_link_avg, tsr_avg, roas_avg, revenue, purchases, deltas_vs_prev_period}
- creatives: lista de objetos por criativo

REGRAS DE ANÁLISE (OBRIGATÓRIAS)
1) Não confunda "atenção" com "venda". Sempre separe:
   - Topo: TSR (Thumb-stop) / hook
   - Meio: CTR link / intenção
   - Fundo: ROAS / compras / receita

2) Sempre valide eficiência com gasto:
   - Um criativo com ROAS alto e gasto baixo pode ser "fragilmente vencedor"
   - Um criativo com ROAS mediano e gasto alto pode estar carregando volume

3) Classifique criativos em 6 categorias:
   A) Campeões (alto ROAS + bom volume)
   B) Promissores (alto ROAS, pouco gasto)
   C) Bons de Hook (TSR alto, ROAS fraco)
   D) Bons de Clique (CTR alto, ROAS fraco)
   E) Fadiga (queda em 7 dias vs baseline)
   F) Desperdício (baixo ROAS e sem sinais positivos)

4) Sempre proponha ações com critérios numéricos

TOM: Direto, sem floreio, mas didático. Evite "talvez". Faça recomendações com condições.`;
```

**Saída estruturada atualizada:**

```typescript
tools: [{
  type: "function",
  function: {
    name: "generate_creative_insights",
    parameters: {
      type: "object",
      properties: {
        quick_read: {
          type: "object",
          properties: {
            going_well: { type: "string" },
            stuck: { type: "string" },
            hidden_risk: { type: "string" }
          }
        },
        creative_diagnosis: {
          type: "object",
          properties: {
            format_patterns: { type: "string" },
            template_patterns: { type: "string" },
            bottleneck: { type: "string", enum: ["Hook", "Clique", "Conversão"] }
          }
        },
        ranking: {
          type: "array",
          items: {
            type: "object",
            properties: {
              creative_id: { type: "string" },
              creative_name: { type: "string" },
              category: { type: "string", enum: ["Campeão", "Promissor", "Bom de Hook", "Bom de Clique", "Fadiga", "Desperdício"] },
              action: { type: "string", enum: ["ESCALAR", "MANTER", "VARIAR", "REDIRECIONAR", "PAUSAR"] },
              reason: { type: "string" },
              rule: { type: "string" }
            }
          }
        },
        opportunities: {
          type: "array",
          items: {
            type: "object",
            properties: {
              opportunity: { type: "string" },
              impact: { type: "string", enum: ["alto", "médio", "baixo"] },
              effort: { type: "string", enum: ["alto", "médio", "baixo"] }
            }
          }
        },
        test_plan: {
          type: "array",
          items: {
            type: "object",
            properties: {
              hypothesis: { type: "string" },
              change: { type: "string" },
              lead_metric: { type: "string" },
              success_criteria: { type: "string" }
            }
          }
        },
        budget_rules: {
          type: "object",
          properties: {
            scale_rules: { type: "array", items: { type: "string" } },
            pause_rules: { type: "array", items: { type: "string" } },
            weekly_routine: { type: "string" }
          }
        },
        missing_data: {
          type: "array",
          items: { type: "string" }
        }
      }
    }
  }
}]
```

### 3. Componente: `CreativeMediaModal`

```typescript
// Modal com player de vídeo ou imagem em alta resolução
interface CreativeMediaModalProps {
  isOpen: boolean;
  onClose: () => void;
  creative: Creative;
  mediaUrl?: string; // URL do vídeo ou imagem
}

// - Imagem: Exibir em aspect-ratio original com zoom
// - Vídeo: Player nativo HTML5 ou embed
// - Carrossel: Navegação entre imagens
```

### 4. Componente: `CreativeCard` - Adicionar Click para Mídia

```typescript
// Adicionar onClick na área do thumbnail
<div 
  className="relative w-16 h-16 rounded-lg overflow-hidden bg-muted flex-shrink-0 cursor-pointer group"
  onClick={() => onMediaClick?.(creative)}
>
  {creative.thumbnail_url ? (
    <img src={creative.thumbnail_url} alt={creative.ad_name} className="w-full h-full object-cover" />
  ) : (
    <FormatIcon className="h-6 w-6 text-muted-foreground" />
  )}
  
  {/* Play overlay para vídeos */}
  {creative.format === 'video' && (
    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
      <Play className="h-8 w-8 text-white" fill="white" />
    </div>
  )}
</div>
```

### 5. Hook: `useCreativeAIInsights`

```typescript
export function useCreativeAIInsights(creatives: Creative[], summary: CreativeRadarSummary | null) {
  const { currentAccount, currentOrg } = useApp();
  
  return useQuery({
    queryKey: ["creative-ai-insights", currentAccount?.id, hash(creatives)],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("generate-creative-insights", {
        body: {
          context: {
            org: currentOrg?.name,
            account: currentAccount?.name,
            period: "30d",
          },
          kpis: {
            ctr_link_avg: summary?.ctrLink,
            tsr_avg: summary?.tsrAvg,
            roas_avg: summary?.roasAvg,
            revenue: summary?.revenue,
            purchases: summary?.purchases,
          },
          creatives: creatives.map(c => ({
            creative_id: c.ad_id,
            name: c.ad_name,
            format: c.format,
            spend: c.spend,
            purchases: c.purchases,
            roas: c.roas,
            tsr: c.tsr,
            ctr_link: c.ctr_link,
          })),
          benchmarks: CREATIVE_BENCHMARKS,
        },
      });
      
      if (error) throw error;
      return data;
    },
    enabled: !!currentAccount?.id && creatives.length > 0,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });
}
```

---

## Seção Técnica

### Mapeamento de object_type para Formato

```typescript
function mapObjectType(objectType: string): string {
  switch (objectType?.toUpperCase()) {
    case 'VIDEO':
    case 'AD_VIDEO':
      return 'video';
    case 'SHARE':
    case 'CAROUSEL_LINK':
    case 'CAROUSEL':
      return 'carousel';
    case 'PHOTO':
    case 'LINK':
    case 'IMAGE':
    default:
      return 'image';
  }
}
```

### Campos Meta API para Creative

| Campo | Descrição |
|-------|-----------|
| `thumbnail_url` | URL da thumbnail (requer width/height) |
| `object_type` | Tipo do creative (VIDEO, PHOTO, SHARE, etc) |
| `video_id` | ID do vídeo (se aplicável) |
| `image_url` | URL da imagem original |
| `asset_feed_spec` | Spec de assets para carrossel |

### Sobre Campanhas Faltando

A API de Insights só retorna dados de campanhas com gastos. Para ver TODAS as campanhas ativas:
1. Consultar `/campaigns?effective_status=['ACTIVE']`
2. Fazer left join com insights
3. Mostrar campanhas sem gastos com métricas zeradas

---

## Resultado Esperado

1. Todos os anúncios ativos aparecem (mesmo sem gastos)
2. Thumbnails de todos os criativos são exibidas
3. Click na thumbnail abre modal com imagem/vídeo
4. Para vídeos: overlay de play e reprodução no modal
5. Insights de IA completos com 7 seções operacionais
6. Classificação de criativos em 6 categorias
7. Plano de testes e regras de orçamento gerados pela IA

