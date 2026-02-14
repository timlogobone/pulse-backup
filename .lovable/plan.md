

## Corrigir fluxo de convite para novos usuarios

### Problema diagnosticado

O convite para `scriptivaapp@gmail.com` existe no banco com status `pending` e `uses_count: 0` -- nunca foi aceito. O usuario foi criado corretamente, mas nao foi vinculado a nenhuma organizacao ou conta.

A cadeia de falha e:
1. Usuario clica no link do convite, vai para AcceptInvitePage, nao esta logado
2. Clica "Criar Conta", vai para SignupPage com `redirect=/invite/{slug}/{token}`
3. Apos signup, SignupPage redireciona para a pagina do convite
4. Porem, o LoginPage (que carrega em paralelo via auth state change) detecta `hasOrganization === false` e redireciona para `/onboarding/create-org` ANTES do convite ser aceito
5. Na pagina "Aguardando Convite", o botao "Verificar novamente" apenas chama `refreshOrg()` -- nao tenta aceitar convites pendentes

### Solucao (3 partes)

#### Parte 1: CreateOrgPage detecta e aceita convites pendentes automaticamente

Atualizar `CreateOrgPage.tsx` para:
- Ao carregar (e ao clicar "Verificar novamente"), verificar se existem convites pendentes para o email do usuario usando a RPC `get_pending_invites_for_email` (nova)
- Se encontrar convite(s), aceitar automaticamente usando `accept_invitation`
- Apos aceitar, chamar `refreshOrg()` que vai detectar a nova organizacao e redirecionar

#### Parte 2: Nova RPC `get_pending_invites_for_email`

Criar funcao SQL que retorna convites pendentes e nao expirados para um determinado email:

```text
get_pending_invites_for_email(user_email text)
  -> RETURNS TABLE(token text, org_name text, invite_scope text)
  -> Filtra: invite_status = 'pending', expires_at > now(), 
     uses_count < max_uses, email = lower(user_email)
  -> SECURITY DEFINER (para ler invitations sem RLS)
```

#### Parte 3: Melhorar o SignupPage para tentar aceitar o convite inline

Atualizar `SignupPage.tsx` para:
- Quando o `redirectParam` contem `/invite/`, extrair o token
- Apos signup bem-sucedido, tentar chamar `accept_invitation` diretamente
- Se sucesso, redirecionar para `/org` em vez de para a pagina do convite (evitando a corrida com LoginPage)
- Se falhar (sessao ainda nao pronta), cair no fluxo normal de redirect para a pagina do convite

### Detalhes tecnicos

**Arquivos a criar/editar:**

1. **Nova migration SQL** -- Criar RPC `get_pending_invites_for_email`
2. **`src/pages/onboarding/CreateOrgPage.tsx`** -- Adicionar logica de deteccao e aceitacao automatica de convites pendentes no `useEffect` e no botao "Verificar novamente"
3. **`src/pages/auth/SignupPage.tsx`** -- Apos signup com redirect de convite, tentar aceitar o convite antes de navegar

**Fluxo corrigido:**

```text
Usuario clica link convite
  -> AcceptInvitePage (nao logado)
  -> Clica "Criar Conta"
  -> SignupPage (com redirect)
  -> Signup OK
  -> Tenta accept_invitation inline
     -> Sucesso: redireciona para /org (usuario ja tem org)
     -> Falha: redireciona para /invite/{token}
        -> Se LoginPage intercepta e manda para CreateOrgPage
           -> CreateOrgPage detecta convite pendente
           -> Aceita automaticamente
           -> refreshOrg() -> redireciona para /org
```

**Sobre o convite pendente atual:** O convite de `scriptivaapp@gmail.com` ja existe no banco. Assim que esta correcao for implementada, ao clicar em "Verificar novamente" na tela atual (ou recarregar), o sistema vai detectar o convite pendente e aceita-lo automaticamente.

