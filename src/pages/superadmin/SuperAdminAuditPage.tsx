import React, { useEffect, useState } from "react";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Loader2, Activity } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface AuditEntry {
  id: string;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  metadata: Record<string, any>;
  created_at: string;
}

const ACTION_COLORS: Record<string, string> = {
  create: "bg-green-500/10 text-green-500 border-green-500/30",
  update: "bg-blue-500/10 text-blue-500 border-blue-500/30",
  delete: "bg-red-500/10 text-red-500 border-red-500/30",
  approve: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30",
  block: "bg-red-500/10 text-red-500 border-red-500/30",
  suspend: "bg-amber-500/10 text-amber-500 border-amber-500/30",
  impersonate: "bg-purple-500/10 text-purple-500 border-purple-500/30",
};

export default function SuperAdminAuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAudit = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("audit_log")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100);
        if (error) throw error;
        setEntries((data || []) as AuditEntry[]);
      } catch (error) {
        console.error("Error fetching audit log:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAudit();
  }, []);

  const getActionColor = (action: string) => {
    const key = action.split(".")[0];
    return ACTION_COLORS[key] || "bg-muted text-muted-foreground";
  };

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Auditoria</h1>
          <p className="text-muted-foreground">Registro de ações administrativas</p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Activity className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <h3 className="text-lg font-semibold mb-1">Nenhum registro</h3>
            <p className="text-muted-foreground text-sm">As ações administrativas aparecerão aqui.</p>
          </div>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Ator</TableHead>
                  <TableHead>Alvo</TableHead>
                  <TableHead>Detalhes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {format(new Date(entry.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                    </TableCell>
                    <TableCell>
                      <Badge className={getActionColor(entry.action)}>
                        {entry.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">{entry.actor_email || "—"}</TableCell>
                    <TableCell className="text-sm">
                      {entry.target_type && (
                        <span className="text-muted-foreground">
                          {entry.target_type}: {entry.target_id?.slice(0, 8)}…
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                      {entry.metadata && Object.keys(entry.metadata).length > 0
                        ? JSON.stringify(entry.metadata).slice(0, 80)
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}
