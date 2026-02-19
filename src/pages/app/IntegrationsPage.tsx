import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IntegrationCard } from "@/components/integrations/IntegrationCard";
import { SyncHistoryTable } from "@/components/integrations/SyncHistoryTable";
import { SyncQueueTab } from "@/components/integrations/SyncQueueTab";
import { SyncHelpCard } from "@/components/integrations/SyncHelpCard";
import { UtmMappingSection } from "@/components/integrations/UtmMappingSection";
import { GA4ConfigDialog } from "@/components/integrations/GA4ConfigDialog";
import { GoogleAdsConfigDialog } from "@/components/integrations/GoogleAdsConfigDialog";
import { MetaAdsConfigDialog } from "@/components/integrations/MetaAdsConfigDialog";
import { WbuyConfigDialog } from "@/components/integrations/WbuyConfigDialog";
import { MagazordConfigDialog } from "@/components/integrations/MagazordConfigDialog";
import { BagyConfigDialog } from "@/components/integrations/BagyConfigDialog";
import { ConnectOAuthDialog } from "@/components/integrations/ConnectOAuthDialog";
import { useIntegrations, IntegrationProvider } from "@/hooks/useIntegrations";
import { BarChart3, Target, Facebook, History, ShoppingCart, ListOrdered, Settings, Store, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function IntegrationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { 
    integrations, 
    syncLogs, 
    syncQueue,
    isLoading, 
    getIntegration,
    getLastSyncTimes,
    deleteIntegration,
    triggerSync,
    cancelSync,
    recoverStuckSyncs,
    recoverStuckQueueJobs,
    forceFullBackfill,
    startFirstSync,
    refetch
  } = useIntegrations();

  const [connectDialog, setConnectDialog] = useState<IntegrationProvider | null>(null);
  const [configDialog, setConfigDialog] = useState<IntegrationProvider | null>(null);
  const [disconnectDialog, setDisconnectDialog] = useState<IntegrationProvider | null>(null);

  // Recover stuck syncs on mount
  useEffect(() => {
    recoverStuckSyncs.mutate();
  }, []);

  // Poll for status updates during syncing (faster polling for real-time progress)
  useEffect(() => {
    const hasSyncing = integrations.some(i => i.status === "syncing");
    if (!hasSyncing) return;

    const interval = setInterval(() => {
      refetch();
    }, 2000); // Poll every 2 seconds during sync for real-time progress

    return () => clearInterval(interval);
  }, [integrations, refetch]);

  // Handle OAuth callback
  useEffect(() => {
    const connected = searchParams.get("connected");
    const error = searchParams.get("error");

    if (connected) {
      toast.success(`${connected.toUpperCase()} conectado com sucesso!`);
      refetch();
      // Clear the URL param
      searchParams.delete("connected");
      setSearchParams(searchParams);
      // Open config dialog for the newly connected provider
      setConfigDialog(connected as IntegrationProvider);
    }

    if (error) {
      const errorMessages: Record<string, string> = {
        oauth_denied: "Acesso negado. Por favor, autorize o acesso.",
        missing_params: "Parâmetros inválidos no callback.",
        invalid_state: "Estado inválido. Tente novamente.",
        token_exchange_failed: "Falha ao obter tokens. Tente novamente.",
        callback_failed: "Erro no callback. Tente novamente.",
      };
      toast.error(errorMessages[error] || "Erro ao conectar. Tente novamente.");
      searchParams.delete("error");
      setSearchParams(searchParams);
    }
  }, [searchParams, setSearchParams, refetch]);

  const ga4 = getIntegration("ga4");
  const googleAds = getIntegration("google_ads");
  const metaAds = getIntegration("meta_ads");
  const wbuy = getIntegration("wbuy");
  const magazord = getIntegration("magazord");
  const bagy = getIntegration("bagy");
  // Helper to get queued jobs for a provider
  const getQueuedJobsForProvider = (provider: IntegrationProvider) => {
    return syncQueue.filter(job => job.provider === provider);
  };

  // Get sync times for each provider
  const ga4SyncTimes = getLastSyncTimes("ga4");
  const googleAdsSyncTimes = getLastSyncTimes("google_ads");
  const metaAdsSyncTimes = getLastSyncTimes("meta_ads");
  const wbuySyncTimes = getLastSyncTimes("wbuy");
  const magazordSyncTimes = getLastSyncTimes("magazord");
  const bagySyncTimes = getLastSyncTimes("bagy");

  const handleDisconnect = async () => {
    if (disconnectDialog) {
      await deleteIntegration.mutateAsync(disconnectDialog);
      setDisconnectDialog(null);
    }
  };

  // Wbuy and Magazord use different connect flow (not OAuth)
  const handleWbuyConnect = () => {
    setConfigDialog("wbuy");
  };

  const handleMagazordConnect = () => {
    setConfigDialog("magazord");
  };

  const handleBagyConnect = () => {
    setConfigDialog("bagy");
  };

  return (
    <AppLayout>
      <PageHeader 
        title="Integrações" 
        description="Conecte suas plataformas para importar dados automaticamente" 
      />

      <Tabs defaultValue="connections" className="space-y-6">
        <TabsList>
          <TabsTrigger value="connections" className="gap-2">
            <Settings className="h-4 w-4" />
            Conexões
          </TabsTrigger>
          <TabsTrigger value="queue" className="gap-2">
            <ListOrdered className="h-4 w-4" />
            Fila de Sync
            {syncQueue.filter(j => j.status === "pending" || j.status === "processing").length > 0 && (
              <span className="ml-1 bg-primary text-primary-foreground text-xs px-1.5 py-0.5 rounded-full">
                {syncQueue.filter(j => j.status === "pending" || j.status === "processing").length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <History className="h-4 w-4" />
            Histórico
          </TabsTrigger>
        </TabsList>

        <TabsContent value="connections" className="space-y-6">
          {/* Integration Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <IntegrationCard
              name="Google Analytics 4"
              description="Sessões, funil e receita por canal"
              icon={<BarChart3 className="h-5 w-5" />}
              status={ga4?.status || "pending"}
              lastSyncAt={ga4?.last_sync_at}
              lastError={ga4?.last_error}
              syncProgress={ga4?.sync_progress}
              initialSyncComplete={ga4?.initial_sync_complete}
              lastBackfillDate={ga4?.last_backfill_date}
              queuedJobs={getQueuedJobsForProvider("ga4")}
              lastManualSyncAt={ga4SyncTimes.lastManualSyncAt}
              lastAutoSyncAt={ga4SyncTimes.lastAutoSyncAt}
              autoSyncFrequency={ga4?.auto_sync_frequency ?? 15}
              syncFromDate={ga4?.sync_from_date}
              onConnect={() => setConnectDialog("ga4")}
              onConfigure={() => setConfigDialog("ga4")}
              onSync={() => triggerSync.mutate({ provider: "ga4" })}
              onDisconnect={() => setDisconnectDialog("ga4")}
              onCancelSync={() => cancelSync.mutate("ga4")}
              onForceBackfill={() => forceFullBackfill.mutate("ga4")}
              onStartFirstSync={() => startFirstSync.mutate("ga4")}
              isSyncing={triggerSync.isPending}
              isForceBackfillLoading={forceFullBackfill.isPending && forceFullBackfill.variables === "ga4"}
              isStartFirstSyncLoading={startFirstSync.isPending && startFirstSync.variables === "ga4"}
            />

            <IntegrationCard
              name="Google Ads"
              description="Investimento em campanhas"
              icon={<Target className="h-5 w-5" />}
              status={googleAds?.status || "pending"}
              lastSyncAt={googleAds?.last_sync_at}
              lastError={googleAds?.last_error}
              syncProgress={googleAds?.sync_progress}
              initialSyncComplete={googleAds?.initial_sync_complete}
              lastBackfillDate={googleAds?.last_backfill_date}
              queuedJobs={getQueuedJobsForProvider("google_ads")}
              lastManualSyncAt={googleAdsSyncTimes.lastManualSyncAt}
              lastAutoSyncAt={googleAdsSyncTimes.lastAutoSyncAt}
              autoSyncFrequency={googleAds?.auto_sync_frequency ?? 15}
              syncFromDate={googleAds?.sync_from_date}
              onConnect={() => setConnectDialog("google_ads")}
              onConfigure={() => setConfigDialog("google_ads")}
              onSync={() => triggerSync.mutate({ provider: "google_ads" })}
              onDisconnect={() => setDisconnectDialog("google_ads")}
              onCancelSync={() => cancelSync.mutate("google_ads")}
              onForceBackfill={() => forceFullBackfill.mutate("google_ads")}
              onStartFirstSync={() => startFirstSync.mutate("google_ads")}
              isSyncing={triggerSync.isPending}
              isForceBackfillLoading={forceFullBackfill.isPending && forceFullBackfill.variables === "google_ads"}
              isStartFirstSyncLoading={startFirstSync.isPending && startFirstSync.variables === "google_ads"}
            />

            <IntegrationCard
              name="Meta Ads"
              description={
                metaAds?.settings?.ad_accounts && metaAds.settings.ad_accounts.length > 1
                  ? `${metaAds.settings.ad_accounts.length} contas de anúncio conectadas`
                  : "Facebook & Instagram Ads"
              }
              icon={<Facebook className="h-5 w-5" />}
              status={metaAds?.status || "pending"}
              lastSyncAt={metaAds?.last_sync_at}
              lastError={metaAds?.last_error}
              syncProgress={metaAds?.sync_progress}
              initialSyncComplete={metaAds?.initial_sync_complete}
              lastBackfillDate={metaAds?.last_backfill_date}
              queuedJobs={getQueuedJobsForProvider("meta_ads")}
              lastManualSyncAt={metaAdsSyncTimes.lastManualSyncAt}
              lastAutoSyncAt={metaAdsSyncTimes.lastAutoSyncAt}
              autoSyncFrequency={metaAds?.auto_sync_frequency ?? 15}
              syncFromDate={metaAds?.sync_from_date}
              instagramConnected={!!metaAds?.settings?.instagram_business_id}
              instagramUsername={metaAds?.settings?.instagram_username}
              onConnect={() => setConnectDialog("meta_ads")}
              onConfigure={() => setConfigDialog("meta_ads")}
              onSync={() => triggerSync.mutate({ provider: "meta_ads" })}
              onDisconnect={() => setDisconnectDialog("meta_ads")}
              onCancelSync={() => cancelSync.mutate("meta_ads")}
              onForceBackfill={() => forceFullBackfill.mutate("meta_ads")}
              onStartFirstSync={() => startFirstSync.mutate("meta_ads")}
              isSyncing={triggerSync.isPending}
              isForceBackfillLoading={forceFullBackfill.isPending && forceFullBackfill.variables === "meta_ads"}
              isStartFirstSyncLoading={startFirstSync.isPending && startFirstSync.variables === "meta_ads"}
            />
            <IntegrationCard
              name="Wbuy"
              description="Pedidos e receita da loja"
              icon={<ShoppingCart className="h-5 w-5" />}
              status={wbuy?.status || "pending"}
              lastSyncAt={wbuy?.last_sync_at}
              lastError={wbuy?.last_error}
              syncProgress={wbuy?.sync_progress}
              initialSyncComplete={wbuy?.initial_sync_complete}
              lastBackfillDate={wbuy?.last_backfill_date}
              queuedJobs={getQueuedJobsForProvider("wbuy")}
              lastManualSyncAt={wbuySyncTimes.lastManualSyncAt}
              lastAutoSyncAt={wbuySyncTimes.lastAutoSyncAt}
              autoSyncFrequency={wbuy?.auto_sync_frequency ?? 15}
              syncFromDate={wbuy?.sync_from_date}
              onConnect={handleWbuyConnect}
              onConfigure={() => setConfigDialog("wbuy")}
              onSync={() => triggerSync.mutate({ provider: "wbuy" })}
              onDisconnect={() => setDisconnectDialog("wbuy")}
              onCancelSync={() => cancelSync.mutate("wbuy")}
              onForceBackfill={() => forceFullBackfill.mutate("wbuy")}
              onStartFirstSync={() => startFirstSync.mutate("wbuy")}
              isSyncing={triggerSync.isPending}
              isForceBackfillLoading={forceFullBackfill.isPending && forceFullBackfill.variables === "wbuy"}
              isStartFirstSyncLoading={startFirstSync.isPending && startFirstSync.variables === "wbuy"}
            />
            <IntegrationCard
              name="Magazord"
              description="Pedidos e receita da loja"
              icon={<Store className="h-5 w-5" />}
              status={magazord?.status || "pending"}
              lastSyncAt={magazord?.last_sync_at}
              lastError={magazord?.last_error}
              syncProgress={magazord?.sync_progress}
              initialSyncComplete={magazord?.initial_sync_complete}
              lastBackfillDate={magazord?.last_backfill_date}
              queuedJobs={getQueuedJobsForProvider("magazord")}
              lastManualSyncAt={magazordSyncTimes.lastManualSyncAt}
              lastAutoSyncAt={magazordSyncTimes.lastAutoSyncAt}
              autoSyncFrequency={magazord?.auto_sync_frequency ?? 15}
              syncFromDate={magazord?.sync_from_date}
              onConnect={handleMagazordConnect}
              onConfigure={() => setConfigDialog("magazord")}
              onSync={() => triggerSync.mutate({ provider: "magazord" })}
              onDisconnect={() => setDisconnectDialog("magazord")}
              onCancelSync={() => cancelSync.mutate("magazord")}
              onForceBackfill={() => forceFullBackfill.mutate("magazord")}
              onStartFirstSync={() => startFirstSync.mutate("magazord")}
              isSyncing={triggerSync.isPending}
              isForceBackfillLoading={forceFullBackfill.isPending && forceFullBackfill.variables === "magazord"}
              isStartFirstSyncLoading={startFirstSync.isPending && startFirstSync.variables === "magazord"}
            />
            <IntegrationCard
              name="Bagy"
              description="Pedidos e receita da loja"
              icon={<ShoppingBag className="h-5 w-5" />}
              status={bagy?.status || "pending"}
              lastSyncAt={bagy?.last_sync_at}
              lastError={bagy?.last_error}
              syncProgress={bagy?.sync_progress}
              initialSyncComplete={bagy?.initial_sync_complete}
              lastBackfillDate={bagy?.last_backfill_date}
              queuedJobs={getQueuedJobsForProvider("bagy")}
              lastManualSyncAt={bagySyncTimes.lastManualSyncAt}
              lastAutoSyncAt={bagySyncTimes.lastAutoSyncAt}
              autoSyncFrequency={bagy?.auto_sync_frequency ?? 15}
              syncFromDate={bagy?.sync_from_date}
              onConnect={handleBagyConnect}
              onConfigure={() => setConfigDialog("bagy")}
              onSync={() => triggerSync.mutate({ provider: "bagy" })}
              onDisconnect={() => setDisconnectDialog("bagy")}
              onCancelSync={() => cancelSync.mutate("bagy")}
              onForceBackfill={() => forceFullBackfill.mutate("bagy")}
              onStartFirstSync={() => startFirstSync.mutate("bagy")}
              isSyncing={triggerSync.isPending}
              isForceBackfillLoading={forceFullBackfill.isPending && forceFullBackfill.variables === "bagy"}
              isStartFirstSyncLoading={startFirstSync.isPending && startFirstSync.variables === "bagy"}
            />
          </div>

          {/* Help Card */}
          <SyncHelpCard />

          {/* UTM Mapping Section - only shows when GA4 is connected */}
          <UtmMappingSection />
        </TabsContent>

        <TabsContent value="queue">
          <SyncQueueTab 
            queuedJobs={syncQueue} 
            onRecoverStuck={() => recoverStuckQueueJobs.mutate()}
            isRecoveringStuck={recoverStuckQueueJobs.isPending}
          />
        </TabsContent>

        <TabsContent value="history">
          {/* Sync History */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4" />
                Histórico de Sincronização
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SyncHistoryTable logs={syncLogs} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Connect OAuth Dialog */}
      {connectDialog && (
        <ConnectOAuthDialog
          open={!!connectDialog}
          onOpenChange={(open) => !open && setConnectDialog(null)}
          provider={connectDialog}
        />
      )}

      {/* Config Dialogs */}
      <GA4ConfigDialog
        open={configDialog === "ga4"}
        onOpenChange={(open) => !open && setConfigDialog(null)}
        integration={ga4}
      />
      <GoogleAdsConfigDialog
        open={configDialog === "google_ads"}
        onOpenChange={(open) => !open && setConfigDialog(null)}
        integration={googleAds}
      />
      <MetaAdsConfigDialog
        open={configDialog === "meta_ads"}
        onOpenChange={(open) => !open && setConfigDialog(null)}
        integration={metaAds}
      />
      <WbuyConfigDialog
        open={configDialog === "wbuy"}
        onOpenChange={(open) => !open && setConfigDialog(null)}
        integration={wbuy}
      />
      <MagazordConfigDialog
        open={configDialog === "magazord"}
        onOpenChange={(open) => !open && setConfigDialog(null)}
        integration={magazord}
      />
      <BagyConfigDialog
        open={configDialog === "bagy"}
        onOpenChange={(open) => !open && setConfigDialog(null)}
        integration={bagy}
      />

      {/* Disconnect Confirmation */}
      <AlertDialog open={!!disconnectDialog} onOpenChange={(open) => !open && setDisconnectDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desconectar integração?</AlertDialogTitle>
            <AlertDialogDescription>
              Os dados já importados serão mantidos, mas novas sincronizações não ocorrerão.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDisconnect}>Desconectar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
