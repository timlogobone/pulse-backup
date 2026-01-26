import React from "react";
import { useSalesAnalysis } from "@/hooks/useSalesAnalysis";
import { SalesSummaryCards } from "./SalesSummaryCards";
import { SalesMainCharts } from "./SalesMainCharts";
import { SalesBreakdownCharts } from "./SalesBreakdownCharts";
import { SalesMonthlyBarChart } from "./SalesMonthlyBarChart";
import { SalesTicketChart } from "./SalesTicketChart";
import { SalesProductTables } from "./SalesProductTables";
import { SalesCouponBarChart } from "./SalesCouponBarChart";
import { SalesMonthlyTable } from "./SalesMonthlyTable";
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
  const { data, isLoading } = useSalesAnalysis(startDate, endDate, compStartDate, compEndDate);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <SalesSummaryCards
        totalRevenue={data?.totalRevenue || 0}
        totalOrders={data?.totalOrders || 0}
        totalProducts={data?.totalProducts || 0}
        avgTicket={data?.avgTicket || 0}
        pendingOrders={data?.pendingOrders || 0}
        isLoading={isLoading}
      />

      {/* Main Charts - Revenue by Day + Orders by Value Range */}
      <SalesMainCharts
        dailyData={data?.dailyData || []}
        isLoading={isLoading}
      />

      {/* Breakdown Pie Charts - UF, Payment, Coupons */}
      <SalesBreakdownCharts
        byState={data?.byState || []}
        byPaymentMethod={data?.byPaymentMethod || []}
        byCouponType={data?.byCouponType || []}
        isLoading={isLoading}
      />

      {/* Monthly Revenue Bar Chart */}
      <SalesMonthlyBarChart
        data={data?.monthlyChartData || []}
        isLoading={isLoading}
      />

      {/* Ticket Chart with MA */}
      <SalesTicketChart
        dailyData={data?.dailyData || []}
        comparisonLabel={comparisonLabel}
        isLoading={isLoading}
      />

      {/* Product Tables - Top Qty + Top Ticket */}
      <SalesProductTables
        topProductsByQty={data?.topProductsByQty || []}
        topProductsByTicket={data?.topProductsByTicket || []}
        isLoading={isLoading}
      />

      {/* Coupon Bar Chart */}
      <SalesCouponBarChart
        data={data?.couponsByQty || []}
        isLoading={isLoading}
      />

      {/* Monthly Sales Table */}
      <SalesMonthlyTable
        data={data?.monthlyData || []}
        isLoading={isLoading}
      />

      {/* Ticket Evolution Chart */}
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
