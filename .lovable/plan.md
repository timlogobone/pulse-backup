

## Correcao do Card "Taxa de Conversao por Produto"

### Problemas Identificados

**1. Nomes de produto cortados**
A coluna "Produto" na tabela tem `max-w-[200px] truncate`, o que corta o nome dos produtos. Nao da pra saber qual produto e.

**2. Extracao de produtos nao usa o normalizador**
O `useTrafficAnalysis.ts` extrai produtos diretamente do JSON bruto usando campos Wbuy (`produto`, `qtd`, `valor`). Ja existe um normalizador (`orderDataExtractor.ts`) que suporta Bagy, Wbuy e Magazord. O hook deveria usar `extractProducts()` ao inves de fazer parsing manual.

**3. Extracao de estado tambem nao usa o normalizador**
Na mesma funcao, a extracao de UF (linha 538) usa `rawData?.cliente?.uf` que so funciona para Wbuy. Para Bagy, o campo e `rawData?.address?.state`. Deveria usar `extractState()`.

---

### Correcoes

**Arquivo 1: `src/components/traffic/TrafficProductConversionTable.tsx`**
- Remover `max-w-[200px] truncate` da celula do nome do produto
- Usar `whitespace-normal break-words` para que o nome quebre em varias linhas quando necessario
- Manter o `title` para tooltip extra

**Arquivo 2: `src/hooks/useTrafficAnalysis.ts`**
- Importar `extractProducts` e `extractState` de `@/lib/orderDataExtractor`
- Substituir o parsing manual de produtos (linhas 485-506) pelo uso de `extractProducts(rawData)`, que ja suporta todos os provedores
- Substituir a extracao de estado (linha 538) pelo uso de `extractState(rawData)`, que ja suporta Bagy (`address.state`), Wbuy (`cliente.uf`) e Magazord (`_enderecoUf`)

### Detalhes Tecnicos

Extracao de produtos - de:
```text
const items = rawData?.produtos || rawData?.items || rawData?.itens || [];
items.forEach((item: any) => {
  const name = item.produto || item.nome || item.name || "Produto Desconhecido";
  const qty = Number(item.qtd) || Number(item.quantidade) || 1;
  ...
});
```

Para:
```text
import { extractProducts, extractState } from "@/lib/orderDataExtractor";
// ...
const items = extractProducts(rawData);
items.forEach((item) => {
  const name = item.name || "Produto Desconhecido";
  const qty = item.quantity;
  const totalValue = item.total || (item.price * item.quantity);
  ...
});
```

Extracao de estado - de:
```text
const state = rawData?.cliente?.uf || rawData?.endereco?.uf || "(nao informado)";
```

Para:
```text
const state = extractState(rawData);
```
