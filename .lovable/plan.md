

# Melhorias no Card de IA Cognitiva e Alavanca do Dia

## Problemas identificados

1. **Diagnostico repetitivo** -- o card repete numeros que ja estao visiveis nos KPIs da tela
2. **"Confianca: media" confuso** -- nao fica claro o que significa para o usuario
3. **Texto corrido + tudo vermelho** -- severidade colorindo tudo de vermelho sem clareza, texto sem formatacao
4. **Checklist sem integracao com Tarefas** -- checklist e descartavel, deveria poder virar tarefa no board
5. **Alavanca do Dia** precisa de analise e sugestao melhores
6. **Posicao na pagina** -- cards extensos (IA + Alavanca) devem ir para o final

---

## Mudancas planejadas

### 1. Prompt da IA (Edge Function)

**Arquivo:** `supabase/functions/generate-daily-insights/index.ts`

- Instruir a IA a **nao repetir numeros que ja estao nos KPIs** (receita MTD, ROAS, etc.)
- Diagnostico deve focar em **interpretacao**: "o que os numeros significam", "qual a tendencia", "comparacao com semanas anteriores"
- Riscos devem ser **prescritivos**: o que pode quebrar e o que fazer
- Acoes com formato bullet claro (P0/P1/P2), cada uma em 1 linha
- Checklist com itens mais especificos e acionaveis (baseados nos dados reais, nao genericos)
- Remover "confianca" do header visivel -- mover para tooltip ou rodape discreto

### 2. UI do MorningBriefing - Formatacao e cores

**Arquivo:** `src/components/daily/MorningBriefing.tsx`

- **Severidade nao colore o card inteiro** -- usar apenas um badge/dot pequeno de cor, fundo neutro para todos os cards
- **Texto formatado com bullets reais** -- parsear `\n` em `<li>` dentro de listas, nao como `<p>` corrido
- **"Confianca"** sai do header, vai para um tooltip no icone de info (ou removido completamente)
- Diagnostico, Riscos, Acoes ficam em fundo neutro (`bg-muted/10 border-border/50`) com apenas um indicador lateral colorido (barra esquerda)

### 3. Checklist com botao "Criar Tarefa"

**Arquivo:** `src/components/daily/MorningBriefing.tsx`

- Cada item do checklist ganha um botao discreto (icone `+` ou `ListPlus`) que ao clicar cria uma tarefa no board via `useTasks().createTask`
- Ao criar, mostra toast "Tarefa criada!" e marca visualmente o item como enviado
- Importar e usar o hook `useTasks` dentro do MorningBriefing

### 4. Alavanca do Dia - Analise melhorada

**Arquivo:** `src/components/daily/DailyLeverCard.tsx`

- Adicionar **contexto semanal**: comparar a alavanca com a semana anterior (ex: "Conversao caiu 15% vs W2")
- Adicionar **sugestao mais prescritiva**: ao inves de "Subir conversao de X para Y", sugerir acoes concretas baseadas no tipo de alavanca:
  - Trafego: "Revisar CPS por canal, redistribuir budget para canal com melhor CPS"
  - Conversao: "Revisar checkout, testar oferta diferente, verificar velocidade do site"
  - Ticket: "Ativar kit/bundle, revisar cross-sell, testar frete gratis acima de R$ X"
  - Investimento: "Escalar gradualmente (+20%/dia max), priorizar canal com melhor ROAS"
- Adicionar um **mini impacto visual**: barra de progresso mostrando "atual vs ideal"

### 5. Reordenacao da pagina

**Arquivo:** `src/pages/app/DailyPage.tsx`

Ordem atual:
1. Cenario Planejado
2. **IA Cognitiva (Morning Briefing)** 
3. **Alertas + Alavanca do Dia**
4. Tabela Diaria
5. Planning Section
6. Budget Evolution
7. Charts

Nova ordem:
1. Cenario Planejado
2. Alertas (so alertas, sem alavanca)
3. Tabela Diaria
4. Planning Section
5. Budget Evolution
6. Charts
7. **Alavanca do Dia** (movido para baixo)
8. **IA Cognitiva (Morning Briefing)** (movido para baixo)

---

## Detalhes tecnicos

### Edge Function -- Ajustes no prompt

```
Regras adicionais:
- NAO repita numeros brutos (receita MTD, ROAS, pedidos) que ja estao nos KPIs da tela
- Foque em INTERPRETACAO: tendencias, comparacoes semanais, anomalias
- Diagnostico: "O que isso significa" e nao "Receita e R$ X"
- Cada bullet de acao deve ter max 1 linha
- Checklist: itens especificos ao contexto (ex: "Revisar campanha Meta que gastou R$ X com ROAS abaixo de Y")
```

### MorningBriefing -- Nova estrutura visual

- Cards com `bg-card border-border/50` (neutro) + barra lateral colorida de 3px (`border-l-3 border-l-amber-500`)
- Mensagem parseada: split por `\n`, renderizar como `<ul><li>` 
- Confianca: tooltip via `<Tooltip>` no header (nao texto inline)
- Checklist: grid com botao `ListPlus` por item, integrado com `useTasks`

### DailyLeverCard -- Enriquecimento

- Receber `weeklyMetrics` como prop adicional para contexto semanal
- Map de sugestoes prescritivas por tipo de alavanca (objeto estatico)
- Barra de progresso (`<Progress>`) mostrando atual/ideal

### DailyPage -- Reordenacao

- Mover `<MorningBriefing>` e `<DailyLeverCard>` para apos os charts, no final do `<div className="space-y-6">`

