import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { IntegrationStatus } from "@/hooks/useIntegrations";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface IntegrationCardProps {
  name: string;
  description: string;
  icon: React.ReactNode;
  status: IntegrationStatus;
  lastSyncAt?: string | null;
  lastError?: string | null;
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
        {lastSyncAt && (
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
