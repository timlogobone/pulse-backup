import React, { useState, useMemo, useCallback } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin } from "lucide-react";
import { useApp } from "@/contexts/AppContext";
import {
  useRegionalAdsPerformance,
  RegionalPerformanceData,
  BrazilianRegion,
} from "@/hooks/useRegionalAdsPerformance";
import {
  RegionalAdvancedFilters,
  RegionalKPICards,
  RegionalActionChips,
  RegionalPriorityQuadrant,
  RegionalEnrichedTable,
  RegionalCognitiveCard,
  RegionalPacingCard,
  RegionalCostsAccordion,
  RegionalExportButton,
  RegionalStateSheet,
  calculateQuadrantCounts,
} from "@/components/regional";
import type { CostSettings } from "@/components/regional";
import { DateRange } from "react-day-picker";
import { AdProvider, QuadrantType, PERIOD_PRESETS } from "@/lib/regionalConstants";
import { startOfMonth, subDays } from "date-fns";

// Helper to convert period preset to date range
function getDateRangeFromPreset(preset: string): { startDate: Date; endDate: Date } | null {
  const today = new Date();
  today.setHours(23, 59, 59, 999);

  switch (preset) {
    case "today":
      const todayStart = new Date(today);
      todayStart.setHours(0, 0, 0, 0);
      return { startDate: todayStart, endDate: today };
    case "yesterday":
      const yesterday = subDays(today, 1);
      yesterday.setHours(0, 0, 0, 0);
      const yesterdayEnd = new Date(yesterday);
      yesterdayEnd.setHours(23, 59, 59, 999);
      return { startDate: yesterday, endDate: yesterdayEnd };
    case "7d":
      return { startDate: subDays(today, 6), endDate: today };
    case "14d":
      return { startDate: subDays(today, 13), endDate: today };
    case "30d":
      return { startDate: subDays(today, 29), endDate: today };
    case "mtd":
      return { startDate: startOfMonth(today), endDate: today };
    default:
      return null;
  }
}

