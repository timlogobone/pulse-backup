
# Correção da Página "Performance Regional de Ads"

## Diagnóstico dos Problemas

### Problema 1: Estrutura de Estado nos Pedidos
O hook está procurando o estado em caminhos incorretos no `raw_data`:
- **Código atual**: `rawData.customer.address.state` ou `rawData.shipping.address.state`
- **Estrutura real (Wbuy)**: `rawData.cliente.uf`

**Evidência do banco:**
```sql
SELECT raw_data->'cliente'->>'uf' as estado
-- Retorna: SP, MG, RJ, PR, SC... (correto!)
```

### Problema 2: Mapeamento de Sessões Regionais
O campo `region` na tabela `kpi_daily_by_region` contém nomes completos do GA4:
- **Valor atual**: `"State of Sao Paulo"`, `"State of Minas Gerais"`
- **O que o código espera**: `"SP"`, `"MG"`

A função `normalizeState()` não consegue converter "State of Sao Paulo" para "SP".

### Problema 3: Campo `state` em `customer_rfv_summary`
Todos os registros retornam `state: null`, impossibilitando o cálculo de "Novos Clientes por Estado".

---

## Solução Proposta

### 1. Corrigir Extração de Estado nos Pedidos
Atualizar o hook para buscar na estrutura correta do Wbuy:

```typescript
// ANTES (incorreto)
if (rawData?.customer?.address?.state) {
  state = normalizeState(rawData.customer.address.state);
}

// DEPOIS (correto para Wbuy)
if (rawData?.cliente?.uf) {
  state = normalizeState(rawData.cliente.uf);
}
```

### 2. Expandir Mapeamento de Nomes de Região
Adicionar um mapeamento para converter nomes do GA4 para UF:

```typescript
const GA4_REGION_TO_UF: Record<string, string> = {
  "state of sao paulo": "SP",
  "sao paulo": "SP",
  "state of minas gerais": "MG",
  "minas gerais": "MG",
  "state of rio de janeiro": "RJ",
  "rio de janeiro": "RJ",
  "state of parana": "PR",
  "parana": "PR",
  "state of santa catarina": "SC",
  "santa catarina": "SC",
  "state of rio grande do sul": "RS",
  "rio grande do sul": "RS",
  "federal district": "DF",
  "distrito federal": "DF",
  "state of bahia": "BA",
  "bahia": "BA",
  "state of goias": "GO",
  "goias": "GO",
  "state of espirito santo": "ES",
  "espirito santo": "ES",
  // ... todos os 27 estados
};
```

### 3. Buscar Estado de Novos Clientes via Pedido
Como `customer_rfv_summary.state` está `null`, precisamos obter o estado do primeiro pedido do cliente:

**Opção A (Mais simples - implementar agora):**
Cruzar `newCustomersData` com `ordersData` pelo email para obter o estado do primeiro pedido.

**Opção B (Estrutural - fazer depois):**
Atualizar a RPC `refresh_customer_rfv_summary` para popular o campo `state` a partir do `raw_data` dos pedidos.

---

## Arquivos a Modificar

| Arquivo | Modificação |
|---------|-------------|
| `src/hooks/useRegionalAdsPerformance.ts` | Corrigir extração de estado + adicionar mapeamento GA4 |

---

## Mudanças Técnicas Detalhadas

### useRegionalAdsPerformance.ts

#### 1. Adicionar mapeamento GA4 para UF

```typescript
// GA4 region names to UF mapping (usado em kpi_daily_by_region)
const GA4_REGION_TO_UF: Record<string, string> = {
  "state of sao paulo": "SP",
  "sao paulo": "SP",
  "state of minas gerais": "MG",
  "minas gerais": "MG",
  "state of rio de janeiro": "RJ",
  "rio de janeiro": "RJ",
  "state of parana": "PR",
  "parana": "PR",
  "state of santa catarina": "SC",
  "santa catarina": "SC",
  "state of rio grande do sul": "RS",
  "rio grande do sul": "RS",
  "federal district": "DF",
  "distrito federal": "DF",
  "state of bahia": "BA",
  "bahia": "BA",
  "state of goias": "GO",
  "goias": "GO",
  "state of espirito santo": "ES",
  "espirito santo": "ES",
  "state of pernambuco": "PE",
  "pernambuco": "PE",
  "state of ceara": "CE",
  "ceara": "CE",
  // ... todos os estados
};
```

#### 2. Atualizar função `normalizeState`

```typescript
function normalizeState(state: string | null): string | null {
  if (!state) return null;
  const normalized = state.trim().toLowerCase();
  
  // Verificar se já é uma UF de 2 caracteres
  if (normalized.length === 2) {
    const upper = normalized.toUpperCase();
    return STATE_NAMES[upper] ? upper : null;
  }
  
  // Tentar mapeamento de nome completo para UF (português)
  if (STATE_NAME_TO_UF[normalized]) {
    return STATE_NAME_TO_UF[normalized];
  }
  
  // Tentar mapeamento de região GA4 (inglês)
  if (GA4_REGION_TO_UF[normalized]) {
    return GA4_REGION_TO_UF[normalized];
  }
  
  return null;
}
```

#### 3. Corrigir extração de estado nos pedidos

```typescript
for (const order of ordersData) {
  const rawData = order.raw_data as Record<string, any> | null;
  let state: string | null = null;
  
  // Estrutura Wbuy: cliente.uf
  if (rawData?.cliente?.uf) {
    state = normalizeState(rawData.cliente.uf);
  }
  // Fallback: outras estruturas possíveis
  else if (rawData?.customer?.address?.state) {
    state = normalizeState(rawData.customer.address.state);
  } else if (rawData?.shipping?.address?.state) {
    state = normalizeState(rawData.shipping.address.state);
  } else if (rawData?.state) {
    state = normalizeState(rawData.state);
  }
  
  if (!state) continue;
  
  // ... resto do código
}
```

#### 4. Calcular novos clientes por estado via pedidos

```typescript
// Criar mapa de email -> estado do primeiro pedido
const emailToState = new Map<string, string>();
for (const order of ordersData) {
  const rawData = order.raw_data as Record<string, any> | null;
  const email = order.customer_email;
  if (!email || emailToState.has(email)) continue;
  
  let state: string | null = null;
  if (rawData?.cliente?.uf) {
    state = normalizeState(rawData.cliente.uf);
  }
  if (state) {
    emailToState.set(email, state);
  }
}

// Agregar novos clientes por estado
const newCustomersByState = new Map<string, number>();
for (const customer of newCustomersData || []) {
  // Tentar obter estado do customer_rfv_summary
  let state = normalizeState(customer.state);
  
  // Se null, buscar do mapa de emails
  if (!state && customer.customer_email) {
    state = emailToState.get(customer.customer_email) || null;
  }
  
  if (!state) continue;
  newCustomersByState.set(state, (newCustomersByState.get(state) || 0) + 1);
}
```

---

## Resultado Esperado

Após as correções:
1. A tabela mostrará todos os 27 estados com dados de vendas
2. As sessões serão corretamente mapeadas do GA4
3. Novos clientes serão contabilizados por estado (via email)
4. Todas as métricas (ROAS, CAC, CPA, Margem) serão calculadas corretamente

---

## Melhoria Futura (Opcional)

Para resolver permanentemente o problema de `state` null em `customer_rfv_summary`, podemos:

1. Atualizar a RPC `refresh_customer_rfv_summary` para extrair o estado do `raw_data` dos pedidos
2. Rodar uma migration para popular os registros existentes

Isso eliminaria a necessidade do workaround com `emailToState`.
