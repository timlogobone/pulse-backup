import { useState } from "react";
import { AccountLayout } from "@/components/layouts/AccountLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Calendar as CalendarIcon, RefreshCw, BarChart3, Settings2, CreditCard } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DateRange } from "react-day-picker";
import { 
  FeesKPICards, 
  FeesMethodTable, 
  FeesInstallmentsTable, 
  FeesTimeChart, 
  FeesDistributionChart,
  FeesSimulator,
  FeesCognitiveCard,
  FeesConfigForm 
} from "@/components/fees";
import { FeesBreakdownSummary } from "@/components/fees/FeesBreakdownSummary";
import { usePaymentFees, calculateFeesDateRange, FeesPeriodOption, FeesDateRange } from "@/hooks/usePaymentFees";

const PERIOD_OPTIONS: { value: FeesPeriodOption; label: string }[] = [
  { value: "last7days", label: "Últimos 7 dias" },
  { value: "last14days", label: "Últimos 14 dias" },
  { value: "last30days", label: "Últimos 30 dias" },
  { value: "last60days", label: "Últimos 60 dias" },
  { value: "last90days", label: "Últimos 90 dias" },
  { value: "currentMonth", label: "Mês atual" },
  { value: "lastMonth", label: "Mês anterior" },
  { value: "custom", label: "Personalizado" },
];

export default function FeesPage() {
  const [period, setPeriod] = useState<FeesPeriodOption>("last30days");
  const [activeTab, setActiveTab] = useState("overview");
  const [customDateRange, setCustomDateRange] = useState<DateRange | undefined>(undefined);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  
  // Calculate date range based on period selection
  const getDateRange = (): FeesDateRange => {
    if (period === "custom" && customDateRange?.from && customDateRange?.to) {
      return { from: customDateRange.from, to: customDateRange.to };
    }
    return calculateFeesDateRange(period);
  };

  const dateRange = getDateRange();
  const { data, isLoading, refetch } = usePaymentFees(dateRange);

  const handlePeriodChange = (value: string) => {
    const newPeriod = value as FeesPeriodOption;
    setPeriod(newPeriod);
    if (newPeriod === "custom") {
      setIsCalendarOpen(true);
    }
  };

  const handleDateRangeSelect = (range: DateRange | undefined) => {
    setCustomDateRange(range);
    if (range?.from && range?.to) {
      setIsCalendarOpen(false);
    }
  };

  const getDisplayLabel = (): string => {
    if (period === "custom" && customDateRange?.from && customDateRange?.to) {
      return `${format(customDateRange.from, "dd/MM", { locale: ptBR })} - ${format(customDateRange.to, "dd/MM", { locale: ptBR })}`;
    }
    return PERIOD_OPTIONS.find(p => p.value === period)?.label || "Últimos 30 dias";
  };

  return (
    <AccountLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Taxas de Pagamento</h1>
            <p className="text-muted-foreground">
              Análise de taxas de gateway, parcelamento e impacto na margem
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            {period === "custom" ? (
              <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-[240px] justify-start">
                    <CalendarIcon className="h-4 w-4 mr-2" />
                    {customDateRange?.from && customDateRange?.to 
                      ? getDisplayLabel()
                      : "Selecione o período"
                    }
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    mode="range"
                    selected={customDateRange}
                    onSelect={handleDateRangeSelect}
                    numberOfMonths={2}
                    locale={ptBR}
                    disabled={{ after: new Date() }}
                  />
                </PopoverContent>
              </Popover>
            ) : (
              <Select value={period} onValueChange={handlePeriodChange}>
                <SelectTrigger className="w-[180px]">
                  <CalendarIcon className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERIOD_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {period === "custom" && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setPeriod("last30days")}
                className="text-xs"
              >
                Limpar
              </Button>
            )}
            
            <Button variant="outline" size="icon" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="overview" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              Visão Geral
            </TabsTrigger>
            <TabsTrigger value="breakdown" className="gap-2">
              <CreditCard className="h-4 w-4" />
              Parcelas & Meios
            </TabsTrigger>
            <TabsTrigger value="config" className="gap-2">
              <Settings2 className="h-4 w-4" />
              Configurar Taxas
            </TabsTrigger>
          </TabsList>

          {/* Tab: Overview */}
          <TabsContent value="overview" className="space-y-6 mt-6">
            {/* AI Cognitive Card */}
            <FeesCognitiveCard 
              totals={data?.totals}
              byPaymentMethod={data?.byPaymentMethod || []}
              byInstallments={data?.byInstallments || []}
              dateRange={dateRange}
            />

            {/* KPI Cards */}
            <FeesKPICards totals={data?.totals} isLoading={isLoading} />

            {/* Charts Row */}
            <div className="grid gap-6 lg:grid-cols-2">
              <FeesTimeChart data={data?.dailyFees || []} isLoading={isLoading} />
              <FeesDistributionChart data={data?.byPaymentMethod || []} isLoading={isLoading} />
            </div>

            {/* Simulator */}
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <FeesMethodTable data={data?.byPaymentMethod || []} isLoading={isLoading} />
              </div>
              <FeesSimulator data={data} />
            </div>
          </TabsContent>

          {/* Tab: Breakdown */}
          <TabsContent value="breakdown" className="space-y-6 mt-6">
            {/* Summary Cards */}
            <FeesBreakdownSummary 
              byPaymentMethod={data?.byPaymentMethod || []} 
              byInstallments={data?.byInstallments || []} 
            />

            <div className="grid gap-6 lg:grid-cols-2">
              {/* By Payment Method */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Por Meio de Pagamento</h3>
                <FeesMethodTable data={data?.byPaymentMethod || []} isLoading={isLoading} />
              </div>

              {/* By Installments */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Por Parcelas (Cartão)</h3>
                <FeesInstallmentsTable data={data?.byInstallments || []} isLoading={isLoading} />
              </div>
            </div>

            {/* Actionable Chips */}
            <div className="flex flex-wrap gap-2">
              {data?.byPaymentMethod?.some(m => m.method === 'pix' && m.feesPct > 1.5) && (
                <Button variant="destructive" size="sm" className="gap-2">
                  ⚠️ Pix está caro ({data.byPaymentMethod.find(m => m.method === 'pix')?.feesPct.toFixed(2)}%)
                </Button>
              )}
              {data?.byInstallments?.some(i => i.installments >= 10 && i.feesPct > 12) && (
                <Button variant="outline" size="sm" className="gap-2 border-destructive text-destructive">
                  🔥 12x drenando margem
                </Button>
              )}
            </div>
          </TabsContent>

          {/* Tab: Config */}
          <TabsContent value="config" className="space-y-6 mt-6">
            <div className="max-w-4xl">
              <h3 className="text-lg font-semibold mb-4">Configurar Taxas por Gateway</h3>
              <FeesConfigForm onSaved={() => refetch()} />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AccountLayout>
  );
}
