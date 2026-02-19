

## Correcoes nos Cards "Taxa de Conversao por Produto" e "Conversao por Estado"

### Problemas Identificados

**1. Texto "Wbuy" nos cards**
Ambos os cards exibem "Wbuy" na descricao. Precisa trocar por "Loja" para ser agnostico ao provedor.

**2. Limite de 1000 linhas na consulta de produtos GA4 (causa raiz principal)**
A consulta a `kpi_daily_by_product` (linha 464 do hook) retorna no maximo 1000 linhas (limite padrao do banco). A conta Criare, por exemplo, tem **10.522 linhas** de produto GA4 somente em fevereiro. Assim, apenas uma fracao dos produtos e retornada, e a maioria nao corresponde aos nomes dos pedidos -- resultando em "views = null" para quase todos os produtos.

**3. Limite de 1000 linhas na consulta de pedidos**
A consulta a `ecommerce_orders` (linha 182) tambem esta sujeita ao limite de 1000 linhas. A conta Letty Cosmeticos tem **2.042 pedidos** em fevereiro, perdendo metade dos dados de produto e estado.

**4. Bagy e Magazord sem dados**
Apesar dos extratores (`extractProducts`, `extractState`) estarem corretos no codigo atual, o limite de 1000 linhas pode causar perda parcial. Alem disso, a correcao anterior (uso dos extratores normalizados) ja esta no codigo mas pode nao ter sido testada com contas Bagy/Magazord.

---

### Solucao

**Arquivo 1: Migracao SQL - Funcao RPC para agregar views de produto**

Criar uma funcao `get_product_views_aggregated(p_account_id, p_date_from, p_date_to)` que faz o `GROUP BY item_name` direto no banco, retornando os totais de view_item por produto sem limite de linhas. Isso elimina o problema de pegar apenas 1000 linhas do GA4.

```text
CREATE OR REPLACE FUNCTION get_product_views_aggregated(
  p_account_id uuid, p_date_from date, p_date_to date
) RETURNS TABLE(item_name text, total_views bigint) AS $$
  SELECT item_name, SUM(view_item)::bigint as total_views
  FROM kpi_daily_by_product
  WHERE account_id = p_account_id
    AND date >= p_date_from AND date <= p_date_to
    AND item_name IS NOT NULL
  GROUP BY item_name
$$ LANGUAGE sql STABLE SECURITY DEFINER;
```

**Arquivo 2: `src/hooks/useTrafficAnalysis.ts`**

- Substituir a consulta direta a `kpi_daily_by_product` (linhas 464-482) pela chamada RPC `get_product_views_aggregated`, que retorna dados ja agregados
- Adicionar paginacao na consulta de pedidos (`ecommerce_orders`) para buscar TODOS os pedidos, nao apenas os primeiros 1000. Implementar um loop com `.range()` que busca em lotes de 1000 ate nao haver mais dados

**Arquivo 3: `src/components/traffic/TrafficProductConversionTable.tsx`**

- Linha 99: Trocar "GA4 → Wbuy" por "GA4 → Loja"

**Arquivo 4: `src/components/traffic/TrafficStateConversionTable.tsx`**

- Linha 87: Trocar "Sessões GA4 → Pedidos Wbuy" por "Sessões GA4 → Pedidos Loja"

---

### Detalhes Tecnicos

**Paginacao de pedidos:**
```text
// Buscar todos os pedidos em lotes de 1000
let allOrders: any[] = [];
let from = 0;
const batchSize = 1000;
while (true) {
  const { data: batch } = await supabase
    .from("ecommerce_orders")
    .select("is_paid, raw_data")
    .eq("account_id", currentAccount.id)
    .gte("order_date", formatDate(startDate))
    .lte("order_date", formatDate(endDate))
    .range(from, from + batchSize - 1);
  if (!batch || batch.length === 0) break;
  allOrders = allOrders.concat(batch);
  if (batch.length < batchSize) break;
  from += batchSize;
}
```

**Chamada RPC para views de produto:**
```text
const { data: productViews } = await supabase
  .rpc("get_product_views_aggregated", {
    p_account_id: currentAccount.id,
    p_date_from: formatDate(startDate),
    p_date_to: formatDate(endDate),
  });
```

Nota: a consulta de pedidos tambem sera otimizada para selecionar apenas as colunas necessarias (`is_paid, raw_data`) em vez de `select("*")`, reduzindo o volume de dados transferidos.

