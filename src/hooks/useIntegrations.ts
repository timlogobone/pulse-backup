import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { toast } from "sonner";

export type IntegrationProvider = "ga4" | "google_ads" | "meta_ads" | "wbuy" | "magazord" | "bagy";
export type IntegrationStatus = "pending" | "connected" | "error" | "syncing";

export interface IntegrationCredentials {
  api_user?: string;
  api_password?: string;
  api_token?: string;
  access_token?: string;
  refresh_token?: string;
  expires_at?: number;
}

export interface MetaAdAccount {
  id: string;
  name: string;
}

export interface MetaAdAccountActive {
  id: string;
  name: string;
  is_active: boolean;
}

export interface IntegrationSettings {
  property_id?: string;
  customer_id?: string;
  ad_account_id?: string;
  ad_account_name?: string;
  property_name?: string;
  // Meta Ads specific
  available_accounts?: MetaAdAccount[];
  ad_accounts?: MetaAdAccountActive[]; // Multi-account support
  instagram_business_id?: string; // Instagram Business Account ID for insights
  instagram_username?: string; // Cached Instagram username
  // Wbuy specific settings
  revenue_source?: "total" | "products";
  orders_source?: "paid" | "invoiced";
  // Magazord specific settings
  store_url?: string;
  loja_id?: string;
}

export interface SyncProgress {
  current_page: number;
  total_orders: number;
  status_message: string;
}

export interface AccountIntegration {
  id: string;
  account_id: string;
  provider: IntegrationProvider;
  status: IntegrationStatus;
  credentials: IntegrationCredentials;
  settings: IntegrationSettings;
  sync_from_date: string | null;
  last_sync_at: string | null;
  last_error: string | null;
  sync_progress: SyncProgress | null;
  // New backfill tracking fields
  initial_sync_complete: boolean;
  last_backfill_date: string | null;
  incremental_sync_days: number;
  auto_sync_frequency: number; // 15, 30, 60 minutes or 0 = disabled
  created_at: string;
  updated_at: string;
}

export interface UtmChannelMapping {
  id: string;
  account_id: string;
  channel: string;
  category: string;
  match_type: "equals" | "contains" | "regex";
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  priority: number;
  is_active: boolean;
  created_at: string;
}

export interface UtmDiscovered {
  id: string;
  account_id: string;
  utm_source: string | null;
  utm_medium: string | null;
  sessions_count: number;
  first_seen_at: string | null;
  last_seen_at: string | null;
  assigned_channel: string | null;
  created_at: string;
}

export interface SyncLog {
  id: string;
  account_id: string;
  provider: IntegrationProvider;
  status: "success" | "error" | "partial";
  records_synced: number;
  date_range: { from: string; to: string } | null;
  error_message: string | null;
  duration_ms: number | null;
  triggered_by: "manual" | "cron" | "initial" | "queue";
  created_at: string;
}

