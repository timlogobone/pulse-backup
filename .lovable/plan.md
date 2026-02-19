
# Rebranding: Growth Commerce OS -> Pulse OS + Dominio pulseos.com.br

## Objetivo
Atualizar todas as referencias do nome antigo "Growth Commerce OS" e do dominio antigo para o novo nome **Pulse OS** e dominio **pulseos.com.br**. Isso inclui paginas legais, layouts, callbacks OAuth e meta tags.

## Alteracoes

### 1. Renomear marca em todo o app
Substituir "Growth Commerce OS" por "Pulse OS" nos seguintes arquivos:
- **`src/components/layouts/PublicLayout.tsx`** -- header e footer (2 ocorrencias + copyright)
- **`src/components/layouts/AuthLayout.tsx`** -- logo no layout de login
- **`src/pages/auth/PendingPage.tsx`** -- texto de boas-vindas
- **`index.html`** -- meta author e twitter:site

### 2. Atualizar emails de contato
Substituir todos os emails `@growthcommerceos.com` por `@pulseos.com.br`:
- **`src/pages/legal/TermsPage.tsx`** -- `contato@pulseos.com.br`
- **`src/pages/legal/PrivacyPage.tsx`** -- `privacidade@pulseos.com.br` e `dpo@pulseos.com.br`
- **`src/pages/legal/DataDeletionPage.tsx`** -- `privacidade@pulseos.com.br`
- **`src/pages/auth/BlockedPage.tsx`** -- `suporte@pulseos.com.br`

### 3. Atualizar nome do produto nas paginas legais
Nos textos de Termos, Privacidade e Exclusao de Dados, trocar todas as mencoes de "Growth Commerce OS" por "Pulse OS".

### 4. Atualizar URLs de callback OAuth
- **`supabase/functions/google-oauth-callback/index.ts`** -- alterar fallback URL de `growth-muse-os.lovable.app` para `pulseos.com.br`
- **`supabase/functions/meta-oauth-callback/index.ts`** -- mesma alteracao

### 5. Configurar secret FRONTEND_URL
Garantir que o secret `FRONTEND_URL` esteja definido como `https://pulseos.com.br` para que os callbacks OAuth redirecionem corretamente.

---

## Resumo de Arquivos

| Arquivo | Tipo de Alteracao |
|---|---|
| `src/components/layouts/PublicLayout.tsx` | Nome da marca (3x) |
| `src/components/layouts/AuthLayout.tsx` | Nome da marca (1x) |
| `src/pages/auth/PendingPage.tsx` | Nome da marca (1x) |
| `src/pages/auth/BlockedPage.tsx` | Email de suporte |
| `src/pages/legal/TermsPage.tsx` | Nome + email (5x) |
| `src/pages/legal/PrivacyPage.tsx` | Nome + emails (3x) |
| `src/pages/legal/DataDeletionPage.tsx` | Nome + email (2x) |
| `index.html` | Meta tags author/twitter |
| `supabase/functions/google-oauth-callback/index.ts` | URL fallback (2x) |
| `supabase/functions/meta-oauth-callback/index.ts` | URL fallback (1x) |

Nenhuma alteracao de banco de dados necessaria.
