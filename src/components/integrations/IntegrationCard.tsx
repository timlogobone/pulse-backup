import React, { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  Settings, 
  RefreshCw, 
  Unplug, 
  Check, 
  AlertCircle, 
  Clock,
  Loader2,
  History,
  CheckCircle2,
  Zap,
  Instagram
} from "lucide-react";
import { cn } from "@/lib/utils";
import { IntegrationStatus, SyncProgress, SyncQueueJob } from "@/hooks/useIntegrations";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

function calculateEstimatedTime(jobs: SyncQueueJob[], pendingCount: number): string | null {
  // Get completed jobs with timing data
  const completedWithTiming = jobs.filter(j => 
    j.status === "completed" && j.started_at && j.completed_at
  );

  if (completedWithTiming.length === 0 || pendingCount === 0) {
    return null;
  }

  // Calculate average duration in milliseconds
  const durations = completedWithTiming.map(j => {
    const start = new Date(j.started_at!).getTime();
    const end = new Date(j.completed_at!).getTime();
    return end - start;
  });

  const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
  
  // Estimate remaining time (considering 1-min interval between jobs)
  const intervalMs = 60 * 1000; // 1 minute
  const estimatedMs = pendingCount * (avgDuration + intervalMs);

  // Format the time
  const minutes = Math.round(estimatedMs / 60000);
  if (minutes < 60) {
    return `~${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMins = minutes % 60;
  if (hours < 24) {
    return remainingMins > 0 ? `~${hours}h ${remainingMins}min` : `~${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours > 0 ? `~${days}d ${remainingHours}h` : `~${days}d`;
}

interface IntegrationCardProps {
  name: string;
  description: string;
  icon: React.ReactNode;
  status: IntegrationStatus;
  lastSyncAt?: string | null;
  lastError?: string | null;
  syncProgress?: SyncProgress | null;
  // New backfill props
  initialSyncComplete?: boolean;
  lastBackfillDate?: string | null;
  queuedJobs?: SyncQueueJob[];
  // New sync times by type
  lastManualSyncAt?: string | null;
  lastAutoSyncAt?: string | null;
  autoSyncFrequency?: number;
  // Sync from date for display
  syncFromDate?: string | null;
  // Instagram status for Meta Ads card
  instagramConnected?: boolean;
  instagramUsername?: string | null;
  onConnect: () => void;
  onConfigure: () => void;
  onSync: () => void;
  onDisconnect: () => void;
  onCancelSync?: () => void;
  onForceBackfill?: () => void;
  onStartFirstSync?: () => void;
  isSyncing?: boolean;
  isForceBackfillLoading?: boolean;
  isStartFirstSyncLoading?: boolean;
}

const statusConfig: Record<IntegrationStatus, { 
  label: string; 
  variant: "default" | "secondary" | "destructive" | "outline";
  icon: React.ReactNode;
}> = {
  pending: { 
    label: "Não conectado", 
    variant: "secondary",
    icon: <Clock className="h-3 w-3" />
  },
  connected: { 
    label: "Conectado", 
    variant: "default",
    icon: <Check className="h-3 w-3" />
  },
  error: { 
    label: "Erro", 
    variant: "destructive",
    icon: <AlertCircle className="h-3 w-3" />
  },
  syncing: { 
    label: "Sincronizando", 
    variant: "outline",
    icon: <Loader2 className="h-3 w-3 animate-spin" />
  },
};

export function IntegrationCard({
  name,
  description,
  icon,
  status,
  lastSyncAt,
  lastError,
  syncProgress,
  initialSyncComplete,
  lastBackfillDate,
  queuedJobs = [],
  lastManualSyncAt,
  lastAutoSyncAt,
  autoSyncFrequency,
  syncFromDate,
  instagramConnected,
  instagramUsername,
  onConnect,
  onConfigure,
  onSync,
  onDisconnect,
  onCancelSync,
  onForceBackfill,
  onStartFirstSync,
  isSyncing = false,
  isForceBackfillLoading = false,
  isStartFirstSyncLoading = false,
}: IntegrationCardProps) {
  const config = statusConfig[status];
  const isConnected = status === "connected" || status === "syncing";
  const isSyncingStatus = status === "syncing" || isSyncing;
  const pendingJobs = queuedJobs.filter(j => j.status === "pending" || j.status === "processing").length;
  const completedJobs = queuedJobs.filter(j => j.status === "completed").length;
  const totalJobs = pendingJobs + completedJobs;
  const hasBackfillInProgress = isConnected && !initialSyncComplete && pendingJobs > 0;
  const backfillProgressPercent = totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 0;
  
  // NEW STATE: Awaiting first sync (credentials saved, but no jobs created yet)
  const awaitingFirstSync = isConnected && !initialSyncComplete && pendingJobs === 0 && syncFromDate;

  // Calculate estimated time to completion
  const estimatedTime = useMemo(() => 
    calculateEstimatedTime(queuedJobs, pendingJobs),
    [queuedJobs, pendingJobs]
  );

  return (
    <Card className={cn(
      "transition-all hover:shadow-md",
      status === "error" && "border-destructive/50"
    )}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              {icon}
            </div>
            <div>
              <CardTitle className="text-base">{name}</CardTitle>
              <CardDescription className="text-xs mt-0.5">{description}</CardDescription>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge variant={config.variant} className="flex items-center gap-1">
              {config.icon}
              {config.label}
            </Badge>
            {/* Instagram Status Badge for Meta Ads */}
            {instagramConnected !== undefined && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge 
                    variant={instagramConnected ? "outline" : "secondary"} 
                    className={cn(
                      "flex items-center gap-1 text-[10px] px-1.5 py-0.5",
                      instagramConnected 
                        ? "border-pink-300 text-pink-600 dark:border-pink-700 dark:text-pink-400" 
                        : "text-muted-foreground"
                    )}
                  >
                    <Instagram className="h-2.5 w-2.5" />
                    {instagramConnected ? "IG" : "IG —"}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent side="left" className="text-xs">
                  {instagramConnected ? (
                    <span>Instagram conectado: @{instagramUsername}</span>
                  ) : (
                    <span>Instagram não configurado. Configure nas opções.</span>
                  )}
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="pt-0">
        {/* Backfill Progress Display */}
        {hasBackfillInProgress && (
          <div className="mb-3 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <History className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 animate-pulse" />
                <span className="text-xs font-medium text-blue-800 dark:text-blue-300">
                  Importando histórico
                </span>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="secondary" className="bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 text-[10px] px-1.5 py-0.5 cursor-help">
                    {pendingJobs} {pendingJobs === 1 ? 'job' : 'jobs'} restantes
                  </Badge>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  <div className="space-y-1">
                    <p className="font-medium">Estimativa de conclusão</p>
                    {estimatedTime ? (
                      <p className="text-muted-foreground">
                        Tempo restante: <span className="text-foreground tabular-nums">{estimatedTime}</span>
                      </p>
                    ) : (
                      <p className="text-muted-foreground">Calculando com base no histórico...</p>
                    )}
                    <p className="text-[10px] text-muted-foreground">
                      {completedJobs} jobs concluídos • Fila a cada 1 min
                    </p>
                  </div>
                </TooltipContent>
              </Tooltip>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-blue-600 dark:text-blue-400">
                <span className="tabular-nums">{completedJobs} de {totalJobs} etapas</span>
                <span className="tabular-nums font-medium">{backfillProgressPercent}%</span>
              </div>
              <Progress value={backfillProgressPercent || 5} className="h-2" />
              <p className="text-[10px] text-muted-foreground mt-1">
                Processamento automático a cada 1 min
              </p>
            </div>
          </div>
        )}

        {/* Awaiting First Sync - User must click to start */}
        {awaitingFirstSync && (
          <div className="mb-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Zap className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-medium text-amber-800 dark:text-amber-300">
                  Pronto para sincronizar
                </span>
              </div>
            </div>
            <p className="text-xs text-amber-700 dark:text-amber-400 mb-2">
              Período: {syncFromDate} até hoje
            </p>
            <Button 
              size="sm" 
              onClick={onStartFirstSync}
              disabled={isStartFirstSyncLoading}
              className="w-full"
            >
              {isStartFirstSyncLoading ? (
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
              ) : (
                <Zap className="h-3 w-3 mr-1" />
              )}
              Iniciar Primeira Sincronização
            </Button>
          </div>
        )}

        {/* Backfill Complete Badge */}
        {isConnected && initialSyncComplete && !isSyncingStatus && (
          <div className="mb-3 flex items-center gap-2 text-xs text-green-600 dark:text-green-400">
            <CheckCircle2 className="h-3 w-3" />
            <span>
              Histórico completo • 
              {autoSyncFrequency === 0 
                ? " Atualização automática desabilitada"
                : ` Atualização a cada ${autoSyncFrequency} min`
              }
            </span>
          </div>
        )}

        {/* Sync Progress Display */}
        {isSyncingStatus && syncProgress && (
          <div className="mb-3 p-3 rounded-lg bg-muted/50 border">
            <div className="flex items-center gap-2 mb-2">
              <Loader2 className="h-3 w-3 animate-spin text-primary" />
              <span className="text-xs font-medium text-foreground">
                {syncProgress.status_message}
              </span>
            </div>
            {syncProgress.current_page > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Página {syncProgress.current_page}</span>
                  <span>{syncProgress.total_orders} pedidos</span>
                </div>
                <Progress value={syncProgress.current_page * 10} className="h-1.5" />
              </div>
            )}
          </div>
        )}

        {!isSyncingStatus && !hasBackfillInProgress && (lastManualSyncAt || lastAutoSyncAt) && (
          <div className="mb-3 space-y-1 text-xs text-muted-foreground">
            {lastManualSyncAt && (
              <p className="flex items-center gap-1.5">
                <RefreshCw className="h-3 w-3" />
                Manual: {formatDistanceToNow(new Date(lastManualSyncAt), { 
                  addSuffix: true, 
                  locale: ptBR 
                })}
              </p>
            )}
            {lastAutoSyncAt && (
              <p className="flex items-center gap-1.5">
                <Clock className="h-3 w-3" />
                Automático: {formatDistanceToNow(new Date(lastAutoSyncAt), { 
                  addSuffix: true, 
                  locale: ptBR 
                })}
              </p>
            )}
          </div>
        )}
        
        {/* Fallback to simple last sync if no detailed times */}
        {!isSyncingStatus && !hasBackfillInProgress && !lastManualSyncAt && !lastAutoSyncAt && lastSyncAt && (
          <p className="text-xs text-muted-foreground mb-3">
            Última sincronização:{" "}
            {formatDistanceToNow(new Date(lastSyncAt), { 
              addSuffix: true, 
              locale: ptBR 
            })}
          </p>
        )}
        
        {status === "error" && lastError && (
          <div className="mb-3 p-2 rounded bg-destructive/10 text-destructive text-xs">
            {lastError}
          </div>
        )}

        <div className="flex gap-2">
          {!isConnected ? (
            <Button onClick={onConnect} className="flex-1">
              Conectar
            </Button>
          ) : (
            <>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onConfigure}
                className="flex-1"
                disabled={isSyncingStatus}
              >
                <Settings className="h-4 w-4 mr-1" />
                Configurar
              </Button>
              {isSyncingStatus ? (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={onCancelSync}
                  className="text-orange-600 hover:text-orange-700 border-orange-300"
                >
                  <Clock className="h-4 w-4 mr-1" />
                  Cancelar
                </Button>
              ) : (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={onSync}
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              )}
              {/* Force Backfill Button - only when connected and initial sync complete */}
              {initialSyncComplete && !hasBackfillInProgress && onForceBackfill && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={onForceBackfill}
                      disabled={isForceBackfillLoading || isSyncingStatus}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {isForceBackfillLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <History className="h-4 w-4" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    Refazer histórico completo (13 meses)
                  </TooltipContent>
                </Tooltip>
              )}
              <Button 
                variant="ghost" 
                size="sm"
                onClick={onDisconnect}
                className="text-destructive hover:text-destructive"
                disabled={isSyncingStatus}
              >
                <Unplug className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
