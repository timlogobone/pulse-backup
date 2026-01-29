import { useState, useCallback, useEffect } from "react";
import { useApp } from "@/contexts/AppContext";

export interface MetricDefinition {
  id: string;
  label: string;
  format: "percent" | "currency" | "number" | "multiplier";
  decimals?: number;
}

export const AVAILABLE_METRICS: MetricDefinition[] = [
  { id: "ctr_all", label: "CTR (Todos)", format: "percent", decimals: 2 },
  { id: "purchases", label: "Compras", format: "number" },
  { id: "tsr", label: "TSR (Thumb Stop)", format: "percent", decimals: 1 },
  { id: "ctr_link", label: "CTR Link", format: "percent", decimals: 2 },
  { id: "spend", label: "Investimento", format: "currency" },
  { id: "roas", label: "ROAS", format: "multiplier", decimals: 2 },
  { id: "cpa", label: "Custo por Compra", format: "currency", decimals: 2 },
  { id: "connect_rate", label: "Connect Rate", format: "percent", decimals: 1 },
  { id: "conv_rate", label: "Taxa Conversão", format: "percent", decimals: 2 },
  { id: "clicks", label: "Cliques", format: "number" },
  { id: "link_clicks", label: "Cliques no Link", format: "number" },
  { id: "video_play_rate", label: "Video Play Rate", format: "percent", decimals: 1 },
  { id: "video_3s_rate", label: "3s Rate", format: "percent", decimals: 1 },
  { id: "thruplay_rate", label: "ThruPlay Rate", format: "percent", decimals: 1 },
];

export const DEFAULT_VISIBLE_METRICS = [
  "ctr_all",
  "purchases",
  "tsr",
  "ctr_link",
  "spend",
  "roas",
];

export const DEFAULT_PRIMARY_METRIC = "roas";

export const CREATIVE_BENCHMARKS: Record<string, { low: number; avg: number; high: number }> = {
  ctr_link: { low: 0.5, avg: 1.0, high: 2.0 },
  ctr_all: { low: 1.0, avg: 2.0, high: 4.0 },
  tsr: { low: 30, avg: 50, high: 70 },
  roas: { low: 2.0, avg: 3.5, high: 5.0 },
  connect_rate: { low: 20, avg: 40, high: 60 },
  conv_rate: { low: 1.0, avg: 2.5, high: 5.0 },
};

interface MetricsConfig {
  visibleMetrics: string[];
  primaryMetric: string;
  metricOrder: string[];
}

const STORAGE_KEY = "creative-radar-config";

export function useCreativeMetricsConfig() {
  const { currentAccount } = useApp();
  const accountId = currentAccount?.id;

  const [config, setConfig] = useState<MetricsConfig>(() => {
    if (typeof window !== "undefined" && accountId) {
      const saved = localStorage.getItem(`${STORAGE_KEY}-${accountId}`);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          // Fall through to default
        }
      }
    }
    return {
      visibleMetrics: DEFAULT_VISIBLE_METRICS,
      primaryMetric: DEFAULT_PRIMARY_METRIC,
      metricOrder: DEFAULT_VISIBLE_METRICS,
    };
  });

  // Reload config when account changes
  useEffect(() => {
    if (accountId) {
      const saved = localStorage.getItem(`${STORAGE_KEY}-${accountId}`);
      if (saved) {
        try {
          setConfig(JSON.parse(saved));
        } catch {
          setConfig({
            visibleMetrics: DEFAULT_VISIBLE_METRICS,
            primaryMetric: DEFAULT_PRIMARY_METRIC,
            metricOrder: DEFAULT_VISIBLE_METRICS,
          });
        }
      } else {
        setConfig({
          visibleMetrics: DEFAULT_VISIBLE_METRICS,
          primaryMetric: DEFAULT_PRIMARY_METRIC,
          metricOrder: DEFAULT_VISIBLE_METRICS,
        });
      }
    }
  }, [accountId]);

  // Persist config changes
  useEffect(() => {
    if (accountId) {
      localStorage.setItem(`${STORAGE_KEY}-${accountId}`, JSON.stringify(config));
    }
  }, [config, accountId]);

  const setVisibleMetrics = useCallback((metrics: string[]) => {
    setConfig((prev) => ({
      ...prev,
      visibleMetrics: metrics,
      // Update order to include only visible metrics
      metricOrder: prev.metricOrder.filter((m) => metrics.includes(m)),
    }));
  }, []);

  const setPrimaryMetric = useCallback((metric: string) => {
    setConfig((prev) => {
      // Move primary metric to first position in order
      const newOrder = [metric, ...prev.metricOrder.filter((m) => m !== metric)];
      return {
        ...prev,
        primaryMetric: metric,
        metricOrder: newOrder,
      };
    });
  }, []);

  const setMetricOrder = useCallback((order: string[]) => {
    setConfig((prev) => ({
      ...prev,
      metricOrder: order,
    }));
  }, []);

  const toggleMetric = useCallback((metricId: string) => {
    setConfig((prev) => {
      const isVisible = prev.visibleMetrics.includes(metricId);
      if (isVisible) {
        // Remove from visible and order
        const newVisible = prev.visibleMetrics.filter((m) => m !== metricId);
        const newOrder = prev.metricOrder.filter((m) => m !== metricId);
        // If primary metric is removed, set a new one
        const newPrimary = prev.primaryMetric === metricId ? newVisible[0] || "" : prev.primaryMetric;
        return {
          ...prev,
          visibleMetrics: newVisible,
          metricOrder: newOrder,
          primaryMetric: newPrimary,
        };
      } else {
        // Add to visible and order
        return {
          ...prev,
          visibleMetrics: [...prev.visibleMetrics, metricId],
          metricOrder: [...prev.metricOrder, metricId],
        };
      }
    });
  }, []);

  const getOrderedVisibleMetrics = useCallback(() => {
    // Return metrics in the configured order, filtered by visibility
    const orderedMetrics = config.metricOrder.filter((m) => config.visibleMetrics.includes(m));
    // Add any visible metrics not in order (fallback)
    const missingMetrics = config.visibleMetrics.filter((m) => !orderedMetrics.includes(m));
    return [...orderedMetrics, ...missingMetrics];
  }, [config.metricOrder, config.visibleMetrics]);

  const getBenchmarkStatus = useCallback((metricId: string, value: number): "low" | "avg" | "high" => {
    const benchmark = CREATIVE_BENCHMARKS[metricId];
    if (!benchmark) return "avg";
    if (value >= benchmark.high) return "high";
    if (value <= benchmark.low) return "low";
    return "avg";
  }, []);

  return {
    visibleMetrics: config.visibleMetrics,
    primaryMetric: config.primaryMetric,
    metricOrder: config.metricOrder,
    setVisibleMetrics,
    setPrimaryMetric,
    setMetricOrder,
    toggleMetric,
    getOrderedVisibleMetrics,
    getBenchmarkStatus,
    availableMetrics: AVAILABLE_METRICS,
  };
}
