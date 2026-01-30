

# Plano: Persistência e Otimização de Insights de IA

## Problema Identificado

Os cards de **Insight da I.A** em todas as abas (Planejamento Anual, Análises Gerais, Vendas, Tráfego do Site) estão fazendo requisições excessivas para a Edge Function de IA. Isso acontece porque:

1. **Re-renders causam recálculo do hash**: Quando o componente re-renderiza (por qualquer motivo), os objetos de dados passados mudam de referência, gerando um novo hash mesmo que os valores sejam iguais.

2. **`useMemo` com dependências instáveis**: O `hashData()` é recalculado a cada render porque recebe objetos novos como dependência.

3. **Dados contextuais instáveis**: Objetos como `contextData`, `mtdData`, `salesContextData`, etc. são criados a cada render.

## Solução Proposta

Implementar um sistema **"opt-in"** onde os insights só são gerados quando o usuário clica em **"Gerar Análise"**, além de persistir os insights no cache local para evitar regenerações desnecessárias.

### Arquitetura da Solução

```text
+---------------------+     +---------------------+     +---------------------+
|   Componente        |     |   Hook              |     |   Edge Function     |
|   InsightsCard      |---->|   useContextual     |---->|   generate-         |
|                     |     |   Insights          |     |   insights          |
+---------------------+     +---------------------+     +---------------------+
         |                           |
         v                           v
  [Botão "Gerar"]            [enabled = false]
         |                   [até user clicar]
         v                           |
  [Dispara refetch]         [Cache 30min staleTime]
```

---

## Mudanças Técnicas

### 1. Alterar o padrão de `enabled` nos hooks de IA

**Arquivos afetados:**
- `src/hooks/useContextualInsights.ts`
- `src/hooks/useAIInsights.ts`
- `src/hooks/useDailyAIInsights.ts`
- `src/hooks/useCreativeAIInsights.ts`

**O que mudar:**
- Adicionar parâmetro `autoFetch: boolean = false`
- Mudar `enabled` para depender de `autoFetch` (desabilitado por padrão)
- Aumentar `staleTime` para 30 minutos (de 5 minutos)
- Usar `gcTime` de 60 minutos para manter em cache

### 2. Atualizar os Componentes de Insights

**Arquivos afetados:**
- `src/components/overview/ContextualInsightsCard.tsx`
- `src/components/planning/PlanningInsightsCard.tsx`

**O que mudar:**
- Estado inicial mostra mensagem "Clique para gerar análise"
- Botão muda de "Atualizar" para "Gerar Análise" quando não há dados
- Após primeira geração, mostrar "Atualizar" para regenerar
- Indicador visual de quando os insights foram gerados (ex: "Gerado há 5 min")
- Manter insights em cache e exibir do cache se disponível

### 3. Estabilizar referências de dados

**O que mudar:**
- Usar `JSON.stringify` com ordenação de chaves para criar hashes estáveis
- Arredondar valores numéricos para evitar mudanças por casas decimais
- Usar `useMemo` com dependências primitivas (não objetos)

---

## Detalhamento das Mudanças

### Hook `useContextualInsights.ts`

```typescript
// Antes
enabled: enabled && !!currentAccount?.id,
staleTime: 5 * 60 * 1000,

// Depois
enabled: autoFetch && enabled && !!currentAccount?.id,
staleTime: 30 * 60 * 1000, // 30 minutos
gcTime: 60 * 60 * 1000, // 1 hora
```

### Componente `ContextualInsightsCard.tsx`

Novo fluxo:
1. Verificar se há dados em cache (`data` do React Query)
2. Se não houver, mostrar "Clique para gerar análise" com botão "Gerar Análise"
3. Se houver, mostrar insights + botão "Atualizar"
4. Exibir timestamp da última geração

### Hash estável para queryKey

```typescript
// Antes - instável (objetos mudam a cada render)
const dataHash = hashData({ context, year, month, mtdData, contextData });

// Depois - estável (usa valores primitivos arredondados)
const dataHash = useMemo(() => {
  const revenue = Math.round(mtdData.revenue);
  const spend = Math.round(mtdData.spend);
  const sessions = Math.round(mtdData.sessions);
  const orders = Math.round(mtdData.orders);
  return `${context}-${year}-${month}-${revenue}-${spend}-${sessions}-${orders}`;
}, [context, year, month, mtdData.revenue, mtdData.spend, mtdData.sessions, mtdData.orders]);
```

---

## Benefícios

| Aspecto | Antes | Depois |
|---------|-------|--------|
| Requisições por sessão | Múltiplas (a cada render) | 1 por aba (on-demand) |
| Custo de API | Alto | Baixo (redução de 80%+) |
| Cache | 5 minutos | 30 minutos |
| UX | Insights aparecem sozinhos | User tem controle |
| Feedback visual | Nenhum | Timestamp + estado claro |

---

## Arquivos a Modificar

1. `src/hooks/useContextualInsights.ts` - Adicionar `autoFetch` e aumentar cache
2. `src/hooks/useAIInsights.ts` - Mesma lógica
3. `src/hooks/useDailyAIInsights.ts` - Mesma lógica  
4. `src/hooks/useCreativeAIInsights.ts` - Mesma lógica
5. `src/components/overview/ContextualInsightsCard.tsx` - UI on-demand
6. `src/components/planning/PlanningInsightsCard.tsx` - UI on-demand

---

## Consideração Adicional

Se preferir manter o carregamento automático na primeira visita (mas sem re-fetch excessivo), posso implementar uma variação onde:
- Primeira visita = gera automaticamente
- Visitas subsequentes = usa cache
- Só regenera quando o usuário clica em "Atualizar"

Isso requer adicionar um flag de "já gerou para esta sessão" no `sessionStorage`.

