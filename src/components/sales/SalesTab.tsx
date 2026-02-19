import React, { useState, useMemo } from "react";
import { useSalesAnalysis } from "@/hooks/useSalesAnalysis";
import { useProductAnalysis } from "@/hooks/useProductAnalysis";
import { SalesFilters } from "./SalesFilters";
import { SalesSummaryCards } from "./SalesSummaryCards";
import { SalesMainCharts } from "./SalesMainCharts";
import { SalesBreakdownCharts } from "./SalesBreakdownCharts";
import { SalesTicketChart } from "./SalesTicketChart";
import { SalesRegionStateTables } from "./SalesRegionStateTables";
import { SalesProfitableDaysChart } from "./SalesProfitableDaysChart";
import { SalesDailyTable } from "./SalesDailyTable";
import { SalesConversionChart } from "./SalesConversionChart";
import { SalesCategoryTable } from "./SalesCategoryTable";
import { SalesCityTable } from "./SalesCityTable";
import { SalesWeekdayConversionChart } from "./SalesWeekdayConversionChart";
import { SalesPaymentApprovalTable } from "./SalesPaymentApprovalTable";
import { SalesInstallmentApprovalTable } from "./SalesInstallmentApprovalTable";
import { SalesProductScatterChart } from "./SalesProductScatterChart";
import { SalesTopSKUsTable } from "./SalesTopSKUsTable";
import { SalesExecutiveSummary } from "./SalesExecutiveSummary";
import { SalesSectionHeader } from "./SalesSectionHeader";
import { ContextualInsightsCard } from "@/components/overview/ContextualInsightsCard";
import { getDaysInMonth } from "date-fns";
import { useApp } from "@/contexts/AppContext";

interface SalesTabProps {
  startDate: Date;
  endDate: Date;
  compStartDate: Date | null;
  compEndDate: Date | null;
  comparisonLabel: string | null;
}

