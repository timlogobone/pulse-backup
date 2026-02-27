
# Guia de Migração — Comandos Prontos

## ✅ Já feito
- [x] 15 funções de IA adaptadas para Google Gemini
- [x] Repositório GitHub criado: https://github.com/timlogobone/growth-muse-os
- [x] Projeto Supabase externo criado (ref: jjufuqgtgykgvijqrtpq)

## Dados do novo Supabase
- **Project Ref:** `jjufuqgtgykgvijqrtpq`
- **URL:** `https://jjufuqgtgykgvijqrtpq.supabase.co`
- **Anon Key:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpqdWZ1cWd0Z3lrZ3ZpanFydHBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIwODEwNzksImV4cCI6MjA4NzY1NzA3OX0.Bv33ckdfCDO2cndP_kXezzxVsndeAgD6Eq0Ynf0jO8Y`

---

## Passo a Passo (copiar e colar no Terminal)

### Passo 1: Instalar Node.js (se não tem)
Baixe e instale de: https://nodejs.org (botão verde "LTS")

### Passo 2: Instalar Supabase CLI
```bash
npm install -g supabase
```

### Passo 3: Fazer login no Supabase CLI
```bash
supabase login
```
Vai abrir o navegador. Faça login com sua conta do Supabase.

### Passo 4: Baixar o código
```bash
git clone https://github.com/timlogobone/growth-muse-os.git
cd growth-muse-os
```

### Passo 5: Conectar ao seu projeto Supabase
```bash
supabase link --project-ref jjufuqgtgykgvijqrtpq
```
Vai pedir a senha do banco de dados (a que você criou quando fez o projeto no Supabase).

### Passo 6: Criar todas as tabelas no banco
```bash
supabase db push
```
Quando perguntar se tem certeza, digite `y` e aperte Enter.

### Passo 7: Enviar todas as funções
```bash
supabase functions deploy
```
Espere terminar (2-3 minutos).

### Passo 8: Configurar as chaves secretas
Cole cada linha separadamente:

```bash
supabase secrets set GEMINI_API_KEY=COLE_SUA_CHAVE_AQUI
supabase secrets set FRONTEND_URL=https://pulseos.com.br
```

**Para pegar a GEMINI_API_KEY:**
1. Acesse https://aistudio.google.com/apikey
2. Login com conta Google
3. Clique "Create API Key"
4. Copie a chave

Se você já tem as chaves do Google Ads e Meta, cole também:
```bash
supabase secrets set GOOGLE_ADS_DEVELOPER_TOKEN=xxx
supabase secrets set GOOGLE_CLIENT_ID=xxx
supabase secrets set GOOGLE_CLIENT_SECRET=xxx
supabase secrets set META_APP_ID=xxx
supabase secrets set META_APP_SECRET=xxx
```

### Passo 9: Ativar extensões no Supabase Dashboard
1. Acesse https://supabase.com/dashboard/project/jjufuqgtgykgvijqrtpq/database/extensions
2. Procure `pg_cron` → clique Enable
3. Procure `pg_net` → clique Enable

### Passo 10: Criar novo projeto Lovable
1. Crie um novo projeto no Lovable **sem Cloud**
2. Conecte ao repositório `growth-muse-os` no GitHub
3. Me avise aqui que eu atualizo o código para apontar ao novo Supabase

---

## Status atual: Aguardando você executar os Passos 1-9