export interface SyncQueueJob {
  id: string;
  account_id: string;
  provider: string;
  date_from: string;
  date_to: string;
  status: "pending" | "processing" | "completed" | "failed";
  error_message: string | null;
  attempts: number;
  priority: number;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

const DEFAULT_UTM_MAPPINGS: Omit<UtmChannelMapping, "id" | "account_id" | "created_at">[] = [
  { channel: "facebook", category: "media", match_type: "contains", utm_source: "fb,facebook,ig,instagram,meta", utm_medium: "cpc,paid,pago,ads", utm_campaign: null, priority: 10, is_active: true },
  { channel: "google", category: "media", match_type: "contains", utm_source: "google", utm_medium: "cpc,pmax,search,display", utm_campaign: null, priority: 10, is_active: true },
  { channel: "tiktok", category: "media", match_type: "contains", utm_source: "tiktok,tt", utm_medium: "cpc,paid,ads", utm_campaign: null, priority: 10, is_active: true },
  { channel: "pinterest", category: "media", match_type: "contains", utm_source: "pinterest,pin", utm_medium: "cpc,paid,ads", utm_campaign: null, priority: 10, is_active: true },
  { channel: "vip_group", category: "owned", match_type: "contains", utm_source: "whatsapp,telegram,wpp", utm_medium: null, utm_campaign: null, priority: 20, is_active: true },
  { channel: "email", category: "owned", match_type: "contains", utm_source: "mailchimp,klaviyo,brevo,email", utm_medium: "email", utm_campaign: null, priority: 5, is_active: true },
  { channel: "referral", category: "referral", match_type: "contains", utm_source: "linktree,linktr,blog", utm_medium: null, utm_campaign: null, priority: 5, is_active: true },
  { channel: "organic", category: "organic", match_type: "equals", utm_source: null, utm_medium: null, utm_campaign: null, priority: 0, is_active: true },
];

const MAX_SYNC_DAYS = 30;
const CHUNK_SIZE_DAYS: Record<string, number> = {
  ga4: 14,
  google_ads: 14,
  meta_ads: 14,
  wbuy: 14,
  magazord: 14,
  bagy: 7,
};
const DEFAULT_CHUNK_DAYS = 14;

export function useIntegrations() {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();
  const accountId = currentAccount?.id;

  // Fetch all integrations for current account
  const integrationsQuery = useQuery({
    queryKey: ["integrations", accountId],
    queryFn: async () => {
      if (!accountId) return [];
      const { data, error } = await supabase
        .from("account_integrations")
        .select("*")
        .eq("account_id", accountId);
      if (error) throw error;
      return (data || []).map((item) => ({
        ...item,
        sync_progress: item.sync_progress as unknown as SyncProgress | null,
        initial_sync_complete: item.initial_sync_complete ?? false,
        last_backfill_date: item.last_backfill_date ?? null,
        incremental_sync_days: item.incremental_sync_days ?? 3,
        auto_sync_frequency: item.auto_sync_frequency ?? 15,
      })) as AccountIntegration[];
    },
    enabled: !!accountId,
  });

  // Fetch UTM mappings
  const utmMappingsQuery = useQuery({
    queryKey: ["utm_mappings", accountId],
    queryFn: async () => {
      if (!accountId) return [];
      const { data, error } = await supabase
        .from("utm_channel_mappings")
        .select("*")
        .eq("account_id", accountId)
        .order("priority", { ascending: false });
      if (error) throw error;
      return data as UtmChannelMapping[];
    },
    enabled: !!accountId,
  });

  // Fetch discovered UTMs
  const utmDiscoveredQuery = useQuery({
    queryKey: ["utm_discovered", accountId],
    queryFn: async () => {
      if (!accountId) return [];
      const { data, error } = await supabase
        .from("utm_discovered")
        .select("*")
        .eq("account_id", accountId)
        .order("sessions_count", { ascending: false });
      if (error) throw error;
      return data as UtmDiscovered[];
    },
    enabled: !!accountId,
  });

  // Fetch sync logs
  const syncLogsQuery = useQuery({
    queryKey: ["sync_logs", accountId],
    queryFn: async () => {
      if (!accountId) return [];
      const { data, error } = await supabase
        .from("sync_logs")
        .select("*")
        .eq("account_id", accountId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as SyncLog[];
    },
    enabled: !!accountId,
  });

  // Fetch sync queue jobs (including recently completed for progress calculation)
  const syncQueueQuery = useQuery({
    queryKey: ["sync_queue", accountId],
    queryFn: async () => {
      if (!accountId) return [];
      
      // Get jobs from last 24 hours to show progress
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      
      const { data, error } = await supabase
        .from("sync_queue")
        .select("*")
        .eq("account_id", accountId)
        .or(`status.in.(pending,processing),completed_at.gte.${oneDayAgo}`)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as SyncQueueJob[];
    },
    enabled: !!accountId,
  });

  // Helper to get last sync times by type for a provider
  const getLastSyncTimes = (provider: IntegrationProvider): { 
    lastManualSyncAt: string | null; 
    lastAutoSyncAt: string | null 
  } => {
    const logs = syncLogsQuery.data || [];
    const providerLogs = logs.filter(l => l.provider === provider);
    
    const manualLog = providerLogs.find(l => l.triggered_by === "manual");
    const autoLog = providerLogs.find(l => l.triggered_by === "cron");
    
    return {
      lastManualSyncAt: manualLog?.created_at || null,
      lastAutoSyncAt: autoLog?.created_at || null,
    };
  };

  // Get integration by provider
  const getIntegration = (provider: IntegrationProvider): AccountIntegration | undefined => {
    return integrationsQuery.data?.find((i) => i.provider === provider);
  };

  // Upsert integration (saves config only - does NOT trigger backfill automatically)
  const upsertIntegration = useMutation({
    mutationFn: async (data: Partial<AccountIntegration> & { provider: IntegrationProvider }) => {
      if (!accountId) throw new Error("No account selected");
      
      // Check if integration exists
      const { data: existing } = await supabase
        .from("account_integrations")
        .select("id, initial_sync_complete")
        .eq("account_id", accountId)
        .eq("provider", data.provider)
        .maybeSingle();
      
      let result: AccountIntegration;
      
      if (existing) {
        // Update existing
        const { data: updateResult, error } = await supabase
          .from("account_integrations")
          .update({
            status: data.status,
            credentials: data.credentials as unknown as undefined,
            settings: data.settings as unknown as undefined,
            sync_from_date: data.sync_from_date,
            last_sync_at: data.last_sync_at,
            last_error: data.last_error,
            incremental_sync_days: data.incremental_sync_days,
            auto_sync_frequency: data.auto_sync_frequency,
          })
          .eq("id", existing.id)
          .select()
          .single();
        
        if (error) throw error;
        result = updateResult as unknown as AccountIntegration;
      } else {
        // Insert new
        const { data: insertResult, error } = await supabase
          .from("account_integrations")
          .insert([{
            account_id: accountId,
            provider: data.provider,
            status: data.status || "pending",
            credentials: (data.credentials || {}) as unknown as undefined,
            settings: (data.settings || {}) as unknown as undefined,
            sync_from_date: data.sync_from_date,
            incremental_sync_days: data.incremental_sync_days || 3,
            auto_sync_frequency: data.auto_sync_frequency ?? 15,
          }])
          .select()
          .single();
        
        if (error) throw error;
        result = insertResult as unknown as AccountIntegration;
      }
      
      // NOTE: We no longer auto-trigger backfill here.
      // User must explicitly click "Iniciar Primeira Sincronização" button.
      
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations", accountId] });
      queryClient.invalidateQueries({ queryKey: ["sync_queue", accountId] });
    },
    onError: (error) => {
      toast.error("Erro ao salvar integração: " + error.message);
    },
  });

  // Start first sync - called explicitly by user after saving credentials
  const startFirstSync = useMutation({
    mutationFn: async (provider: IntegrationProvider) => {
      if (!accountId) throw new Error("No account selected");
      
      console.log("Starting first sync for", provider);
      
      // Trigger sync-cron-universal to create queue jobs for this provider
      const { error } = await supabase.functions.invoke('sync-cron-universal', {
        body: { mode: 'backfill', accountId: accountId }
      });
      
      if (error) throw error;
      
      return provider;
    },
    onSuccess: (provider) => {
      queryClient.invalidateQueries({ queryKey: ["integrations", accountId] });
      queryClient.invalidateQueries({ queryKey: ["sync_queue", accountId] });
      toast.success(
        `Sincronização de ${provider.toUpperCase()} iniciada! Acompanhe o progresso na aba "Fila de Sync".`,
        { duration: 5000 }
      );
    },
    onError: (error) => {
      toast.error("Erro ao iniciar sincronização: " + error.message);
    },
  });

  // Delete integration
  const deleteIntegration = useMutation({
    mutationFn: async (provider: IntegrationProvider) => {
      if (!accountId) throw new Error("No account selected");
      
      const { error } = await supabase
        .from("account_integrations")
        .delete()
        .eq("account_id", accountId)
        .eq("provider", provider);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations", accountId] });
      toast.success("Integração desconectada");
    },
    onError: (error) => {
      toast.error("Erro ao desconectar: " + error.message);
    },
  });

  // Initialize default UTM mappings
  const initializeDefaultMappings = useMutation({
    mutationFn: async () => {
      if (!accountId) throw new Error("No account selected");
      
      const mappings = DEFAULT_UTM_MAPPINGS.map((m) => ({
        ...m,
        account_id: accountId,
      }));
      
      const { error } = await supabase
        .from("utm_channel_mappings")
        .insert(mappings);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["utm_mappings", accountId] });
    },
  });

