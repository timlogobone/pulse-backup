import React from "react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Clock, RefreshCw, Zap } from "lucide-react";

interface SyncHistoryBadgeProps {
  lastManualSyncAt: string | null;
  lastAutoSyncAt: string | null;
  showBoth?: boolean;
}

export function SyncHistoryBadge({ 
  lastManualSyncAt, 
  lastAutoSyncAt,
  showBoth = false,
}: SyncHistoryBadgeProps) {
  const formatTime = (date: string | null) => {
    if (!date) return "Nunca";
    return formatDistanceToNow(new Date(date), { 
      addSuffix: true, 
      locale: ptBR 
    });
  };

  // Show both if requested, otherwise show the most recent
  if (showBoth) {
    return (
      <div className="space-y-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <RefreshCw className="h-3 w-3" />
          <span>Manual: {formatTime(lastManualSyncAt)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Zap className="h-3 w-3" />
          <span>Automático: {formatTime(lastAutoSyncAt)}</span>
        </div>
      </div>
    );
  }

  // Find the most recent sync
  const lastManual = lastManualSyncAt ? new Date(lastManualSyncAt).getTime() : 0;
  const lastAuto = lastAutoSyncAt ? new Date(lastAutoSyncAt).getTime() : 0;
  
  const mostRecent = lastManual > lastAuto ? lastManualSyncAt : lastAutoSyncAt;
  const isManual = lastManual > lastAuto;
  
  if (!mostRecent) {
    return (
      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Clock className="h-3 w-3" />
        Nunca sincronizado
      </p>
    );
  }

  return (
    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
      {isManual ? <RefreshCw className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
      <span>
        {isManual ? "Manual" : "Auto"}:{" "}
        {formatTime(mostRecent)}
      </span>
    </p>
  );
}
