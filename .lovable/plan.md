

## Fix: Erro "gen_random_bytes does not exist" ao criar convite de conta

### Problema
A funcao `create_account_invite` usa `gen_random_bytes(32)` para gerar tokens seguros, mas a extensao `pgcrypto` nao esta habilitada no banco de dados. Isso causa o erro visivel no toast.

### Solucao
Criar uma migration que habilita a extensao `pgcrypto` e recria a funcao `create_account_invite` com o search_path correto incluindo `extensions`.

### Detalhes Tecnicos

**Migration SQL:**
1. Habilitar a extensao `pgcrypto`:
```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
```

2. Atualizar a funcao `create_account_invite` para incluir `extensions` no `search_path`:
```sql
SET search_path TO 'public', 'extensions'
```

Alternativamente, pode-se qualificar a chamada como `extensions.gen_random_bytes(32)`.

A mesma correcao deve ser verificada na funcao `create_org_invite`, que tambem usa `gen_random_bytes`. Se necessario, ambas serao atualizadas.

### Arquivos Afetados
- Nova migration SQL (habilitar pgcrypto + atualizar funcoes)
- Nenhuma alteracao de codigo frontend necessaria

