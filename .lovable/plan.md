

## Reorganizar KPIs: 6 colunas verticais x 4 linhas

### Layout proposto

Mantemos o grid de 6 colunas e 4 linhas, mas cada **coluna** passa a representar um pilar logico de analise (leitura vertical):

```text
| Receita          | Ticket             | Pedidos            | Midia              | Eficiencia         | Trafego             |
|------------------|--------------------|--------------------|--------------------|--------------------|---------------------|
| Receita Captada  | Ticket Captado     | Pedidos Captados   | Investimento Total | CPA                | Sessoes             |
| Vendas Aprovadas | Ticket Faturado    | Pedidos Faturados  | Meta Ads           | CPS                | Taxa Conversao      |
| Lucro Iliquido   | Preco Medio Prod.  | Taxa de Aprovacao  | Google Ads         | Conversao (pagos)  | LTV (12 meses)      |
| Aprov. Receita   | Produtos por Ped.  | Pedidos com Cupom  | ROAS Faturado      | Conversao Captada  | Frete Gratis (qtd/%)| 
```

**Coluna 6 (Trafego)** tem 4 slots mas 5 metricas originais (Sessoes, Conv, LTV, Frete Gratis qtd, % Frete Gratis). Opcao: combinar os dois de frete gratis em um unico card que mostra quantidade + percentual, ou mover % Frete Gratis para a coluna de Pedidos substituindo Pedidos com Cupom (que iria para Ticket). A distribuicao exata pode ser ajustada.

### Logica de cada coluna (de cima para baixo)

1. **Receita**: Captada -> Aprovada -> Lucro -> Taxa aprovacao receita (funil de valor)
2. **Ticket**: Captado -> Faturado -> Preco medio produto -> Produtos por pedido (composicao do ticket)
3. **Pedidos**: Captados -> Faturados -> Taxa aprovacao -> Com cupom (funil de volume)
4. **Midia**: Total -> Meta -> Google -> ROAS (investimento e retorno)
5. **Eficiencia**: CPA -> CPS -> Conversao pagos -> Conversao captada (custo e conversao)
6. **Trafego**: Sessoes -> LTV -> Frete gratis qtd -> % Frete gratis (comportamento)

### Implementacao tecnica

**Arquivo:** `src/components/overview/OverviewMetricsGrid.tsx`

- Substituir o array `rows` (4 grupos de 6) por um array `columns` (6 grupos de 4)
- O grid continua `grid-cols-2 sm:grid-cols-3 lg:grid-cols-6`
- Renderizar por coluna: cada coluna tem um header (titulo da categoria) e 4 cards empilhados
- Os labels de categoria ficam acima de cada coluna como `text-xs font-medium text-muted-foreground`
- Em mobile (2 colunas): as 6 colunas fluem naturalmente em 3 linhas de 2
- Diagnostico automatico (chips) permanece abaixo sem alteracao
- Mesma logica de tooltips, deltas invertidos e `OverviewMetricCard`

