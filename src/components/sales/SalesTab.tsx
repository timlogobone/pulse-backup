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
import { SalesMonthlyTable } from "./SalesMonthlyTable";
import { SalesDailyTable } from "./SalesDailyTable";
import { SalesConversionChart } from "./SalesConversionChart";
import { SalesCategoryTable } from "./SalesCategoryTable";
import { SalesCityTable } from "./SalesCityTable";
import { SalesWeekdayConversionChart } from "./SalesWeekdayConversionChart";
import { SalesTicketEvolutionChart } from "./SalesTicketEvolutionChart";
import { SalesStateComparisonSection } from "./SalesStateComparisonSection";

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

  return (
    <div className="space-y-6">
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

      {/* Breakdown Pie Charts - UF, Payment, Category */}
      <SalesBreakdownCharts
        byState={data?.byState || []}
        byPaymentMethod={data?.byPaymentMethod || []}
        byCategory={data?.byCategory || []}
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
        isLoading={isLoading}
      />

      {/* Dias mais lucrativos */}
      <SalesProfitableDaysChart
        byWeekday={data?.byWeekday || []}
        isLoading={isLoading}
      />

      {/* Tabela Vendas por mês */}
      <SalesMonthlyTable
        data={data?.monthlyData || []}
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
        isLoading={isLoading}
      />

      {/* Vendas por cidade (tabela) */}
      <SalesCityTable
        byCity={data?.byCity || []}
        isLoading={isLoading}
      />

      {/* Taxa de Conversão por dia da Semana */}
      <SalesWeekdayConversionChart
        weekdayConversionData={data?.weekdayConversionData || []}
        isLoading={isLoading}
      />

      {/* Ticket Evolution */}
      <SalesTicketEvolutionChart
        dailyData={data?.dailyData || []}
        isLoading={isLoading}
      />

      {/* State and Comparison Section */}
      <SalesStateComparisonSection
        byState={data?.byState || []}
        comparisonData={data?.comparisonData || {
          current: { revenue: 0, orders: 0, ticket: 0 },
          previous: { revenue: 0, orders: 0, ticket: 0 },
        }}
        comparisonLabel={comparisonLabel}
        isLoading={isLoading}
      />
    </div>
  );
}
