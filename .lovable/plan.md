
# Reformulacao da Tabela Top Criativos

## Problema Atual

A tabela tem **14 colunas** visíveis ao mesmo tempo, forçando scroll horizontal e sobrecarga cognitiva. O usuario precisa processar muita informacao de uma vez sem hierarquia clara.

---

## Solucao: Tabela Compacta com Expansao por Linha

### 1. Reducao para 6 colunas visiveis (de 14)

Colunas sempre visiveis:
- Criativo (nome)
- Spend
- ROAS
- CPA
- Status IA (badge)
- Acao (texto curto)

As demais metricas (Revenue, CTR Link, CPM, ThumbStop, Hook, Freq, Campanha, Motivo) ficam numa **linha expandivel** -- o usuario clica na row e ve o detalhe completo abaixo, estilo accordion inline.

### 2. Filtros por Status IA (chips)

Barra de filtros acima da tabela com chips clicaveis:
- **Todos** | **Escalar** | **Manter** | **Ajustar** | **Pausar**
- Mostra contagem ao lado de cada chip (ex: "Pausar (12)")
- Permite ver rapidamente so os criativos que precisam de atencao

### 3. Filtro por Campanha (dropdown)

Select dropdown para filtrar por campanha especifica, extraido automaticamente dos dados. Util quando o usuario quer focar numa campanha.

### 4. Paginacao

Substituir o `slice(0, 50)` por paginacao real com 15 itens por pagina e botoes Anterior/Proximo. Mostra "1-15 de 87 criativos".

### 5. Visual da linha expandida

Ao clicar numa row, expande um painel abaixo com:
- Grid 2x4 com as metricas secundarias (Revenue, CTR Link, CPM, ThumbStop, Hook Rate, Frequencia, Impressoes, Link Clicks)
- Campanha e Conjunto de anuncios
- Motivo do status em destaque
- Acao recomendada com mais contexto

---

## Detalhes Tecnicos

**Arquivo editado:** `src/components/ads/TopCreativesTable.tsx`

Mudancas:
1. Adicionar estado `statusFilter` (string) e `campaignFilter` (string) alem do `search` existente
2. Adicionar estado `expandedId` (string | null) para controlar qual linha esta expandida
3. Adicionar estados `page` e `pageSize` para paginacao
4. Reduzir TableHeader para 6 colunas
5. Cada TableRow ao ser clicada alterna `expandedId`
6. Abaixo de cada TableRow, renderizar condicionalmente um TableRow de detalhe com `colSpan={6}` contendo o grid de metricas secundarias
7. Barra de filtros no CardHeader: chips de status + select de campanha + busca existente
8. Componentes utilizados: `Badge`, `Select` (Radix), `Button` -- todos ja disponiveis no projeto
9. Icone `ChevronDown/ChevronUp` do lucide-react para indicar expansao

Nenhum arquivo novo necessario. Nenhuma dependencia nova.
