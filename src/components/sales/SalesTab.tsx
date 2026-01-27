import React, { useState, useMemo } from "react";
import { useSalesAnalysis } from "@/hooks/useSalesAnalysis";
import { SalesFilters } from "./SalesFilters";
import { SalesSummaryCards } from "./SalesSummaryCards";
import { SalesMainCharts } from "./SalesMainCharts";
import { SalesBreakdownCharts } from "./SalesBreakdownCharts";
import { SalesOrdersByDayChart } from "./SalesOrdersByDayChart";
import { SalesTicketChart } from "./SalesTicketChart";
import { SalesRegionStateTables } from "./SalesRegionStateTables";
import { SalesProfitableDaysChart } from "./SalesProfitableDaysChart";
import { SalesDailyTable } from "./SalesDailyTable";
import { SalesConversionChart } from "./SalesConversionChart";
import { SalesCategoryTable } from "./SalesCategoryTable";
import { SalesCityTable } from "./SalesCityTable";
import { SalesWeekdayConversionChart } from "./SalesWeekdayConversionChart";
import { SalesPaymentApprovalTable } from "./SalesPaymentApprovalTable";
import { SalesProductScatterChart } from "./SalesProductScatterChart";
import { ContextualInsightsCard } from "@/components/overview/ContextualInsightsCard";
import { getDaysInMonth } from "date-fns";
import { useApp } from "@/contexts/AppContext";

interface SalesTabProps {
  startDate: Date;
  endDate: Date;
  compStartDate: Date;
  compEndDate: Date;
  comparisonLabel: string;
}

export function SalesTab({
  startDate,
  endDate,
  compStartDate,
  compEndDate,
  comparisonLabel,
}: SalesTabProps) {
  const { currentAccount } = useApp();
  
  // Filter state
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null);

  // Fetch data without filters first to get available options
  const { data: unfilteredData } = useSalesAnalysis(startDate, endDate, compStartDate, compEndDate);
  
  // Fetch filtered data
  const { data, isLoading } = useSalesAnalysis(
    startDate, 
    endDate, 
    compStartDate, 
    compEndDate,
    { category: selectedCategory, paymentMethod: selectedPaymentMethod }
  );

  // Extract unique categories and payment methods from unfiltered data
  const availableCategories = useMemo(() => {
    return (unfilteredData?.byCategory || []).map(c => c.name).filter(Boolean);
  }, [unfilteredData?.byCategory]);

  const availablePaymentMethods = useMemo(() => {
    return (unfilteredData?.byPaymentMethod || []).map(p => p.name).filter(Boolean);
  }, [unfilteredData?.byPaymentMethod]);

  // AI Insights data
  const currentDay = endDate.getDate();
  const daysInMonth = getDaysInMonth(endDate);

  // Build contextual data for sales
  const salesContextData = useMemo(() => {
    if (!data) return undefined;
    
    // Top categories with percentage
    const totalRev = data.totalRevenue || 0;
    const topCategories = (data.byCategory || []).slice(0, 5).map(c => ({
      name: c.name,
      revenue: c.value,
      pct: totalRev > 0 ? (c.value / totalRev) * 100 : 0,
    }));
    
    // Top products
    const topProducts = (data.productScatterData || [])
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)
      .map(p => ({
        name: p.name,
        revenue: p.revenue,
        qty: p.qty,
      }));
    
    // Average product price
    const avgProductPrice = data.totalProducts > 0 
      ? data.totalRevenue / data.totalProducts 
      : 0;
    
    return {
      topProducts,
      topCategories,
      avgProductPrice,
      pendingOrders: data.pendingOrders || 0,
    };
  }, [data]);

  return (
    <div className="space-y-6">
      {/* Contextual AI Insights Card */}
      <ContextualInsightsCard
        context="sales"
        year={endDate.getFullYear()}
        month={endDate.getMonth() + 1}
        currentDay={currentDay}
        daysInMonth={daysInMonth}
        mtdData={{
          revenue: data?.totalRevenue || 0,
          spend: 0,
          sessions: 0,
          orders: data?.totalOrders || 0,
          roas: null,
          cps: null,
          convRate: null,
          ticket: data?.avgTicket || null,
        }}
        contextData={salesContextData}
        segment={(currentAccount as any)?.segment}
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

      {/* Summary Cards */}
      <SalesSummaryCards
        totalRevenue={data?.totalRevenue || 0}
        totalOrders={data?.totalOrders || 0}
        totalProducts={data?.totalProducts || 0}
        avgTicket={data?.avgTicket || 0}
        pendingOrders={data?.pendingOrders || 0}
        isLoading={isLoading}
      />

      {/* Main Charts - Revenue by Day + Products Sold by Day */}
      <SalesMainCharts
        dailyData={data?.dailyData || []}
        isLoading={isLoading}
      />

      {/* Breakdown Pie Charts - UF, Payment, Category, Weekday */}
      <SalesBreakdownCharts
        byState={data?.byState || []}
        byPaymentMethod={data?.byPaymentMethod || []}
        byCategory={data?.byCategory || []}
        byWeekday={data?.byWeekday || []}
        isLoading={isLoading}
      />

      {/* Payment Approval Table */}
      <SalesPaymentApprovalTable
        data={data?.paymentApproval || []}
        isLoading={isLoading}
      />

      {/* Product Scatter Chart */}
      <SalesProductScatterChart
        data={data?.productScatterData || []}
        isLoading={isLoading}
      />

      {/* Orders by Day Bar Chart */}
      <SalesOrdersByDayChart
        dailyData={data?.dailyData || []}
        isLoading={isLoading}
      />

      {/* Ticket Médio por dia */}
      <SalesTicketChart
        dailyData={data?.dailyData || []}
        comparisonLabel={comparisonLabel}
        isLoading={isLoading}
      />

      {/* Vendas por Região + Vendas por Estado */}
      <SalesRegionStateTables
        byRegion={data?.byRegion || []}
        byStateDetailed={data?.byStateDetailed || []}
        compByRegion={data?.comparisonAggregates?.byRegion}
        compByState={data?.comparisonAggregates?.byState}
        isLoading={isLoading}
      />

      {/* Dias mais lucrativos */}
      <SalesProfitableDaysChart
        byWeekday={data?.byWeekday || []}
        isLoading={isLoading}
      />

      {/* Tabela Vendas por dia */}
      <SalesDailyTable
        dailyTableData={data?.dailyTableData || []}
        isLoading={isLoading}
      />

      {/* Taxa de Conversão por dia */}
      <SalesConversionChart
        dailyConversionData={data?.dailyConversionData || []}
        isLoading={isLoading}
      />

      {/* Faturamento por categoria (tabela) */}
      <SalesCategoryTable
        categoryTable={data?.categoryTable || []}
        compByCategory={data?.comparisonAggregates?.byCategory}
        isLoading={isLoading}
      />

      {/* Vendas por cidade (tabela) */}
      <SalesCityTable
        byCity={data?.byCity || []}
        compByCity={data?.comparisonAggregates?.byCity}
        isLoading={isLoading}
      />

      {/* Taxa de Conversão por dia da Semana */}
      <SalesWeekdayConversionChart
        weekdayConversionData={data?.weekdayConversionData || []}
        isLoading={isLoading}
      />
    </div>
  );
}
