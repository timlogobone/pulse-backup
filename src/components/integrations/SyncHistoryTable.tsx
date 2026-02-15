import React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { SyncLog, IntegrationProvider } from "@/hooks/useIntegrations";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CheckCircle, XCircle, AlertTriangle } from "lucide-react";

interface SyncHistoryTableProps {
  logs: SyncLog[];
}

const providerLabels: Record<IntegrationProvider, string> = {
  ga4: "GA4",
  google_ads: "Google Ads",
  meta_ads: "Meta Ads",
  wbuy: "Wbuy",
  magazord: "Magazord",
  bagy: "Bagy",
};

const statusConfig = {
  success: { 
    icon: <CheckCircle className="h-4 w-4 text-green-500" />,
    label: "Sucesso",
    variant: "default" as const
  },
  error: { 
    icon: <XCircle className="h-4 w-4 text-destructive" />,
    label: "Erro",
    variant: "destructive" as const
  },
  partial: { 
    icon: <AlertTriangle className="h-4 w-4 text-warning" />,
    label: "Parcial",
    variant: "secondary" as const
  },
};

export function SyncHistoryTable({ logs }: SyncHistoryTableProps) {
  if (logs.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Nenhuma sincronização realizada ainda
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Data</TableHead>
          <TableHead>Plataforma</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Registros</TableHead>
          <TableHead>Período</TableHead>
          <TableHead>Origem</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {logs.map((log) => {
          const config = statusConfig[log.status];
          return (
            <TableRow key={log.id}>
              <TableCell className="text-sm">
                {format(new Date(log.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
              </TableCell>
              <TableCell>
                <Badge variant="outline">{providerLabels[log.provider]}</Badge>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {config.icon}
                  <span className="text-sm">{config.label}</span>
                </div>
                {log.error_message && (
                  <p className="text-xs text-destructive mt-1 max-w-xs truncate">
                    {log.error_message}
                  </p>
                )}
              </TableCell>
              <TableCell className="text-right font-medium">
                {log.records_synced.toLocaleString("pt-BR")}
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {log.date_range ? (
                  <>
                    {format(new Date(log.date_range.from), "dd/MM")} -{" "}
                    {format(new Date(log.date_range.to), "dd/MM")}
                  </>
                ) : (
                  "-"
                )}
              </TableCell>
              <TableCell className="text-sm text-muted-foreground capitalize">
                {log.triggered_by === "manual" ? "Manual" : 
                 log.triggered_by === "cron" ? "Automático" : "Inicial"}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
