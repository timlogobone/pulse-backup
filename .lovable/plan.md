
## Objetivo
Fazer a página **Performance Regional de Ads** mostrar investimento real por UF:
- **Meta Ads**: preencher os estados que hoje não aparecem (ex.: RJ/SP/DF/AC) quando existir gasto.
- **Google Ads**: passar a popular **ads_spend_by_region** (hoje está 0 para todos os estados porque não há linhas de Google nessa tabela).

## O que eu já confirmei no seu backend (conta “Criare”)
1) A tabela `ads_spend_by_region` **só tem provider = `meta_ads`** para essa conta (0 linhas de `google_ads`).
2) No `meta_ads`, existem linhas para **23 UFs**, mas **não existe nenhuma linha** para `RJ`, `SP`, `DF`, `AC` (isso explica “vários estados” faltando).
3) A diferença entre **spend nacional do Meta** (`kpi_daily.spend_facebook`) e a soma por UF em `ads_spend_by_region` é grande (ex.: em 2026‑02‑05: 418 vs 296), indicando que parte do gasto não está sendo atribuída por UF (provável falha de normalização ou registros “não mapeados” sendo descartados).

## Hipóteses de causa (mais prováveis)
### A) Google Ads por UF não entra no banco
No `sync-google_ads`, a busca regional via GA4 tem alta chance de estar retornando vazio/erro por causa de **filtro usando dimensões que não estão no request** (ou incompatibilidade). O código hoje “engole” o erro e retorna `rows: []`, então o sync “parece sucesso”, mas não escreve nada em `ads_spend_by_region`.

### B) Meta Ads perde algumas UFs
No `sync-meta-ads`, a função `normalizeMetaRegion()` provavelmente não reconhece alguns formatos de nome de região que a API devolve (ex.: `"Rio de Janeiro, Rio de Janeiro"`, `"São Paulo State"`, `"BR-SP"`, `"Federal District"`, etc.). Como o código faz `continue` quando não consegue mapear, **o gasto é descartado**.

Além disso, como o sync roda em chunks de 90 dias e faz upsert linha-a-linha, existe risco de **timeout** em alguns jobs e o processo não completar.

---

## Implementação (o que vou mudar)

### 1) Corrigir Google Ads regional (por UF)
**Arquivo:** `supabase/functions/sync-google_ads/index.ts`

1. Ajustar `fetchGoogleAdsRegionalDataViaGA4()` para:
   - incluir as dimensões necessárias no request (ex.: `country` e, se mantivermos o filtro, `sessionGoogleAdsAccountName`) **ou** remover o filtro `sessionGoogleAdsAccountName` e confiar no metric `advertiserAdCost` (decisão técnica após validar compatibilidade).
2. **Agregar antes de gravar**:
   - se o relatório vier granular (por conta), somar por `(date, UF)` para evitar upserts que sobrescrevem valores.
3. Melhorar tratamento de erro:
   - se a chamada GA4 regional falhar, registrar claramente e marcar sync como **partial/error** em vez de “sucesso silencioso”.
4. Upsert em lote (chunks) em `ads_spend_by_region` para evitar lentidão/timeouts.
5. Ajustar o retorno JSON para que `records_synced` represente o **total** (nacional + regional), e manter campos separados:
   - `national_records_synced`
   - `regional_records_synced`

**Resultado esperado:** após resync/backfill, `ads_spend_by_region` passa a ter `provider='google_ads'` com linhas por UF e a tabela regional deixa de ficar “0” no Google.

---

### 2) Tornar a normalização do Meta mais robusta (e não descartar gasto)
**Arquivo:** `supabase/functions/sync-meta-ads/index.ts`

1. Melhorar `normalizeMetaRegion(region)` para reconhecer mais variações:
   - aceitar UF direta (`"SP"`, `"RJ"`)
   - aceitar `"BR-SP"` / `"BR-RJ"` (extrair sufixo)
   - se houver vírgula, tentar mapear cada “pedaço” (`"Rio de Janeiro, Rio de Janeiro, Brazil"` → `"Rio de Janeiro"`)
   - remover sufixos comuns (`" state"`)
   - remover acentos via `normalize("NFD")` + regex de diacríticos
   - adicionar mapeamentos faltantes (ex.: `"federal district" → DF`)
2. Em vez de “sumir” com gasto não mapeado, aplicar estratégia de diagnóstico:
   - contar quantas linhas vieram com `region` não mapeável
   - logar amostra dos nomes não mapeados (para conseguirmos fechar 100% depois)
   - opcional: escrever esses casos em um “bucket” (ex.: `region='UNK'`) **apenas para auditoria** (e depois a UI pode mostrar “Não atribuído”)
3. Upsert em lote (chunks) para performance.
4. Ajustar retorno JSON para `records_synced` = total (nacional + regional).

**Resultado esperado:** RJ/SP/DF/AC passam a aparecer quando houver entrega/gasto nesses estados e a soma regional se aproxima do nacional (diferença só quando a própria API classificar como “unknown”).

---

### 3) Reduzir chance de timeout no backfill do Meta
**Arquivo:** `supabase/functions/sync-cron-universal/index.ts`

Hoje o chunk do `meta_ads` está em **90 dias**. Isso aumenta payload e volume de upserts por job.
- Vou reduzir o chunk de `meta_ads` para **7 ou 14 dias** (eu sugiro 14 para equilibrar volume vs quantidade de jobs).
- Google Ads pode permanecer 90 dias (geralmente menos pesado), mas podemos reduzir também se necessário.

**Resultado esperado:** menos jobs estourando 50s e mais consistência na cobertura por UF.

---

### 4) Pós-correção: reimportar histórico (sem você “reconectar” nada)
Depois que o código estiver atualizado, você só precisa:
1. Ir em **Integrações**
2. Em **Meta Ads** e **Google Ads**, clicar no botão de **Refazer histórico completo (13 meses)** (ícone de histórico).
3. Acompanhar na aba **Fila de Sync** até concluir.

Isso vai reprocessar e preencher:
- `ads_spend_by_region` com `google_ads`
- estados faltantes do `meta_ads`

---

## Como vamos validar que ficou certo (checklist)
1) Banco:
- `ads_spend_by_region` deve ter **providers distintos** (`meta_ads` e `google_ads`) para a conta.
- Deve existir linhas para `RJ`, `SP`, `DF`, `AC` em `meta_ads` (se houver gasto nesses estados no período).
2) Consistência:
- Para um dia específico, comparar:
  - `kpi_daily.spend_facebook` vs `sum(ads_spend_by_region.spend where provider='meta_ads')`
  - `kpi_daily.spend_google` vs `sum(ads_spend_by_region.spend where provider='google_ads')`
  Diferença grande indicará “não atribuído”/erro de mapeamento ainda pendente.
3) UI:
- Na página /regional-ads, a coluna Google deixa de ser 0 e alguns estados do Meta passam a aparecer com gasto.

---

## Arquivos que serão alterados
- `supabase/functions/sync-google_ads/index.ts`
- `supabase/functions/sync-meta-ads/index.ts`
- `supabase/functions/sync-cron-universal/index.ts` (chunk do Meta)
(opcional, se quisermos melhorar logs/duplicidade: `supabase/functions/process-sync-queue/index.ts`)

---

## Riscos e mitigação
- Se a API do GA4 não permitir combinar certas dimensões com `region`, vou ajustar para um request compatível e agregar corretamente (e deixar o sync falhar claramente em vez de “sucesso vazio”).
- Se o Meta continuar trazendo nomes “estranhos”, o modo diagnóstico vai registrar exemplos para completar o mapeamento sem perder gasto.

