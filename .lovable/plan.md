

# Plano de Migração: Lovable Cloud → Supabase Próprio

## Resumo

A migração envolve 75 migrations SQL, 34 Edge Functions (15 delas usam IA via `ai.gateway.lovable.dev`), e 6 secrets. O caminho mais eficiente é usar o **Supabase CLI** via GitHub, o que permite aplicar schema e deployar funções com poucos comandos.

## O que eu vou fazer (dentro do Lovable)

### 1. Adaptar as 15 funções de IA

Todas usam `https://ai.gateway.lovable.dev/v1/chat/completions` com `LOVABLE_API_KEY` -- isso **não funciona** fora do Lovable Cloud. Vou adaptar todas para usar a **API do Google Gemini** diretamente (endpoint `generativelanguage.googleapis.com`), que tem custo muito baixo e suporta os mesmos modelos.

Funções afetadas:
- `generate-daily-insights`
- `generate-contextual-insights`
- `generate-ads-insights`
- `generate-creative-insights`
- `generate-customer-insights`
- `generate-fees-insights`
- `generate-org-insights`
- `generate-planning-insights`
- `generate-shipping-insights`
- `generate-social-insights`
- `extract-planning-from-image`
- `suggest-utm-mappings`
- `simulate-pix-discount`
- `simulate-card-installments`
- `analyze-instagram-profile`

Cada uma será alterada de:
```text
fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
  headers: { Authorization: `Bearer ${LOVABLE_API_KEY}` }
})
```
Para:
```text
fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}", {
  // formato Gemini nativo
})
```

Vou criar um helper compartilhado em `_shared/geminiClient.ts` para centralizar a chamada e evitar duplicação.

### 2. Atualizar callbacks OAuth

Nos callbacks do Google e Meta, o `FRONTEND_URL` já é lido via `Deno.env.get("FRONTEND_URL")` -- isso funcionará no Supabase externo desde que o secret esteja configurado.

---

## O que você precisa fazer (passo a passo)

### Passo 1: Conectar ao GitHub
- No Lovable, vá em **Settings → GitHub → Connect project**
- Crie o repositório (se ainda não tiver)

### Passo 2: Instalar o Supabase CLI
```bash
npm install -g supabase
```

### Passo 3: Clonar o repositório e linkar ao novo projeto
```bash
git clone https://github.com/SEU_USUARIO/SEU_REPO.git
cd SEU_REPO
supabase login
supabase link --project-ref SEU_PROJECT_REF_DO_SUPABASE
```

### Passo 4: Aplicar o schema (todas as 75 migrations)
```bash
supabase db push
```
Isso aplica todas as migrations da pasta `supabase/migrations/` na ordem correta.

### Passo 5: Configurar secrets no Supabase
```bash
supabase secrets set GOOGLE_ADS_DEVELOPER_TOKEN=xxx
supabase secrets set GOOGLE_CLIENT_ID=xxx
supabase secrets set GOOGLE_CLIENT_SECRET=xxx
supabase secrets set META_APP_ID=xxx
supabase secrets set META_APP_SECRET=xxx
supabase secrets set GEMINI_API_KEY=xxx
supabase secrets set FRONTEND_URL=https://pulseos.com.br
```

**Para obter a GEMINI_API_KEY**: acesse https://aistudio.google.com/apikey e crie uma chave gratuita (o plano free do Gemini tem 15 RPM, suficiente para o uso atual).

### Passo 6: Deployar as Edge Functions
```bash
supabase functions deploy
```
Isso deploya todas as 34 funções de uma vez.

### Passo 7: Habilitar pg_cron e pg_net
No dashboard do Supabase (Database → Extensions), habilite:
- `pg_cron`
- `pg_net`

Depois, execute no SQL Editor os cron jobs (vou fornecer o SQL exato com o URL e anon key do novo projeto).

### Passo 8: Migrar os dados
- Exporte CSVs das tabelas principais via Cloud View (ou `pg_dump`)
- Importe no novo Supabase via SQL Editor ou `psql`

### Passo 9: Criar novo projeto Lovable
- Crie um novo projeto Lovable **sem Cloud**
- Conecte ao mesmo repositório GitHub
- Atualize as variáveis de ambiente no código:
  - `VITE_SUPABASE_URL` → URL do novo projeto
  - `VITE_SUPABASE_PUBLISHABLE_KEY` → anon key do novo projeto

### Passo 10: Apontar domínio
- Configure `pulseos.com.br` no novo projeto Lovable

---

## Estimativa de custos no Supabase.com

| Item | Plano Free | Plano Pro ($25/mês) |
|------|-----------|---------------------|
| Edge Functions | 500K invocações | 2M invocações |
| Banco | 500MB | 8GB |
| Gemini API | Gratuito (15 RPM) | $0.15/1M tokens |

Com 7 contas e sync a cada 2h, o consumo estimado é ~50-100K invocações/mês. **Cabe no Free**.

---

## Pré-requisito para eu começar

Antes de eu adaptar as funções de IA, preciso saber: **você quer usar o Google Gemini (gratuito, recomendado) ou prefere outro provedor (OpenAI, OpenRouter)?**

Após sua confirmação, eu adapto todas as 15 funções e você segue os passos acima para completar a migração.

