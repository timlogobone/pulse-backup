
# Plano: Reorganização do Layout — 2 Colunas

## Situação Atual

A página está organizada verticalmente com cards espalhados:
1. SocialInsightsCards (4 cards 2x2)
2. SocialQuickStats (6 cards horizontais)
3. SocialInstagramDataCard + SocialFunnelAnalysis (lado a lado)
4. Gráficos e AI tools abaixo

**Problema:** O `SocialInstagramDataCard` repete dados que já estão nos Insights Cards (alcance, novos seguidores, etc.), sendo útil apenas a seção de **Conexão/Status** e **Investimento**.

---

## Nova Estrutura Proposta

Layout de 2 colunas principais com larguras 2:1 (métricas ocupa mais espaço):

```
┌─────────────────────────────────────────────────────────────────┐
│                         HEADER                                   │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────┬───────────────────────────┐
│                                     │                           │
│   COLUNA ESQUERDA (MÉTRICAS)        │  COLUNA DIREITA (FUNIL)   │
│   flex-1 ou lg:col-span-3           │  lg:col-span-2            │
│                                     │                           │
│ ┌─────────────────────────────────┐ │ ┌───────────────────────┐ │
│ │  Mini Card: Status + Sync       │ │ │                       │ │
│ │  [Conectado ✓] [Atualizar]      │ │ │   SocialFunnel        │ │
│ │  + Input de Investimento R$     │ │ │   Analysis            │ │
│ └─────────────────────────────────┘ │ │                       │ │
│                                     │ │   (sticky top)        │ │
│ ┌─────────────────────────────────┐ │ │                       │ │
│ │   SocialInsightsCards (2x2)     │ │ │   - Alcance           │ │
│ │   Visualizações | Alcance       │ │ │   - Visitas           │ │
│ │   Interações   | Seguidores     │ │ │   - Cliques           │ │
│ └─────────────────────────────────┘ │ │   - Novos seg.        │ │
│                                     │ │   - Interesse         │ │
│ ┌─────────────────────────────────┐ │ │   - Churn             │ │
│ │   SocialQuickStats              │ │ │   - Custo/seg         │ │
│ │   (6 mini cards horizontais)    │ │ │   - Gargalo           │ │
│ └─────────────────────────────────┘ │ │                       │ │
│                                     │ └───────────────────────┘ │
└─────────────────────────────────────┴───────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                 Gráficos (full width)                            │
│   SocialFollowersEvolutionChart                                  │
│   SocialAnnualOverview                                           │
│   SocialMonthlyEvolutionChart                                    │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────┬───────────────────────────────────┐
│      AI Insights Card       │       Profile Analyzer            │
└─────────────────────────────┴───────────────────────────────────┘
```

---

## Componentes a Criar/Modificar

### 1. Novo: `SocialConnectionCard.tsx`
Card compacto com apenas:
- Badge de status (Conectado/Não conectado)
- Botão "Atualizar" para sincronizar
- Última sincronização
- Input de investimento em impulsionamento (R$)

### 2. Modificar: `SocialConsultingPage.tsx`
- Reorganizar em grid de 2 colunas (lg:grid-cols-5)
- Coluna esquerda (lg:col-span-3): Cards de métricas
- Coluna direita (lg:col-span-2): FunnelAnalysis com sticky

### 3. Deprecar: `SocialInstagramDataCard.tsx`
- Remover da página (dados já nos InsightsCards)
- Manter arquivo para referência histórica

---

## Detalhes Técnicos

### Novo componente `SocialConnectionCard.tsx`

```tsx
// Componente compacto para status + investimento
export function SocialConnectionCard({
  month,
  year,
  boostSpend,
  onBoostSpendChange,
}: Props) {
  const { integrationStatus, syncMonth, isSyncing } = useSocialInstagramSync();
  
  return (
    <Card className="glass-card">
      <CardContent className="p-4">
        {/* Status row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Instagram className="h-4 w-4 text-pink-500" />
            <span className="text-sm font-medium">Instagram</span>
            <Badge>Conectado</Badge>
          </div>
          <Button size="sm" onClick={syncMonth}>
            <RefreshCw /> Atualizar
          </Button>
        </div>
        
        {/* Investment row */}
        <div className="flex items-center justify-between pt-3 border-t">
          <span className="text-sm text-foreground/70">
            Impulsionamento do mês
          </span>
          <div className="flex items-center gap-2">
            <span>R$</span>
            <Input 
              value={boostSpend} 
              onChange={onBoostSpendChange}
              className="w-24"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
```

### Layout da página atualizado

```tsx
// SocialConsultingPage.tsx
<div className="space-y-4">
  <SocialConsultingHeader ... />
  
  {/* Main 2-column layout */}
  <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
    {/* Left column - Metrics */}
    <div className="lg:col-span-3 space-y-4">
      {/* Connection + Investment */}
      <SocialConnectionCard
        month={month}
        year={year}
        boostSpend={formData.boost_spend}
        onBoostSpendChange={handleBoostSpendChange}
      />
      
      {/* Instagram Insights Grid */}
      <SocialInsightsCards ... />
      
      {/* Quick Stats */}
      <SocialQuickStats ... />
    </div>
    
    {/* Right column - Funnel (sticky) */}
    <div className="lg:col-span-2">
      <div className="lg:sticky lg:top-20">
        <SocialFunnelAnalysis ... />
      </div>
    </div>
  </div>
  
  {/* Charts (full width) */}
  <SocialFollowersEvolutionChart ... />
  <SocialAnnualOverview ... />
  <SocialMonthlyEvolutionChart ... />
  
  {/* AI Tools */}
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
    <SocialAIInsightCard ... />
    <SocialProfileAnalyzer />
  </div>
</div>
```

---

## Benefícios do Novo Layout

1. **Hierarquia clara**: Métricas à esquerda, análise à direita
2. **Funil sempre visível**: Com `sticky`, a leitura do funil acompanha o scroll
3. **Sem duplicação**: Card de dados removido (já temos InsightsCards)
4. **Investimento acessível**: Input de R$ no topo, fácil de preencher
5. **Densidade otimizada**: Menos scroll, mais informação por viewport

---

## Arquivos a Modificar

| Arquivo | Ação |
|---------|------|
| **Novo** `src/components/social/SocialConnectionCard.tsx` | Criar card compacto |
| `src/pages/app/SocialConsultingPage.tsx` | Reorganizar layout 2 colunas |
| `src/components/social/index.ts` | Exportar novo componente |