  // Save UTM mapping
  const saveUtmMapping = useMutation({
    mutationFn: async (data: Partial<UtmChannelMapping> & { channel: string }) => {
      if (!accountId) throw new Error("No account selected");
      
      if (data.id) {
        const { error } = await supabase
          .from("utm_channel_mappings")
          .update(data)
          .eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("utm_channel_mappings")
          .insert({ account_id: accountId, ...data });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["utm_mappings", accountId] });
      toast.success("Mapeamento salvo");
    },
    onError: (error) => {
      toast.error("Erro ao salvar mapeamento: " + error.message);
    },
  });

  const deleteUtmMapping = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("utm_channel_mappings")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["utm_mappings", accountId] });
      toast.success("Mapeamento removido");
    },
  });

  // Re-classify all discovered UTMs based on current mappings
  const reclassifyUtms = useMutation({
    mutationFn: async () => {
      if (!accountId) throw new Error("No account selected");

      // Fetch current active mappings
      const { data: mappings, error: mappingsError } = await supabase
        .from("utm_channel_mappings")
        .select("*")
        .eq("account_id", accountId)
        .eq("is_active", true)
        .order("priority", { ascending: false });

      if (mappingsError) throw mappingsError;

      // Fetch all discovered UTMs
      const { data: utms, error: utmsError } = await supabase
        .from("utm_discovered")
        .select("*")
        .eq("account_id", accountId);

      if (utmsError) throw utmsError;
      if (!utms || utms.length === 0) return 0;

      let updated = 0;

      // Re-classify each UTM based on current mappings
      for (const utm of utms) {
        const source = (utm.utm_source || "").toLowerCase();
        const medium = (utm.utm_medium || "").toLowerCase();
        let newChannel: string | null = null;

        // Apply mappings in priority order
        for (const mapping of mappings || []) {
          let sourceMatch = !mapping.utm_source;
          let mediumMatch = !mapping.utm_medium;

          if (mapping.utm_source) {
            const patterns = mapping.utm_source.split(",").map((s: string) => s.trim().toLowerCase());
            sourceMatch = patterns.some((p: string) => source.includes(p));
          }
          if (mapping.utm_medium) {
            const patterns = mapping.utm_medium.split(",").map((s: string) => s.trim().toLowerCase());
            mediumMatch = patterns.some((p: string) => medium.includes(p));
          }

          if (sourceMatch && mediumMatch) {
            newChannel = mapping.channel;
            break;
          }
        }

        // Default fallbacks
        if (!newChannel) {
          if (source === "(direct)" || source === "direct" || medium === "(none)") {
            newChannel = "direct";
          } else {
            newChannel = "other";
          }
        }

        // Update if changed
        if (newChannel !== utm.assigned_channel) {
          await supabase
            .from("utm_discovered")
            .update({ assigned_channel: newChannel })
            .eq("id", utm.id);
          updated++;
        }
      }

      return updated;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["utm_discovered", accountId] });
      if (count && count > 0) {
        toast.success(`${count} UTMs reclassificadas com sucesso`);
      } else {
        toast.info("Nenhuma UTM precisou ser reclassificada");
      }
    },
    onError: (error) => {
      toast.error("Erro ao reclassificar UTMs: " + error.message);
    },
  });

  // Recover stuck syncs (syncing for more than 5 minutes)
  const recoverStuckSyncs = useMutation({
    mutationFn: async () => {
      if (!accountId) return;
      
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      
      const { data: stuckIntegrations } = await supabase
        .from("account_integrations")
        .select("id, provider")
        .eq("account_id", accountId)
        .eq("status", "syncing")
        .lt("updated_at", fiveMinutesAgo);
      
      if (stuckIntegrations && stuckIntegrations.length > 0) {
        for (const integration of stuckIntegrations) {
          await supabase
            .from("account_integrations")
            .update({ 
              status: "error", 
              last_error: "Sincronização travada - reinicie manualmente" 
            })
            .eq("id", integration.id);
        }
        return stuckIntegrations.length;
      }
      return 0;
    },
    onSuccess: (count) => {
      if (count && count > 0) {
        queryClient.invalidateQueries({ queryKey: ["integrations", accountId] });
        toast.info(`${count} sincronização(ões) travada(s) foram recuperadas`);
      }
    },
  });

  // Recover stuck queue jobs (processing for more than 30 minutes)
  const recoverStuckQueueJobs = useMutation({
    mutationFn: async () => {
      if (!accountId) return 0;
      
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      
      // Fetch jobs stuck in processing for more than 30 minutes
      const { data: stuckJobs, error: selectError } = await supabase
        .from("sync_queue")
        .select("id, attempts")
        .eq("account_id", accountId)
        .eq("status", "processing")
        .lt("started_at", thirtyMinutesAgo);
      
      if (selectError || !stuckJobs || stuckJobs.length === 0) return 0;
      
      let recovered = 0;
      for (const job of stuckJobs) {
        // If already tried 3+ times, mark as failed
        if ((job.attempts || 0) >= 3) {
          await supabase
            .from("sync_queue")
            .update({ 
              status: "failed", 
              error_message: "Timeout após múltiplas tentativas",
              completed_at: new Date().toISOString(),
            })
            .eq("id", job.id);
        } else {
          // Otherwise, reset to pending for retry
          await supabase
            .from("sync_queue")
            .update({ 
              status: "pending",
              started_at: null,
            })
            .eq("id", job.id);
        }
        recovered++;
      }
      
      return recovered;
    },
    onSuccess: (count) => {
      if (count && count > 0) {
        queryClient.invalidateQueries({ queryKey: ["sync_queue", accountId] });
        toast.info(`${count} job(s) travado(s) foram recuperados`);
      }
    },
  });

  // Cancel stuck sync manually
  const cancelSync = useMutation({
    mutationFn: async (provider: IntegrationProvider) => {
      if (!accountId) throw new Error("No account selected");
      
      await supabase
        .from("account_integrations")
        .update({ 
          status: "connected", 
          last_error: null 
        })
        .eq("account_id", accountId)
        .eq("provider", provider);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations", accountId] });
      toast.success("Sincronização cancelada");
    },
  });

  // Calculate sync days helper
  const calculateSyncDays = (fromDate: string, toDate: string): number => {
    const from = new Date(fromDate);
    const to = new Date(toDate);
    return Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
  };

  // Create chunks for long sync periods (provider-aware chunk sizes)
  const createSyncChunks = (fromDate: string, toDate: string, provider?: string): { date_from: string; date_to: string }[] => {
    const chunkDays = provider ? (CHUNK_SIZE_DAYS[provider] ?? DEFAULT_CHUNK_DAYS) : DEFAULT_CHUNK_DAYS;
    const chunks: { date_from: string; date_to: string }[] = [];
    let currentStart = new Date(fromDate);
    const endDate = new Date(toDate);

    while (currentStart <= endDate) {
      const chunkEnd = new Date(currentStart);
      chunkEnd.setDate(chunkEnd.getDate() + chunkDays - 1);
      
      if (chunkEnd > endDate) {
        chunkEnd.setTime(endDate.getTime());
      }

      chunks.push({
        date_from: currentStart.toISOString().split("T")[0],
        date_to: chunkEnd.toISOString().split("T")[0],
      });

      currentStart = new Date(chunkEnd);
      currentStart.setDate(currentStart.getDate() + 1);
    }

    return chunks;
  };

  // Queue long sync as multiple jobs
  const queueLongSync = useMutation({
    mutationFn: async ({ 
      provider, 
      dateFrom, 
      dateTo 
    }: { 
      provider: IntegrationProvider; 
      dateFrom: string; 
      dateTo: string;
    }) => {
      if (!accountId) throw new Error("No account selected");

      const chunks = createSyncChunks(dateFrom, dateTo, provider);
      
      // Insert all chunks into the queue
      const { error } = await supabase
        .from("sync_queue")
        .insert(
          chunks.map((chunk, index) => ({
            account_id: accountId,
            provider,
            date_from: chunk.date_from,
            date_to: chunk.date_to,
            status: "pending",
            priority: chunks.length - index, // Higher priority for earlier chunks
          }))
        );

      if (error) throw error;
      
      return chunks.length;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["sync_queue", accountId] });
      toast.success(
        `Sincronização dividida em ${count} etapas e adicionada à fila. ` +
        `O processamento acontecerá automaticamente em segundo plano.`,
        { duration: 6000 }
      );
    },
    onError: (error) => {
      toast.error("Erro ao agendar sincronização: " + error.message);
    },
  });

  // Cancel queued jobs
  const cancelQueuedJobs = useMutation({
    mutationFn: async (provider: IntegrationProvider) => {
      if (!accountId) throw new Error("No account selected");

      const { error } = await supabase
        .from("sync_queue")
        .delete()
        .eq("account_id", accountId)
        .eq("provider", provider)
        .in("status", ["pending", "processing"]);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sync_queue", accountId] });
      toast.success("Sincronizações agendadas canceladas");
    },
  });

  // Force full backfill for a specific provider (re-import all 13 months)
  const forceFullBackfill = useMutation({
    mutationFn: async (provider: IntegrationProvider) => {
      if (!accountId) throw new Error("No account selected");
      
      // 1. Delete all existing queue jobs for this provider
      await supabase
        .from("sync_queue")
        .delete()
        .eq("account_id", accountId)
        .eq("provider", provider);
      
      // 2. Reset backfill flags on the integration
      await supabase
        .from("account_integrations")
        .update({
          initial_sync_complete: false,
          last_backfill_date: null,
          sync_progress: null,
          last_error: null,
          status: "connected",
        })
        .eq("account_id", accountId)
        .eq("provider", provider);
      
      // 3. Trigger sync-cron-universal to recreate jobs
      await supabase.functions.invoke("sync-cron-universal", {
        body: { mode: "backfill", accountId },
      });
      
      return provider;
    },
    onSuccess: (provider) => {
      queryClient.invalidateQueries({ queryKey: ["integrations", accountId] });
      queryClient.invalidateQueries({ queryKey: ["sync_queue", accountId] });
      toast.success(
        `Histórico completo de ${provider.toUpperCase()} será reimportado. Acompanhe na aba "Fila de Sync".`,
        { duration: 6000 }
      );
    },
    onError: (error) => {
      toast.error("Erro ao reiniciar histórico: " + error.message);
    },
  });

  // Trigger sync with improved error handling and safety limits
  const triggerSync = useMutation({
    mutationFn: async ({ 
      provider, 
      dateFrom, 
      dateTo,
      force = false,
      useQueue = false // Option to queue long syncs instead of rejecting
    }: { 
      provider: IntegrationProvider; 
      dateFrom?: string; 
      dateTo?: string;
      force?: boolean;
      useQueue?: boolean;
    }) => {
      if (!accountId) throw new Error("No account selected");
      
      // Get integration to check sync_from_date
      const integration = integrationsQuery.data?.find(i => i.provider === provider);
      const effectiveFromDate = dateFrom || integration?.sync_from_date || 
        new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      const effectiveToDate = dateTo || new Date().toISOString().split("T")[0];
      
      // Check if period exceeds safe limit (only for wbuy due to rate limits)
      if (provider === "wbuy" && !force) {
        const days = calculateSyncDays(effectiveFromDate, effectiveToDate);
        if (days > MAX_SYNC_DAYS) {
          if (useQueue) {
            // Queue the sync instead of rejecting
            const chunks = createSyncChunks(effectiveFromDate, effectiveToDate);
            
            await supabase
              .from("sync_queue")
              .insert(
                chunks.map((chunk, index) => ({
                  account_id: accountId,
                  provider,
                  date_from: chunk.date_from,
                  date_to: chunk.date_to,
                  status: "pending",
                  priority: chunks.length - index,
                }))
              );
            
            return { queued: true, chunks: chunks.length };
          }
          
          throw new Error(
            `PERIOD_TOO_LONG:${days}:${MAX_SYNC_DAYS}:` +
            `Período de ${days} dias excede o limite seguro de ${MAX_SYNC_DAYS} dias. ` +
            `Para evitar timeout, sincronize períodos menores ou use a sincronização automática diária.`
          );
        }
      }
      
      // Update status to syncing
      await supabase
        .from("account_integrations")
        .update({ status: "syncing", updated_at: new Date().toISOString() })
        .eq("account_id", accountId)
        .eq("provider", provider);

      try {
        // Call the sync edge function with timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s timeout

        const functionNameMap: Record<string, string> = { google_ads: "sync-google_ads", meta_ads: "sync-meta-ads", magazord: "sync-magazord", bagy: "sync-bagy" };
        const functionName = functionNameMap[provider] || `sync-${provider}`;
        const { data, error } = await supabase.functions.invoke(functionName, {
          body: { 
            account_id: accountId,
            date_from: dateFrom,
            date_to: dateTo
          },
        });

        clearTimeout(timeoutId);

        if (error) {
          // Ensure status is reverted on error
          await supabase
            .from("account_integrations")
            .update({ status: "error", last_error: error.message })
            .eq("account_id", accountId)
            .eq("provider", provider);
          throw error;
        }
        return data;
      } catch (error) {
        // Ensure status is reverted on any error
        const message = error instanceof Error ? error.message : "Erro desconhecido";
        await supabase
          .from("account_integrations")
          .update({ status: "error", last_error: message })
          .eq("account_id", accountId)
          .eq("provider", provider);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ["integrations", accountId] });
      queryClient.invalidateQueries({ queryKey: ["sync_logs", accountId] });
      queryClient.invalidateQueries({ queryKey: ["sync_queue", accountId] });
      queryClient.invalidateQueries({ queryKey: ["dailyData"] });
      
      if (result?.queued) {
        toast.success(
          `Sincronização dividida em ${result.chunks} etapas e adicionada à fila.`,
          { duration: 6000 }
        );
      } else {
        toast.success(`Sincronização ${variables.provider.toUpperCase()} concluída`);
      }
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: ["integrations", accountId] });
      const message = error instanceof Error ? error.message : "Erro desconhecido";
      
      // Check if it's a period too long error
      if (message.startsWith("PERIOD_TOO_LONG:")) {
        const [, days, maxDays] = message.split(":");
        toast.error(
          `Período de ${days} dias excede o limite de ${maxDays} dias. ` +
          `Ajuste a data "Sincronizar desde" nas configurações da integração.`,
          { duration: 8000 }
        );
      } else {
        toast.error("Erro na sincronização: " + message);
      }
    },
  });

  return {
    integrations: integrationsQuery.data ?? [],
    utmMappings: utmMappingsQuery.data ?? [],
    utmDiscovered: utmDiscoveredQuery.data ?? [],
    syncLogs: syncLogsQuery.data ?? [],
    syncQueue: syncQueueQuery.data ?? [],
    isLoading: integrationsQuery.isLoading,
    isLoadingUtmDiscovered: utmDiscoveredQuery.isLoading,
    getIntegration,
    getLastSyncTimes,
    upsertIntegration,
    deleteIntegration,
    initializeDefaultMappings,
    saveUtmMapping,
    deleteUtmMapping,
    reclassifyUtms,
    triggerSync,
    cancelSync,
    recoverStuckSyncs,
    recoverStuckQueueJobs,
    queueLongSync,
    cancelQueuedJobs,
    forceFullBackfill,
    startFirstSync,
    calculateSyncDays,
    createSyncChunks,
    MAX_SYNC_DAYS,
    CHUNK_SIZE_DAYS,
    DEFAULT_CHUNK_DAYS,
    refetch: () => {
      integrationsQuery.refetch();
      utmMappingsQuery.refetch();
      utmDiscoveredQuery.refetch();
      syncLogsQuery.refetch();
      syncQueueQuery.refetch();
    },
    refetchUtmDiscovered: () => utmDiscoveredQuery.refetch(),
  };
}
