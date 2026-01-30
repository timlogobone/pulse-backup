
# Plano: Corrigir Redirecionamento Indevido para Criar Organização

## Problema Identificado

Usuários que **já possuem organização** estão sendo redirecionados para a tela de "Criar sua Organização" quando não deveriam. Isso acontece por duas razões:

### Causa 1: Race Condition no OrgProtectedRoute

No arquivo `OrgProtectedRoute.tsx` linha 37-38:
```tsx
if (hasOrganization === false || organizations.length === 0) {
  return <Navigate to="/onboarding/create-org" replace />;
}
```

O problema é que o `OrgContext` pode demorar mais que o `AuthContext` para carregar os dados. Durante esse intervalo:
- `hasOrganization` pode estar `null` (ainda verificando)
- `organizations.length === 0` porque o fetch ainda não completou

Isso causa um redirecionamento indevido.

### Causa 2: CreateOrgPage sem validação

A página `CreateOrgPage.tsx` não verifica se o usuário já possui organização. Se o usuário chegar nessa página por qualquer motivo, ela simplesmente exibe o formulário.

---

## Solução

### 1. Corrigir OrgProtectedRoute.tsx

Alterar a lógica para só redirecionar quando tivermos **certeza** de que o usuário não tem organização:

```tsx
// Só redireciona quando AMBOS confirmam que não há org
// hasOrganization vem do AuthContext (consulta rápida)
// organizations vem do OrgContext (pode ter mais orgs)
const confirmedNoOrg = hasOrganization === false && organizations.length === 0;

if (confirmedNoOrg) {
  return <Navigate to="/onboarding/create-org" replace />;
}
```

Também adicionar verificação se `hasOrganization` ainda está `null`:

```tsx
// Ainda verificando se tem org
if (hasOrganization === null) {
  return <LoadingSpinner />;
}
```

### 2. Adicionar redirect na CreateOrgPage.tsx

Adicionar verificação no início da página para redirecionar usuários que já possuem organização:

```tsx
const { hasOrganization, orgLoading, primaryOrg } = useAuth();
const { organizations, isLoading: orgContextLoading } = useOrg();

// Aguardar carregamento
if (orgLoading || orgContextLoading) {
  return <LoadingSpinner />;
}

// Já tem organização ativa? Redirecionar
if (hasOrganization === true || organizations.length > 0) {
  if (primaryOrg?.status === 'pending') {
    navigate("/onboarding/pending-approval");
  } else {
    navigate("/org");
  }
  return null;
}
```

---

## Arquivos a Modificar

| Arquivo | Mudança |
|---------|---------|
| `src/components/auth/OrgProtectedRoute.tsx` | Corrigir condição de redirecionamento para evitar race condition |
| `src/pages/onboarding/CreateOrgPage.tsx` | Adicionar verificação e redirect se usuário já tem org |

---

## Benefícios

- Elimina redirecionamentos indevidos para "Criar Organização"
- Garante que só usuários realmente sem org vejam a tela de criação
- Melhora a experiência de navegação para usuários com org existente
