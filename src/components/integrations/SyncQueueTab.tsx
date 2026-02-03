import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Trash2, Clock, CheckCircle, XCircle, Loader2, RefreshCw, Timer, AlertCircle } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { SyncQueueJob } from "@/hooks/useIntegrations";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";

interface SyncQueueTabProps {
  queuedJobs: SyncQueueJob[];
  onRecoverStuck?: () => void;
  isRecoveringStuck?: boolean;
}

const PROVIDER_NAMES: Record<string, string> = {
  wbuy: "Wbuy",
  ga4: "Google Analytics 4",
  google_ads: "Google Ads",
  meta_ads: "Meta Ads",
};

// Chunk sizes by provider (must match sync-cron-universal logic)
const PROVIDER_CHUNK_SIZES: Record<string, number> = {
  wbuy: 14,
  ga4: 90,
  google_ads: 90,
  meta_ads: 90,
};

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ReactNode }> = {
  pending: { label: "Pendente", variant: "secondary", icon: <Clock className="h-3 w-3" /> },
  processing: { label: "Processando", variant: "default", icon: <Loader2 className="h-3 w-3 animate-spin" /> },
  completed: { label: "Concluído", variant: "outline", icon: <CheckCircle className="h-3 w-3 text-green-500" /> },
  failed: { label: "Falhou", variant: "destructive", icon: <XCircle className="h-3 w-3" /> },
};

// Calculate estimated completion time
function calculateEstimatedCompletion(jobs: SyncQueueJob[]): { 
  estimatedMinutes: number | null; 
  avgProcessingTime: number | null;
  pendingJobs: number;
} {
  const completedJobs = jobs.filter(j => 
    j.status === "completed" && j.started_at && j.completed_at
  );
  const pendingJobs = jobs.filter(j => j.status === "pending" || j.status === "processing").length;

  if (completedJobs.length === 0 || pendingJobs === 0) {
    return { estimatedMinutes: null, avgProcessingTime: null, pendingJobs };
  }

  // Calculate average processing time in minutes
  const processingTimes = completedJobs.map(job => {
    const start = new Date(job.started_at!).getTime();
    const end = new Date(job.completed_at!).getTime();
    return (end - start) / 1000 / 60; // minutes
  });

  const avgProcessingTime = processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length;
  
  // Add 2 minutes interval between jobs (cron interval)
  const intervalMinutes = 2;
  const estimatedMinutes = pendingJobs * (avgProcessingTime + intervalMinutes);

  return { estimatedMinutes, avgProcessingTime, pendingJobs };
}

function formatDuration(minutes: number): string {
  if (minutes < 1) return "< 1 minuto";
  if (minutes < 60) return `${Math.round(minutes)} minutos`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = Math.round(minutes % 60);
  if (remainingMinutes === 0) return `${hours}h`;
  return `${hours}h ${remainingMinutes}min`;
}

