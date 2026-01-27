

## Plano: Adicionar Configuração de Segmento de Mercado

### Problema

Os benchmarks de mercado estão atualmente hardcoded para "Moda/Varejo", mas cada e-commerce tem um segmento específico com métricas de referência diferentes.

### Solução

Adicionar campo `segment` na tabela `ecommerce_accounts` e usar esse valor para ajustar os benchmarks dinamicamente nos insights de IA.

---

### 1. Alteração no Banco de Dados

Adicionar coluna `segment` na tabela `ecommerce_accounts`:

```sql
ALTER TABLE public.ecommerce_accounts 
ADD COLUMN segment TEXT DEFAULT 'fashion';
```

---

### 2. Definir Segmentos Disponíveis

Criar constante em `src/lib/constants.ts`:

```typescript
export const ECOMMERCE_SEGMENTS = [
  { value: "fashion", label: "Moda e Acessórios" },
  { value: "beauty", label: "Beleza e Cosméticos" },
  { value: "electronics", label: "Eletrônicos" },
  { value: "home", label: "Casa e Decoração" },
  { value: "food", label: "Alimentos e Bebidas" },
  { value: "health", label: "Saúde e Suplementos" },
  { value: "sports", label: "Esportes e Fitness" },
  { value: "kids", label: "Infantil e Bebê" },
  { value: "pet", label: "Pet Shop" },
  { value: "books", label: "Livros e Papelaria" },
  { value: "auto", label: "Automotivo" },
  { value: "other", label: "Outro" },
] as const;
```

---

### 3. Definir Benchmarks por Segmento

Criar objeto `SEGMENT_BENCHMARKS` em `src/lib/constants.ts`:

```typescript
export const SEGMENT_BENCHMARKS = {
  fashion: {
    convRate: { low: 1.0, avg: 2.5, high: 4.0 },
    ticket: { low: 150, avg: 350, high: 600 },
    roas: { low: 2.0, avg: 4.0, high: 8.0 },
    cps: { low: 0.5, avg: 1.5, high: 3.0 },
    label: "Moda e Acessórios"
  },
  beauty: {
    convRate: { low: 1.5, avg: 3.0, high: 5.0 },
    ticket: { low: 80, avg: 180, high: 350 },
    roas: { low: 2.5, avg: 5.0, high: 10.0 },
    cps: { low: 0.3, avg: 1.0, high: 2.0 },
    label: "Beleza e Cosméticos"
  },
  electronics: {
    convRate: { low: 0.8, avg: 1.8, high: 3.0 },
    ticket: { low: 300, avg: 800, high: 2000 },
    roas: { low: 1.5, avg: 3.0, high: 6.0 },
    cps: { low: 1.0, avg: 2.5, high: 5.0 },
    label: "Eletrônicos"
  },
  // ... demais segmentos
} as const;
```

---

### 4. Atualizar Página de Configurações

Modificar `src/pages/app/SettingsPage.tsx`:

| Mudança | Descrição |
|---------|-----------|
| Novo campo no formData | Adicionar `segment` ao estado |
| Select de Segmento | Dropdown com opções de `ECOMMERCE_SEGMENTS` |
| handleSave | Incluir `segment` no update |
| Exibição readonly | Mostrar segmento quando não está editando |

```typescript
// formData
const [formData, setFormData] = useState({
  name: "",
  platform: "",
  timezone: "",
  currency: "",
  segment: "", // NOVO
});

// No grid de edição (após currency):
<div className="space-y-2">
  <Label>Segmento de Mercado</Label>
  <Select
    value={formData.segment}
    onValueChange={(v) => setFormData({ ...formData, segment: v })}
  >
    <SelectTrigger>
      <SelectValue placeholder="Selecione o segmento" />
    </SelectTrigger>
    <SelectContent>
      {ECOMMERCE_SEGMENTS.map((s) => (
        <SelectItem key={s.value} value={s.value}>
          {s.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
</div>
```

---

### 5. Atualizar ContextualInsightsCard

Modificar `src/components/overview/ContextualInsightsCard.tsx`:

1. Receber `segment` via props (vindo do `currentAccount`)
2. Buscar benchmarks do `SEGMENT_BENCHMARKS[segment]`
3. Exibir nome do segmento no tooltip de referência

```typescript
// Props
interface ContextualInsightsCardProps {
  context: InsightContext;
  year: number;
  month: number;
  currentDay: number;
  daysInMonth: number;
  mtdData: MtdData;
  contextData?: Record<string, unknown>;
  segment?: string; // NOVO
}

// Uso
const benchmarks = SEGMENT_BENCHMARKS[segment || "fashion"] || SEGMENT_BENCHMARKS.fashion;

// Rodapé do tooltip
<div className="pt-2 border-t border-border/30 text-[10px] text-muted-foreground">
  Referência: E-commerce Brasil ({benchmarks.label}). Valores podem variar.
</div>
```

---

### 6. Passar Segmento nas Abas

Atualizar cada aba para passar o `segment` do `currentAccount`:

| Arquivo | Mudança |
|---------|---------|
| `SalesTab.tsx` | Adicionar `segment={currentAccount?.segment}` |
| `TrafficTab.tsx` | Adicionar `segment={currentAccount?.segment}` |
| `OverviewPage.tsx` | Adicionar `segment={currentAccount?.segment}` |
| `MonthlyTrendsSection.tsx` | Adicionar `segment={currentAccount?.segment}` |

---

### 7. Atualizar Prompt da IA (Edge Function)

Modificar `generate-contextual-insights/index.ts` para receber o segmento e ajustar o contexto:

```typescript
interface RequestBody {
  context: string;
  // ... campos existentes
  segment?: string; // NOVO
}

// No prompt
const segmentLabel = SEGMENT_LABELS[segment] || "E-commerce geral";
const systemPrompt = `Você é um analista de e-commerce especializado no segmento ${segmentLabel}...`;
```

---

### Resumo das Mudanças

| Arquivo | Tipo | Descrição |
|---------|------|-----------|
| **Migration** | Criar | `ALTER TABLE ecommerce_accounts ADD COLUMN segment TEXT` |
| `src/lib/constants.ts` | Modificar | Adicionar `ECOMMERCE_SEGMENTS` e `SEGMENT_BENCHMARKS` |
| `src/pages/app/SettingsPage.tsx` | Modificar | Adicionar campo Segmento no formulário |
| `src/components/overview/ContextualInsightsCard.tsx` | Modificar | Usar benchmarks dinâmicos por segmento |
| `src/components/sales/SalesTab.tsx` | Modificar | Passar segment para o card |
| `src/components/traffic/TrafficTab.tsx` | Modificar | Passar segment para o card |
| `src/pages/app/OverviewPage.tsx` | Modificar | Passar segment para o card |
| `src/components/overview/MonthlyTrendsSection.tsx` | Modificar | Passar segment para o card |
| `supabase/functions/generate-contextual-insights/index.ts` | Modificar | Contextualizar prompts por segmento |

---

### Resultado Esperado

| Antes | Depois |
|-------|--------|
| Benchmarks fixos para Moda/Varejo | Benchmarks ajustados por segmento |
| Tooltip: "E-commerce Brasil (Moda/Varejo)" | Tooltip: "E-commerce Brasil (Beleza e Cosméticos)" |
| IA sem contexto de segmento | IA menciona "No segmento de eletrônicos..." |
| Configurações sem segmento | Dropdown para selecionar segmento da loja |

