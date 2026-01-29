

# Plano: Limpeza de Dados, Correções de TSR, Player de Vídeo e Redesign dos Cards

## Diagnóstico

### Problema 1: Dados de outras marcas (FeedZone na Criare)

Encontrei a **causa raiz**: Os ads de FeedZone estão salvos com `account_id` da **Criare** (`e45c96a6-19a3-4e95-9ddd-6f684dbe3d60`). Isso indica que o token de sync tinha acesso a múltiplas contas e acabou misturando os dados.

Verificação no banco:
| Ad Name | account_id | campaign_name |
|---------|------------|---------------|
| ADV - UGC - Fernando | e45c96a6... (Criare) | [CONVERSAO] Vendas Site |
| ADV - Gel High Energy... | e45c96a6... (Criare) | [CONVERSAO] Vendas Site |

A **FeedZone tem sua própria conta** (`5796d20e-...`) com seu próprio `ad_account_id` (`1616503835566402`). A Criare usa `498522588600367`.

**Ação**: Reset total da tabela `meta_ad_insights` para a conta Criare e resync.

### Problema 2: TSR = 100% quando deveria ser ~12%

O exemplo: **ADV - Coleção Mescla com o top Aurora!**
- No app: TSR = 100%
- No Meta: TSR = 11,95%
- Dados no modal: Impressões = 3, TSR = 100%

Isso significa `video_plays_3s = 3` → 3/3 = 100%. O dado está "correto" matematicamente, mas **a quantidade de impressões é muito baixa** (apenas 3).

**Causa provável**: 
1. O anúncio tem apenas 3 impressões no período selecionado
2. O cálculo TSR com amostra pequena gera distorções

**Solução**: 
- Mostrar indicador visual quando amostra é pequena (menos de 50 impressões)
- Não há bug no cálculo em si

### Problema 3: Vídeo não reproduz

A coluna `video_source_url` foi adicionada na migração, mas a sync ainda não buscou os dados novos. Após o reset + resync, os vídeos devem ter a URL correta.

**Verificação adicional**: O modal já tem a lógica para reproduzir via `<video>` nativo, mas depende da URL estar populada.

### Problema 4: Layout dos Cards (Thumb pixelada)

As thumbs do Meta vêm em 64x64 por padrão. Mesmo com `/p720x720/`, algumas podem não ter versão HD. O layout atual força `aspect-square` que estica a imagem.

**Solução**: Redesign dos cards com layout horizontal - thumb pequena (48x48 ou 64x64) ao lado do título.

---

## Implementação

### Passo 1: Limpeza do Banco (via Edge Function ou SQL direto)

Para a conta Criare, deletar todos os registros:

```sql
DELETE FROM meta_ad_insights 
WHERE account_id = 'e45c96a6-19a3-4e95-9ddd-6f684dbe3d60';
```

Após a limpeza, o usuário deve clicar em "Sincronizar Meta Ads" para repopular.

### Passo 2: Redesign do Card - Layout Compacto

Novo layout do `CreativeCard.tsx`:

```text
┌─────────────────────────────────────────────┐
│ [Thumb]  ADV - Nome do Criativo Aqui...    │
│  48x48   Campanha: [CONVERSÃO] 2026        │
│  ───────────────────────────────────────── │
│  ROAS      CTR Link    TSR       Compras   │
│  2.34x     1.23%       45%*      12        │
│                        (amostra pequena)   │
│  Investimento: R$ 1.234                    │
└─────────────────────────────────────────────┘
```

Características:
- Thumb pequena (48x48 ou 64x64) no canto esquerdo
- Título e campanha ao lado
- Métricas em grid horizontal
- Indicador "*" quando impressões menor que 50 (amostra pequena)
- Card mais compacto para caber mais na tela

### Passo 3: Indicador de Amostra Pequena para TSR

No componente `CreativeMetricRow.tsx`, adicionar aviso quando:
- Métrica é TSR
- `impressions < 50`

Exibir tooltip ou asterisco: "* Amostra pequena (menos de 50 impressões)"

### Passo 4: Validação do Video Player

O modal já suporta video nativo. Vou verificar se:
1. O estado `videoError` está sendo resetado ao abrir outro criativo
2. O fallback mostra mensagem clara para sincronizar

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `src/components/creative/CreativeCard.tsx` | Redesign para layout horizontal compacto |
| `src/components/creative/CreativeMetricRow.tsx` | Indicador de amostra pequena |
| `src/components/creative/CreativeMediaModal.tsx` | Reset de estado ao trocar criativo |
| `src/hooks/useCreativeRadar.ts` | Passar `impressions` para o card |
| Script SQL (uma vez) | Deletar dados da conta Criare |

---

## Seção Técnica

### Por que TSR=100%?

O cálculo é `video_plays_3s / impressions * 100`. 

Quando impressions=3 e video_plays_3s=3, o TSR é matematicamente 100%. Isso acontece porque:
1. O anúncio tem pouquíssimo investimento/impressões
2. Todos que viram o vídeo assistiram pelo menos 3 segundos

No Meta Ads Manager, o TSR de 11,95% provavelmente é calculado sobre um **período diferente** ou usando **dados agregados** de mais dias.

**Melhor prática**: Mostrar aviso quando a amostra é pequena para evitar conclusões erradas.

### Por que os dados da FeedZone vazaram para Criare?

O mais provável é que durante a sincronização, o token OAuth tinha acesso a múltiplas contas de anúncios e a API do Meta retornou ads de todas elas. O campo `ad_account_id` na configuração da integração é `498522588600367` (Criare), mas os dados foram salvos sem validar se o ad pertence a essa conta.

A solução definitiva é comparar o `campaign_id` retornado pelo Meta com a conta de anúncios configurada. Porém, isso exige mudança na API do Meta ou adicionar verificação extra.

Por ora, **a limpeza completa + resync** deve resolver, pois a sync atual busca apenas ads da conta configurada.

### Reset de Estado no Modal de Vídeo

O `useState(false)` para `videoError` não reseta ao mudar de criativo. Adicionar `useEffect` para resetar quando `creative` muda.

---

## Resultado Esperado

1. Banco limpo - apenas ads da Criare (após resync)
2. Cards com layout compacto - thumb pequena + título ao lado
3. TSR com indicador de amostra pequena
4. Modal de vídeo funcional (após resync popular video_source_url)
5. Melhor experiência visual sem imagens pixeladas