export function SyncQueueTab({ queuedJobs, onRecoverStuck, isRecoveringStuck }: SyncQueueTabProps) {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();

  // Fetch all queue jobs including completed ones
  const { data: allJobs, isLoading, refetch } = useQuery({
    queryKey: ["sync-queue-all", currentAccount?.id],
    queryFn: async () => {
      if (!currentAccount?.id) return [];
      
      const { data, error } = await supabase
        .from("sync_queue")
        .select("*")
        .eq("account_id", currentAccount.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data as SyncQueueJob[];
    },
    enabled: !!currentAccount?.id,
    refetchInterval: 5000, // Poll every 5 seconds
  });

  const handleClearCompleted = async () => {
    if (!currentAccount?.id) return;
    
    await supabase
      .from("sync_queue")
      .delete()
      .eq("account_id", currentAccount.id)
      .eq("status", "completed");
    
    queryClient.invalidateQueries({ queryKey: ["sync-queue-all"] });
    queryClient.invalidateQueries({ queryKey: ["integrations"] });
  };

  const handleDeleteJob = async (jobId: string) => {
    await supabase
      .from("sync_queue")
      .delete()
      .eq("id", jobId);
    
    queryClient.invalidateQueries({ queryKey: ["sync-queue-all"] });
    queryClient.invalidateQueries({ queryKey: ["integrations"] });
  };

  const jobs = allJobs || queuedJobs;
  
  const pendingCount = jobs.filter(j => j.status === "pending").length;
  const processingCount = jobs.filter(j => j.status === "processing").length;
  const completedCount = jobs.filter(j => j.status === "completed").length;
  const failedCount = jobs.filter(j => j.status === "failed").length;

  // Calculate stuck processing count (processing for more than 30 minutes)
  const stuckProcessingCount = useMemo(() => {
    const thirtyMinutesAgo = Date.now() - 30 * 60 * 1000;
    return jobs.filter(j => {
      if (j.status !== "processing" || !j.started_at) return false;
      const startedAt = new Date(j.started_at).getTime();
      return startedAt < thirtyMinutesAgo;
    }).length;
  }, [jobs]);

  // Calculate estimated completion
  const estimatedCompletion = useMemo(() => calculateEstimatedCompletion(jobs), [jobs]);

  return (
    <div className="space-y-4">
      {/* Estimated Completion Card */}
      {estimatedCompletion.estimatedMinutes !== null && estimatedCompletion.pendingJobs > 0 && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-primary/10">
                <Timer className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">Tempo estimado para conclusão</p>
                <p className="text-2xl font-bold text-primary">
                  {formatDuration(estimatedCompletion.estimatedMinutes)}
                </p>
              </div>
              <div className="text-right text-xs text-muted-foreground">
                <p>{estimatedCompletion.pendingJobs} jobs restantes</p>
                {estimatedCompletion.avgProcessingTime && (
                  <p>~{estimatedCompletion.avgProcessingTime.toFixed(1)} min/job</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-2xl font-bold">{pendingCount}</p>
                <p className="text-xs text-muted-foreground">Pendentes</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 text-primary animate-spin" />
              <div>
                <p className="text-2xl font-bold">{processingCount}</p>
                <p className="text-xs text-muted-foreground">Processando</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <div>
                <p className="text-2xl font-bold">{completedCount}</p>
                <p className="text-xs text-muted-foreground">Concluídos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-destructive" />
              <div>
                <p className="text-2xl font-bold">{failedCount}</p>
                <p className="text-xs text-muted-foreground">Falharam</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Queue Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-3">
          <CardTitle className="text-base">Fila de Sincronização</CardTitle>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-1" />
              Atualizar
            </Button>
            {stuckProcessingCount > 0 && onRecoverStuck && (
              <Button 
                variant="destructive" 
                size="sm" 
                onClick={onRecoverStuck}
                disabled={isRecoveringStuck}
              >
                {isRecoveringStuck ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <AlertCircle className="h-4 w-4 mr-1" />
                )}
                Recuperar {stuckProcessingCount} Travados
              </Button>
            )}
            {completedCount > 0 && (
              <Button variant="outline" size="sm" onClick={handleClearCompleted}>
                <Trash2 className="h-4 w-4 mr-1" />
                Limpar Concluídos
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : jobs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>Nenhum job na fila</p>
              <p className="text-xs mt-1">Os jobs aparecerão aqui quando uma sincronização histórica for iniciada</p>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Provider</TableHead>
                    <TableHead>Período</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Tentativas</TableHead>
                    <TableHead>Criado</TableHead>
                    <TableHead className="w-[60px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.map((job) => {
                    const statusConfig = STATUS_CONFIG[job.status] || STATUS_CONFIG.pending;
                    
                      const chunkSize = PROVIDER_CHUNK_SIZES[job.provider] || 14;
                      
                      return (
                        <TableRow key={job.id}>
                          <TableCell className="font-medium">
                            <div className="flex flex-col">
                              <span>{PROVIDER_NAMES[job.provider] || job.provider}</span>
                              <span className="text-xs text-muted-foreground">{chunkSize} dias/chunk</span>
                            </div>
                          </TableCell>
                        <TableCell className="text-sm">
                          {format(new Date(job.date_from), "dd/MM/yy", { locale: ptBR })}
                          {" → "}
                          {format(new Date(job.date_to), "dd/MM/yy", { locale: ptBR })}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusConfig.variant} className="gap-1">
                            {statusConfig.icon}
                            {statusConfig.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {job.attempts || 0}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDistanceToNow(new Date(job.created_at), { 
                            addSuffix: true, 
                            locale: ptBR 
                          })}
                        </TableCell>
                        <TableCell>
                          {(job.status === "pending" || job.status === "failed") && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() => handleDeleteJob(job.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          
          {/* Error messages */}
          {jobs.some(j => j.status === "failed" && j.error_message) && (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium text-destructive">Erros:</p>
              {jobs
                .filter(j => j.status === "failed" && j.error_message)
                .slice(0, 3)
                .map((job) => (
                  <div key={job.id} className="text-xs bg-destructive/10 text-destructive p-2 rounded">
                    <span className="font-medium">{PROVIDER_NAMES[job.provider]}:</span> {job.error_message}
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