export function SalesTab({
  startDate,
  endDate,
  compStartDate,
  compEndDate,
  comparisonLabel,
}: SalesTabProps) {
  const { currentAccount } = useApp();
  
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null);

  const { data: unfilteredData } = useSalesAnalysis(startDate, endDate, compStartDate, compEndDate);
  
  const { data, isLoading } = useSalesAnalysis(
    startDate, endDate, compStartDate, compEndDate,
    { category: selectedCategory, paymentMethod: selectedPaymentMethod }
  );

  const { data: productData, isLoading: productLoading } = useProductAnalysis(startDate, endDate);

  const availableCategories = useMemo(() => {
    return (unfilteredData?.byCategory || []).map(c => c.name).filter(Boolean);
  }, [unfilteredData?.byCategory]);

  const availablePaymentMethods = useMemo(() => {
    return (unfilteredData?.byPaymentMethod || []).map(p => p.name).filter(Boolean);
  }, [unfilteredData?.byPaymentMethod]);

  const currentDay = endDate.getDate();
  const daysInMonth = getDaysInMonth(endDate);

  const salesContextData = useMemo(() => {
    if (!data) return undefined;
    const totalRev = data.totalRevenue || 0;
    const topCategories = (data.byCategory || []).slice(0, 5).map(c => ({
      name: c.name, revenue: c.value, pct: totalRev > 0 ? (c.value / totalRev) * 100 : 0,
    }));
    const topProducts = (data.productScatterData || [])
      .sort((a, b) => b.revenue - a.revenue).slice(0, 5)
      .map(p => ({ name: p.name, revenue: p.revenue, qty: p.qty }));
    const avgProductPrice = data.totalProducts > 0 ? data.totalRevenue / data.totalProducts : 0;
    
    // Enriched data for AI prompt
    const paymentApproval = (data.paymentApproval || []).map(p => ({
      method: p.paymentMethod,
      approvalRate: p.approvalRateOrders,
      orders: p.createdOrders,
    }));
    const categoryConcentration = (data.byCategory || []).slice(0, 3).map(c => ({
      name: c.name,
      pct: c.percentage,
    }));
    const bestWeekday = data.byWeekday?.length
      ? [...data.byWeekday].sort((a, b) => b.revenue - a.revenue)[0]
      : null;
    const worstWeekday = data.byWeekday?.length
      ? [...data.byWeekday].sort((a, b) => a.revenue - b.revenue)[0]
      : null;
    
    return {
      topProducts,
      topCategories,
      avgProductPrice,
      pendingOrders: data.pendingOrders || 0,
      paymentApproval,
      categoryConcentration,
      bestWeekday: bestWeekday ? { day: bestWeekday.weekday, revenue: bestWeekday.revenue } : null,
      worstWeekday: worstWeekday ? { day: worstWeekday.weekday, revenue: worstWeekday.revenue } : null,
    };
  }, [data]);

  return (
    <div className="space-y-6">
      {/* AI Insights */}
      <ContextualInsightsCard
        context="sales"
        year={endDate.getFullYear()}
        month={endDate.getMonth() + 1}
        currentDay={currentDay}
        daysInMonth={daysInMonth}
        mtdData={{
          revenue: data?.totalRevenue || 0, spend: 0, sessions: 0,
          orders: data?.totalOrders || 0, roas: null, cps: null,
          convRate: null, ticket: data?.avgTicket || null,
        }}
        contextData={salesContextData}
        segment={(currentAccount as any)?.segment}
        accountName={(currentAccount as any)?.name}
      />

      {/* Filters */}
      <SalesFilters
        categories={availableCategories}
        paymentMethods={availablePaymentMethods}
        selectedCategory={selectedCategory}
        selectedPaymentMethod={selectedPaymentMethod}
        onCategoryChange={setSelectedCategory}
        onPaymentMethodChange={setSelectedPaymentMethod}
        isLoading={isLoading}
      />

      {/* ─── RESUMO EXECUTIVO ─── */}
      <SalesExecutiveSummary
        dailyData={data?.dailyData || []}
        byCategory={data?.byCategory || []}
        byState={data?.byState || []}
        byWeekday={data?.byWeekday || []}
        paymentApproval={data?.paymentApproval || []}
        totalRevenue={data?.totalRevenue || 0}
        compRevenue={data?.comparisonData?.previous?.revenue || 0}
        isLoading={isLoading}
      />

      {/* ─── VISÃO GERAL ─── */}
      <SalesSectionHeader title="Visão Geral" description="Resumo do período selecionado com variação vs período anterior" />

      <SalesSummaryCards
        totalRevenue={data?.totalRevenue || 0}
        totalOrders={data?.totalOrders || 0}
        totalProducts={data?.totalProducts || 0}
        avgTicket={data?.avgTicket || 0}
        pendingOrders={data?.pendingOrders || 0}
        isLoading={isLoading}
        comparisonData={data?.comparisonData}
      />

      <SalesMainCharts dailyData={data?.dailyData || []} isLoading={isLoading} />

      <SalesTicketChart
        dailyData={data?.dailyData || []}
        comparisonLabel={comparisonLabel}
        isLoading={isLoading}
      />

      {/* ─── DISTRIBUIÇÃO ─── */}
      <SalesSectionHeader title="Distribuição" description="Análise por estado, pagamento, categoria e dia da semana" />

      <SalesBreakdownCharts
        byState={data?.byState || []}
        byPaymentMethod={data?.byPaymentMethod || []}
        byCategory={data?.byCategory || []}
        byWeekday={data?.byWeekday || []}
        isLoading={isLoading}
      />

      <SalesPaymentApprovalTable data={data?.paymentApproval || []} isLoading={isLoading} />
      
      <SalesInstallmentApprovalTable data={data?.installmentApproval || []} isLoading={isLoading} />

      {/* ─── DETALHAMENTO ─── */}
      <SalesSectionHeader title="Detalhamento" description="Análise de produtos, regiões, cidades e categorias" />

      <SalesTopSKUsTable data={productData?.topProducts || []} isLoading={productLoading} />

      <SalesProductScatterChart data={data?.productScatterData || []} isLoading={isLoading} />

      <SalesRegionStateTables
        byRegion={data?.byRegion || []}
        byStateDetailed={data?.byStateDetailed || []}
        compByRegion={data?.comparisonAggregates?.byRegion}
        compByState={data?.comparisonAggregates?.byState}
        isLoading={isLoading}
      />

      <SalesCategoryTable
        categoryTable={data?.categoryTable || []}
        compByCategory={data?.comparisonAggregates?.byCategory}
        isLoading={isLoading}
      />

      <SalesCityTable
        byCity={data?.byCity || []}
        compByCity={data?.comparisonAggregates?.byCity}
        isLoading={isLoading}
      />

      {/* ─── COMPORTAMENTO ─── */}
      <SalesSectionHeader title="Comportamento" description="Padrões de conversão, dias lucrativos e tabela diária" />

      <SalesProfitableDaysChart byWeekday={data?.byWeekday || []} isLoading={isLoading} />

      <SalesDailyTable dailyTableData={data?.dailyTableData || []} isLoading={isLoading} />

      <SalesConversionChart dailyConversionData={data?.dailyConversionData || []} isLoading={isLoading} />

      <SalesWeekdayConversionChart weekdayConversionData={data?.weekdayConversionData || []} isLoading={isLoading} />
    </div>
  );
}
