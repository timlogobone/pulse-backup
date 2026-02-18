

# Diagnóstico: "Failed to refresh token" no Google Ads

## Problema Identificado

A funcao `refreshAccessToken` na Edge Function `sync-google_ads` faz a chamada ao Google para renovar o token, mas quando o Google retorna erro, o codigo descarta a resposta real do Google e lanca apenas "Failed to refresh token" -- sem nenhum detalhe do motivo.

O token de refresh existe no banco (103 caracteres, formato valido `1//...`), e os secrets `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` estao configurados. Porem, o Google esta rejeitando a renovacao por um motivo que nao conseguimos ver.

## Causa Raiz Provavel

Uma das seguintes situacoes:
1. O `GOOGLE_CLIENT_ID` ou `GOOGLE_CLIENT_SECRET` foi alterado/recriado no Google Cloud Console apos a conexao OAuth original
2. O usuario revogou o acesso do app nas configuracoes da conta Google
3. O refresh token expirou (Google expira tokens de apps em "Testing" apos 7 dias -- se o OAuth Consent Screen nao estiver publicado)

## Plano de Correcao

### 1. Melhorar o log de erro na funcao de refresh

Alterar `refreshAccessToken` em `sync-google_ads/index.ts` para logar o corpo da resposta do Google antes de lancar o erro. Isso permitira diagnostico preciso.

```text
Antes:  throw new Error("Failed to refresh token");
Depois: throw new Error(`Failed to refresh token: ${await response.text()}`);
```

### 2. Aplicar a mesma correcao na funcao sync-ga4

A funcao `sync-ga4` provavelmente tem o mesmo pattern. Corrigir la tambem.

### 3. Redesplegar e testar

Apos o deploy, disparar uma sincronizacao manual para capturar o erro real do Google nos logs.

### 4. Acoes pos-diagnostico (dependem do erro real)

| Erro do Google | Acao |
|---|---|
| `invalid_grant` | O refresh token expirou ou foi revogado. O usuario precisa reconectar o Google (refazer OAuth). |
| `invalid_client` | O `GOOGLE_CLIENT_ID` ou `GOOGLE_CLIENT_SECRET` estao incorretos. Verificar no Google Cloud Console. |
| `unauthorized_client` | O app OAuth nao tem permissao. Verificar se o Consent Screen esta "In Production" (nao "Testing"). |

### Detalhe Tecnico

Arquivos a editar:
- `supabase/functions/sync-google_ads/index.ts` -- linha 104: adicionar log do corpo de resposta do Google
- `supabase/functions/sync-ga4/index.ts` -- mesma correcao se aplicavel

Nenhuma mudanca de banco de dados necessaria.

