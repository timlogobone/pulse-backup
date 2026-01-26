import React from "react";
import { useTrafficAnalysis } from "@/hooks/useTrafficAnalysis";
import { TrafficMetricsGrid } from "./TrafficMetricsGrid";
import { TrafficSessionsChart } from "./TrafficSessionsChart";
import { TrafficFunnelChart } from "./TrafficFunnelChart";
import { TrafficFunnelHistoryTable } from "./TrafficFunnelHistoryTable";
import { TrafficProductConversionTable } from "./TrafficProductConversionTable";
import { TrafficStateConversionTable } from "./TrafficStateConversionTable";

interface TrafficTabProps {
  startDate: Date;
  endDate: Date;
  compStartDate: Date;
  compEndDate: Date;
  comparisonLabel: string;
}

export function TrafficTab({
  startDate,
  endDate,
  compStartDate,
  compEndDate,
  comparisonLabel,
}: TrafficTabProps) {
  const { data, isLoading } = useTrafficAnalysis(startDate, endDate, compStartDate, compEndDate);

  return (
    <div className="space-y-6">
      {/* Metrics Grid - 3 rows x 6 columns */}
      <TrafficMetricsGrid
        metrics={data?.metrics || null}
        isLoading={isLoading}
        comparisonLabel={comparisonLabel}
      />

      {/* Sessions Chart */}
      <TrafficSessionsChart
        data={data?.sessionsChart || []}
        isLoading={isLoading}
      />

      {/* Funnel Chart with Benchmarks */}
      <TrafficFunnelChart
        data={data?.funnel || null}
        isLoading={isLoading}
      />

      {/* Two column layout for tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Product Conversion Table */}
        <TrafficProductConversionTable
          data={data?.productConversion || []}
          isLoading={isLoading}
        />

        {/* State Conversion Table */}
        <TrafficStateConversionTable
          data={data?.stateConversion || []}
          isLoading={isLoading}
        />
      </div>

      {/* Monthly Funnel History Table */}
      <TrafficFunnelHistoryTable
        data={data?.monthlyFunnel || []}
        isLoading={isLoading}
      />
    </div>
  );
}
