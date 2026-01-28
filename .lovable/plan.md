

# Plano: Correção de Fuso Horário e Cálculo de Produtos

## Diagnóstico dos Problemas

### Problema 1: Fuso Horário - Métricas de ontem aparecendo junto com hoje

**Causa raiz identificada:**

Ao consultar o banco de dados, os pedidos estão armazenados em UTC. Quando o usuário seleciona "Hoje", o sistema usa `new Date()` (que respeita o fuso do navegador), mas a query ao banco usa timestamps UTC sem conversão.

Por exemplo:
- Pedido às `2026-01-28 00:28:24+00 UTC` = `2026-01-27 21:28:24` em São Paulo
- Quando o usuário seleciona "Hoje" (28/jan), esse pedido está sendo incluído erroneamente

**Solução:**
Criar utilitários de timezone centralizados que convertem as datas de consulta para o fuso horário de São Paulo (America/Sao_Paulo) ao formatar as queries.

---

### Problema 2: Cálculo de Produtos Vendidos - Valor absurdo (1.01e+66k)

**Causa raiz identificada:**

No hook `useOverviewCharts.ts`, linha 113:
```typescript
productCount += p.qtd || p.quantidade || p.quantity || 1;
```

O campo `qtd` no JSONB do Wbuy é uma **string** (ex: `"1"`). Quando o código tenta somar strings:
- `"1" + "1" = "11"`
- `"11" + "1" = "111"`
- etc.

Isso resulta em concatenação de strings ao invés de soma numérica, criando valores como `"1010101111..."` que são interpretados como notação científica.

**Solução:**
Forçar conversão numérica explícita com `Number()` em todas as referências a quantidades.

---

## Alterações Necessárias

### 1. Criar Utilitário de Timezone (`src/lib/timezone.ts`)

Novo arquivo com funções centralizadas:

```typescript
import { format, parseISO } from "date-fns";
import { toZonedTime, formatInTimeZone } from "date-fns-tz";

const SAO_PAULO_TZ = "America/Sao_Paulo";

// Retorna o início do dia em São Paulo (convertido para UTC para queries)
export function getStartOfDayInSaoPaulo(date: Date): string {
  // Formata a data como yyyy-MM-dd no timezone de SP
  const spDateStr = formatInTimeZone(date, SAO_PAULO_TZ, "yyyy-MM-dd");
  // Retorna o início do dia em SP convertido para string de query
  return `${spDateStr}T00:00:00-03:00`;
}

// Retorna o fim do dia em São Paulo (convertido para UTC para queries)
export function getEndOfDayInSaoPaulo(date: Date): string {
  const spDateStr = formatInTimeZone(date, SAO_PAULO_TZ, "yyyy-MM-dd");
  return `${spDateStr}T23:59:59-03:00`;
}

// Extrai a data (yyyy-MM-dd) de um timestamp no timezone de São Paulo
export function extractDateInSaoPaulo(orderDate: string): string {
  return formatInTimeZone(
    parseISO(orderDate), 
    SAO_PAULO_TZ, 
    "yyyy-MM-dd"
  );
}
```

---

### 2. Corrigir `useOverviewCharts.ts`

**Problema de Timezone:**
```typescript
// ANTES (linha 88-89)
.gte("order_date", `${startStr}T00:00:00`)
.lte("order_date", `${endStr}T23:59:59`);

// DEPOIS - usar funções de timezone
.gte("order_date", getStartOfDayInSaoPaulo(startDate))
.lte("order_date", getEndOfDayInSaoPaulo(endDate));
```

**Problema de Produtos:**
```typescript
// ANTES (linha 113)
productCount += p.qtd || p.quantidade || p.quantity || 1;

// DEPOIS - forçar conversão numérica
productCount += Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
```

**Extração de data por dia:**
```typescript
// ANTES (linha 108)
const dateStr = order.order_date.split("T")[0];

// DEPOIS - extrair data no timezone de SP
const dateStr = extractDateInSaoPaulo(order.order_date);
```

---

### 3. Corrigir `useSalesAnalysis.ts`

**Linhas 222-226 - Formatação de datas de query:**
```typescript
// ANTES
const startStr = format(startDate, "yyyy-MM-dd'T'00:00:00");
const endStr = format(endDate, "yyyy-MM-dd'T'23:59:59");

// DEPOIS
const startStr = getStartOfDayInSaoPaulo(startDate);
const endStr = getEndOfDayInSaoPaulo(endDate);
```

**Linha 412 e similares - Conversão de quantidade:**
```typescript
// ANTES
const qty = Number(p.qtd) || Number(p.quantidade) || Number(p.quantity) || 1;
// Esta linha já está correta, mas confirmar que TODAS as referências usam Number()
```

**Linhas 507, 515 - Extração de data:**
```typescript
// ANTES
const date = format(new Date(order.order_date), "yyyy-MM-dd");

// DEPOIS
const date = extractDateInSaoPaulo(order.order_date);
```

**Linha 558 - Dia da semana:**
```typescript
// ANTES
const dayOfWeek = getDay(new Date(order.order_date));

// DEPOIS - usar data em SP timezone
const dayOfWeek = getDay(parseISO(extractDateInSaoPaulo(order.order_date)));
```

---

### 4. Instalar Dependência

Adicionar `date-fns-tz` para manipulação de timezones:
```json
"date-fns-tz": "^3.1.3"
```

---

## Arquivos a Modificar

| Arquivo | Alteração |
|---------|-----------|
| `package.json` | Adicionar `date-fns-tz` |
| `src/lib/timezone.ts` | **NOVO** - Utilitários de fuso horário |
| `src/hooks/useOverviewCharts.ts` | Corrigir timezone + Number() para qtd |
| `src/hooks/useSalesAnalysis.ts` | Corrigir timezone em queries e extração de datas |
| `src/hooks/useBreakdownAnalysis.ts` | Corrigir timezone em queries |
| `src/hooks/useCustomerAnalysis.ts` | Corrigir timezone em queries |
| `src/hooks/useProductAnalysis.ts` | Corrigir timezone em queries |

---

## Resultado Esperado

| Cenário | Antes | Depois |
|---------|-------|--------|
| Selecionar "Hoje" | Mostra pedidos de ontem à noite (UTC) | Mostra apenas pedidos do dia atual em SP |
| Produtos Vendidos por Dia | Valor absurdo (1.01e+66k) | Número correto (ex: 46) |
| Gráficos diários | Datas deslocadas por 3h | Datas corretas no fuso de SP |

---

## Seção Técnica

### Lógica de Conversão de Timezone

O fuso horário de São Paulo (America/Sao_Paulo) está **UTC-3** (durante horário padrão).

Para garantir que "Hoje" em São Paulo inclua os pedidos corretos:
- **Início do dia**: `2026-01-28T00:00:00-03:00` = `2026-01-28T03:00:00Z` em UTC
- **Fim do dia**: `2026-01-28T23:59:59-03:00` = `2026-01-29T02:59:59Z` em UTC

Isso significa que pedidos entre meia-noite e 3h da manhã UTC **do dia 28** pertencem ao **dia 27** em São Paulo.

### Validação da Correção de Produtos

O campo `qtd` no raw_data do Wbuy é armazenado como string:
```json
{ "qtd": "1" }
```

A concatenação ocorre porque:
```javascript
"1" + "1" = "11"  // string concatenation
Number("1") + Number("1") = 2  // correct numeric addition
```

