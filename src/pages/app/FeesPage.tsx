import { useState } from "react";
import { AccountLayout } from "@/components/layouts/AccountLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar, RefreshCw, BarChart3, Settings2, CreditCard } from "lucide-react";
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
import { usePaymentFees, calculateFeesDateRange, FeesPeriodOption } from "@/hooks/usePaymentFees";

const PERIOD_OPTIONS: { value: FeesPeriodOption; label: string }[] = [
  { value: "last7days", label: "Últimos 7 dias" },
  { value: "last30days", label: "Últimos 30 dias" },
  { value: "currentMonth", label: "Mês atual" },
  { value: "lastMonth", label: "Mês anterior" },
];

export default function FeesPage() {
  const [period, setPeriod] = useState<FeesPeriodOption>("last30days");
  const [activeTab, setActiveTab] = useState("overview");
  
  const dateRange = calculateFeesDateRange(period);
  const { data, isLoading, refetch } = usePaymentFees(dateRange);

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
            <Select value={period} onValueChange={(v) => setPeriod(v as FeesPeriodOption)}>
              <SelectTrigger className="w-[180px]">
                <Calendar className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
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
            <div className="grid gap-6 lg:grid-cols-2">
              {/* By Payment Method */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Por Meio de Pagamento</h3>
                <FeesMethodTable data={data?.byPaymentMethod || []} isLoading={isLoading} />
              </div>

              {/* By Installments */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Por Parcelas (Cartão)</h3>
                <FeesInstallmentsTable data={data?.byInstallments || []} isLoading={isLoading} />
              </div>
            </div>

            {/* Actionable Chips - TODO: Add logic */}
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
