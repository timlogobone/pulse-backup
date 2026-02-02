
# Correção: Erro "Property ID not configured" na Sincronização GA4

## Problema

A integração GA4 está falhando com o erro **"Property ID not configured"** porque:

1. O OAuth conectou com sucesso e buscou as propriedades disponíveis (`available_accounts`)
2. O diálogo de configuração exige que o usuário digite **manualmente** o Property ID
3. Como o usuário não sabe onde encontrar esse ID, o campo fica vazio
4. A sincronização falha ao tentar sincronizar sem Property ID

## Solução

Modificar o diálogo `GA4ConfigDialog` para:

1. **Mostrar um Select** com as propriedades disponíveis da conta Google conectada
2. **Preencher automaticamente** o Property ID e nome quando o usuário selecionar
3. **Manter o input manual** como fallback caso `available_accounts` não esteja disponível

## Alterações

### Arquivo: `src/components/integrations/GA4ConfigDialog.tsx`

**Antes:**
- Input de texto simples para Property ID
- Usuário precisa buscar o ID manualmente

**Depois:**
- Select com propriedades disponíveis (ex: "Viva Oya GA4 - properties/452740601")
- Ao selecionar, preenche automaticamente o Property ID e nome
- Se não houver propriedades disponíveis, mostra input manual

```typescript
// Estrutura esperada em settings.available_accounts:
[
  {
    account: "accounts/169032533",
    displayName: "Viva Oya",
    propertySummaries: [
      {
        property: "properties/452740601",
        displayName: "GA4 Viva Oyá",
        ...
      }
    ]
  }
]

// Extrair property ID numérico:
const propertyId = "properties/452740601".replace("properties/", ""); // → "452740601"
```

### Interface do Usuário

```
┌─────────────────────────────────────────────────┐
│  Configurar Google Analytics 4                   │
│  Configure a conexão com sua propriedade GA4     │
├─────────────────────────────────────────────────┤
│                                                  │
│  Selecionar Propriedade                          │
│  ┌────────────────────────────────────────────┐  │
│  │ ▼ Selecione uma propriedade GA4...         │  │
│  ├────────────────────────────────────────────┤  │
│  │   Viva Oya > GA4 Viva Oyá                  │  │
│  │   Sumaia > Sumaia – GA4                    │  │
│  │   Criare > e-Commerce Criare Fitness       │  │
│  └────────────────────────────────────────────┘  │
│                                                  │
│  Property ID                                     │
│  ┌────────────────────────────────────────────┐  │
│  │ 452740601          (preenchido auto)       │  │
│  └────────────────────────────────────────────┘  │
│                                                  │
│  Data inicial para sincronização                 │
│  ┌────────────────────────────────────────────┐  │
│  │ 📅 02/11/2025                              │  │
│  └────────────────────────────────────────────┘  │
│                                                  │
│  [Cancelar]                    [Salvar Config]   │
└─────────────────────────────────────────────────┘
```

## Implementação

### Mudanças no `GA4ConfigDialog.tsx`:

1. **Extrair propriedades disponíveis** dos `settings.available_accounts`
2. **Criar lista flat** de todas as propriedades de todas as contas
3. **Adicionar Select** antes do input de Property ID
4. **Auto-preencher** Property ID e nome quando selecionar
5. **Manter input manual** visível para edição se necessário

```typescript
// 1. Extrair lista de propriedades
const availableProperties = useMemo(() => {
  const accounts = integration?.settings?.available_accounts || [];
  const properties: Array<{
    propertyId: string;
    displayName: string;
    accountName: string;
  }> = [];
  
  for (const account of accounts) {
    const summaries = account.propertySummaries || [];
    for (const prop of summaries) {
      properties.push({
        propertyId: prop.property.replace("properties/", ""),
        displayName: prop.displayName,
        accountName: account.displayName,
      });
    }
  }
  
  return properties;
}, [integration?.settings?.available_accounts]);

// 2. Handler para seleção
const handlePropertySelect = (propertyId: string) => {
  const selected = availableProperties.find(p => p.propertyId === propertyId);
  if (selected) {
    setPropertyId(selected.propertyId);
    setPropertyName(selected.displayName);
  }
};
```

## Validação Adicional

Adicionar **validação** para impedir salvar sem Property ID:

```typescript
const canSave = !!propertyId && !upsertIntegration.isPending;

<Button onClick={handleSaveSettings} disabled={!canSave}>
  Salvar Configurações
</Button>
```

## Resultado Esperado

1. Usuário clica em "Configurar" no card GA4
2. Vê dropdown com todas as propriedades disponíveis
3. Seleciona a propriedade desejada
4. Property ID é preenchido automaticamente
5. Clica em "Salvar Configurações"
6. Clica em "Iniciar Primeira Sincronização"
7. Sincronização funciona sem erro

## Arquivos a Modificar

| Arquivo | Mudança |
|---------|---------|
| `src/components/integrations/GA4ConfigDialog.tsx` | Adicionar Select com propriedades, auto-preenchimento, validação |