export default function RegionalAdsPage() {
  const { currentAccount } = useApp();
  
  // Filter states
  const [periodPreset, setPeriodPreset] = useState("30d");
  const [customDateRange, setCustomDateRange] = useState<DateRange | undefined>(undefined);
  const [regionFilter, setRegionFilter] = useState<BrazilianRegion | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState<AdProvider>("consolidado");
  const [activeChip, setActiveChip] = useState<QuadrantType | null>(null);
  
  // UI states
  const [selectedState, setSelectedState] = useState<RegionalPerformanceData | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [costSettings, setCostSettings] = useState<CostSettings>({
    enableFreight: false,
    enableCardFees: false,
    cardFeePercent: 3.5,
  });
  
  // AI states
  const [aiInsights, setAiInsights] = useState<{
    summary: string[];
    risks: string[];
    opportunities: string[];
    actions: { action: string; priority: "high" | "medium" | "low" }[];
  } | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [lastAiGeneratedAt, setLastAiGeneratedAt] = useState<Date | undefined>(undefined);

  // Compute effective dates for the hook
  const hookParams = useMemo(() => {
    if (periodPreset === "custom" && customDateRange?.from && customDateRange?.to) {
      return {
        startDate: customDateRange.from,
        endDate: customDateRange.to,
        regionFilter,
      };
    }
    
    const presetRange = getDateRangeFromPreset(periodPreset);
    if (presetRange) {
      return {
        startDate: presetRange.startDate,
        endDate: presetRange.endDate,
        regionFilter,
      };
    }
    
    return {
      days: 30,
      regionFilter,
    };
  }, [periodPreset, customDateRange, regionFilter]);

  const { data, comparison, nationalAverages, isLoading, totals } = useRegionalAdsPerformance(hookParams);

  // Filter data by provider
  const filteredData = useMemo(() => {
    if (providerFilter === "consolidado") {
      return data;
    }
    
    // Filter to show only states with spend from selected provider
    return data.map((item) => {
      let providerSpend = 0;
      switch (providerFilter) {
        case "meta":
          providerSpend = item.spendMeta;
          break;
        case "google":
          providerSpend = item.spendGoogle;
          break;
        case "tiktok":
          providerSpend = item.spendTiktok;
          break;
      }
      
      return {
        ...item,
        estimatedSpend: providerSpend,
        roas: providerSpend > 0 ? item.revenue / providerSpend : 0,
        marginPct: item.revenue > 0 ? (providerSpend / item.revenue) * 100 : 0,
        cac: item.newCustomers > 0 ? providerSpend / item.newCustomers : 0,
        cpa: item.orders > 0 ? providerSpend / item.orders : 0,
      };
    }).filter((item) => item.estimatedSpend > 0 || item.revenue > 0);
  }, [data, providerFilter]);

  // Calculate totals for filtered data
  const filteredTotals = useMemo(() => {
    const totalRevenue = filteredData.reduce((acc, s) => acc + s.revenue, 0);
    const totalSpend = filteredData.reduce((acc, s) => acc + s.estimatedSpend, 0);
    return { totalRevenue, totalSpend };
  }, [filteredData]);

  // Calculate quadrant counts
  const quadrantCounts = useMemo(() => {
    return calculateQuadrantCounts(filteredData, filteredTotals.totalRevenue, filteredTotals.totalSpend);
  }, [filteredData, filteredTotals]);

  const handleStateClick = useCallback((state: RegionalPerformanceData) => {
    setSelectedState(state);
  }, []);

  const handleChipClick = useCallback((chip: QuadrantType | null) => {
    setActiveChip(chip);
  }, []);

  const handleGenerateAI = useCallback(async () => {
    setIsAiLoading(true);
    
    // Simulate AI generation - replace with actual API call
    await new Promise((resolve) => setTimeout(resolve, 2000));
    
    // Mock insights - replace with actual AI response
    setAiInsights({
      summary: [
        `**SP** lidera com ${((filteredData.find(d => d.state === "SP")?.revenue || 0) / filteredTotals.totalRevenue * 100).toFixed(1)}% das vendas, mas margem ads de ${(filteredData.find(d => d.state === "SP")?.marginPct || 0).toFixed(1)}% pode ser otimizada.`,
        `${quadrantCounts.escalar} UFs no quadrante "Escalar" representam oportunidade de crescimento imediato.`,
        `${quadrantCounts.cortar} UFs precisam de atenção urgente - considerar redução de investimento.`,
      ],
      risks: [
        `UFs com margem ads acima de 25% estão comprometendo a rentabilidade geral.`,
        `Concentração excessiva de investimento em poucos estados pode limitar escala.`,
      ],
      opportunities: [
        `Estados do Sul apresentam boa eficiência e potencial de expansão.`,
        `Região Nordeste tem baixo custo por aquisição e pode ser testada com mais verba.`,
      ],
      actions: [
        { action: "Aumentar verba em UFs eficientes (+15%)", priority: "high" },
        { action: "Revisar criativos para UFs com baixo CVR", priority: "medium" },
        { action: "Segmentar campanhas por região", priority: "medium" },
        { action: "Criar campanha dedicada para teste em novos estados", priority: "low" },
      ],
    });
    
    setLastAiGeneratedAt(new Date());
    setIsAiLoading(false);
  }, [filteredData, filteredTotals, quadrantCounts]);

  // Get period label for export
  const periodLabel = useMemo(() => {
    if (periodPreset === "custom" && customDateRange?.from && customDateRange?.to) {
      return `${customDateRange.from.toLocaleDateString("pt-BR")} - ${customDateRange.to.toLocaleDateString("pt-BR")}`;
    }
    return PERIOD_PRESETS.find((p) => p.value === periodPreset)?.label || periodPreset;
  }, [periodPreset, customDateRange]);

  return (
    <AppLayout>
      <div className="flex flex-col gap-6 p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <PageHeader
            title="Performance Regional de Ads"
            description={`Painel de decisão regional • ${currentAccount?.name || "..."}`}
            breadcrumbs={[
              { label: "Analisar" },
              { label: "Performance Regional" },
            ]}
          />
          <div className="flex items-center gap-2">
            <RegionalExportButton
              data={filteredData}
              filters={{
                period: periodLabel,
                provider: providerFilter,
                region: regionFilter,
                chip: activeChip,
              }}
            />
          </div>
        </div>

        {/* Advanced Filters */}
        <RegionalAdvancedFilters
          periodPreset={periodPreset}
          setPeriodPreset={setPeriodPreset}
          customDateRange={customDateRange}
          setCustomDateRange={setCustomDateRange}
          regionFilter={regionFilter}
          setRegionFilter={setRegionFilter}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          providerFilter={providerFilter}
          setProviderFilter={setProviderFilter}
        />

        {/* KPI Cards */}
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <RegionalKPICards
            comparison={comparison}
            sessionsTotal={totals?.totalSessions}
            conversionRateTotal={totals?.avgConversionRate}
          />
        )}

        {/* Action Chips */}
        {!isLoading && filteredData.length > 0 && (
          <RegionalActionChips
            counts={quadrantCounts}
            activeChip={activeChip}
            onChipClick={handleChipClick}
          />
        )}

        {/* IA Cognitive Card */}
        <RegionalCognitiveCard
          isLoading={isAiLoading}
          insights={aiInsights}
          onGenerate={handleGenerateAI}
          lastGeneratedAt={lastAiGeneratedAt}
        />

        {/* Priority Quadrant + Pacing */}
        {!isLoading && filteredData.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RegionalPriorityQuadrant
              data={filteredData}
              onStateClick={handleStateClick}
              totalRevenue={filteredTotals.totalRevenue}
            />
            <RegionalPacingCard
              data={filteredData}
              totalRevenue={filteredTotals.totalRevenue}
              totalSpend={filteredTotals.totalSpend}
            />
          </div>
        )}

        {/* Costs Accordion */}
        <RegionalCostsAccordion
          settings={costSettings}
          onSettingsChange={setCostSettings}
        />

        {/* Main Table */}
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-[400px]" />
          </div>
        ) : filteredData.length > 0 ? (
          <RegionalEnrichedTable
            data={filteredData}
            searchQuery={searchQuery}
            onStateClick={handleStateClick}
            showDetails={showDetails}
            onToggleDetails={() => setShowDetails(!showDetails)}
            totalRevenue={filteredTotals.totalRevenue}
            totalSpend={filteredTotals.totalSpend}
            costSettings={costSettings}
            activeChip={activeChip}
          />
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <MapPin className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Nenhum dado regional encontrado para o período selecionado.</p>
            <p className="text-sm mt-1">
              Verifique se há pedidos com informação de estado no período.
            </p>
          </div>
        )}

        {/* State Details Sheet */}
        <RegionalStateSheet
          isOpen={!!selectedState}
          onClose={() => setSelectedState(null)}
          state={selectedState}
          nationalAverages={nationalAverages}
        />
      </div>
    </AppLayout>
  );
}
