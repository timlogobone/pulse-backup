import React, { useState, useMemo } from "react";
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
  RegionalFilters,
  RegionalSummaryCards,
  RegionalPerformanceTable,
  RegionalStateSheet,
} from "@/components/regional";
import { DateRange } from "react-day-picker";

export default function RegionalAdsPage() {
  const { currentAccount } = useApp();
  const [days, setDays] = useState(30);
  const [regionFilter, setRegionFilter] = useState<BrazilianRegion | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedState, setSelectedState] = useState<RegionalPerformanceData | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [customDateRange, setCustomDateRange] = useState<DateRange | undefined>(undefined);

  // Compute effective dates for the hook
  const hookParams = useMemo(() => {
    if (customDateRange?.from && customDateRange?.to) {
      return {
        startDate: customDateRange.from,
        endDate: customDateRange.to,
        regionFilter,
      };
    }
    return {
      days,
      regionFilter,
    };
  }, [days, regionFilter, customDateRange]);

  const { data, comparison, nationalAverages, isLoading } = useRegionalAdsPerformance(hookParams);

  const handleStateClick = (state: RegionalPerformanceData) => {
    setSelectedState(state);
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-6 p-6">
        {/* Header */}
        <PageHeader
          title="Performance Regional de Ads"
          description={`Análise de investimento e eficiência por estado • ${currentAccount?.name || "..."}`}
          breadcrumbs={[
            { label: "Analisar" },
            { label: "Performance Regional" },
          ]}
        />

        {/* Filters */}
        <RegionalFilters
          days={days}
          setDays={setDays}
          regionFilter={regionFilter}
          setRegionFilter={setRegionFilter}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          customDateRange={customDateRange}
          setCustomDateRange={setCustomDateRange}
        />

        {/* Summary Cards */}
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <RegionalSummaryCards comparison={comparison} />
        )}

        {/* Main Table */}
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-[400px]" />
          </div>
        ) : data.length > 0 ? (
          <RegionalPerformanceTable
            data={data}
            searchQuery={searchQuery}
            onStateClick={handleStateClick}
            showDetails={showDetails}
            onToggleDetails={() => setShowDetails(!showDetails)}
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
