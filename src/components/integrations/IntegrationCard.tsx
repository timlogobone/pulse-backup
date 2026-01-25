import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Settings, 
  RefreshCw, 
  Unplug, 
  Check, 
  AlertCircle, 
  Clock,
  Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { IntegrationStatus, SyncProgress } from "@/hooks/useIntegrations";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
interface IntegrationCardProps {
  name: string;
  description: string;
  icon: React.ReactNode;
  status: IntegrationStatus;
  lastSyncAt?: string | null;
  lastError?: string | null;
  syncProgress?: SyncProgress | null;
  onConnect: () => void;
  onConfigure: () => void;
  onSync: () => void;
  onDisconnect: () => void;
  onCancelSync?: () => void;
  isSyncing?: boolean;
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
  onConnect,
  onConfigure,
  onSync,
  onDisconnect,
  onCancelSync,
  isSyncing = false,
}: IntegrationCardProps) {
  const config = statusConfig[status];
  const isConnected = status === "connected" || status === "syncing";
  const isSyncingStatus = status === "syncing" || isSyncing;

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
          <Badge variant={config.variant} className="flex items-center gap-1">
            {config.icon}
            {config.label}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="pt-0">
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

        {!isSyncingStatus && lastSyncAt && (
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
