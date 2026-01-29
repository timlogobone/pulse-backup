import React, { useState, useEffect, useRef } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshCw, Radar, CloudDownload } from "lucide-react";
import { useCreativeRadar, Creative } from "@/hooks/useCreativeRadar";
import { useCreativeMetricsConfig } from "@/hooks/useCreativeMetricsConfig";
import { useCreativeSync } from "@/hooks/useCreativeSync";
import { useCreativeAIInsights } from "@/hooks/useCreativeAIInsights";
import { useApp } from "@/contexts/AppContext";
import {
  CreativeRadarFilters,
  CreativeRadarSummaryCards,
  CreativeCard,
  CreativeRadarAIInsights,
  CreativeMediaModal,
} from "@/components/creative";

export default function CreativeRadarPage() {
  const { currentAccount } = useApp();
  const [days, setDays] = useState(30);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [adsetId, setAdsetId] = useState<string | null>(null);
  const [selectedCreative, setSelectedCreative] = useState<Creative | null>(null);
  
  // Track previous account to reset filters on account change
  const previousAccountId = useRef(currentAccount?.id);
  
  // Reset filters when account changes
  useEffect(() => {
    if (previousAccountId.current !== currentAccount?.id) {
      setCampaignId(null);
      setAdsetId(null);
      setSelectedCreative(null);
      previousAccountId.current = currentAccount?.id;
    }
  }, [currentAccount?.id]);

  const { data, isLoading, refetch, isFetching } = useCreativeRadar({
    days,
    campaignId,
    adsetId,
  });

  const { syncCreatives, isSyncing } = useCreativeSync({
    accountId: currentAccount?.id,
    onSuccess: () => refetch(),
  });

  const {
    visibleMetrics,
    primaryMetric,
    setPrimaryMetric,
    setMetricOrder,
    toggleMetric,
    getOrderedVisibleMetrics,
    getBenchmarkStatus,
  } = useCreativeMetricsConfig();

  const {
    data: aiInsights,
    isLoading: isLoadingInsights,
    regenerate,
    isRegenerating,
  } = useCreativeAIInsights({
    creatives: data?.creatives || [],
    summary: data?.summary || null,
    enabled: !!data?.creatives?.length,
  });

  const orderedMetrics = getOrderedVisibleMetrics();

  const handleMetricReorder = (newOrder: string[]) => {
    setMetricOrder(newOrder);
  };

  const handleSync = () => {
    syncCreatives(days);
  };

  const handleMediaClick = (creative: Creative) => {
    setSelectedCreative(creative);
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-6 p-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <PageHeader
            title="Creative Radar"
            description={`Monitore os criativos de ${currentAccount?.name || "..."}`}
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSync}
              disabled={isSyncing}
            >
              <CloudDownload className={`h-4 w-4 mr-2 ${isSyncing ? "animate-pulse" : ""}`} />
              {isSyncing ? "Sincronizando..." : "Sincronizar Meta Ads"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
              Recarregar
            </Button>
          </div>
        </div>

        {/* Filters */}
        <CreativeRadarFilters
          days={days}
          setDays={setDays}
          campaignId={campaignId}
          setCampaignId={setCampaignId}
          adsetId={adsetId}
          setAdsetId={setAdsetId}
          campaigns={data?.campaigns || []}
          adsets={data?.adsets || []}
          primaryMetric={primaryMetric}
          setPrimaryMetric={setPrimaryMetric}
          visibleMetrics={visibleMetrics}
          toggleMetric={toggleMetric}
        />

        {/* Summary Cards */}
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : data?.summary ? (
          <CreativeRadarSummaryCards summary={data.summary} />
        ) : null}

        {/* Creatives Grid */}
        <div>
          <h3 className="text-sm font-medium text-muted-foreground mb-3">
            Criativos Ativos ({data?.creatives.length || 0})
          </h3>
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-64" />
              ))}
            </div>
          ) : data?.creatives && data.creatives.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {data.creatives.map((creative) => (
                <CreativeCard
                  key={creative.ad_id}
                  creative={creative}
                  metricOrder={orderedMetrics}
                  primaryMetric={primaryMetric}
                  onReorder={handleMetricReorder}
                  getBenchmarkStatus={getBenchmarkStatus}
                  onMediaClick={handleMediaClick}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Radar className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nenhum criativo encontrado.</p>
              <p className="text-sm mt-1">
                Configure a integração com Meta Ads para sincronizar seus criativos.
              </p>
            </div>
          )}
        </div>

        {/* AI Insights */}
        <CreativeRadarAIInsights
          insights={aiInsights || null}
          isLoading={isLoadingInsights}
          onRegenerate={regenerate}
          isRegenerating={isRegenerating}
        />

        {/* Media Modal */}
        <CreativeMediaModal
          isOpen={!!selectedCreative}
          onClose={() => setSelectedCreative(null)}
          creative={selectedCreative}
        />
      </div>
    </AppLayout>
  );
}
