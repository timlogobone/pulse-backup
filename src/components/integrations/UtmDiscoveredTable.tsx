import React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { CHANNEL_OPTIONS } from "@/lib/constants";
import { formatNumber } from "@/lib/constants";

export interface UtmDiscoveredRow {
  id: string;
  utm_source: string | null;
  utm_medium: string | null;
  sessions_count: number;
  first_seen_at: string | null;
  last_seen_at: string | null;
  assigned_channel: string | null;
}

interface UtmDiscoveredTableProps {
  data: UtmDiscoveredRow[];
  isLoading?: boolean;
  onCreateRule: (source: string, medium: string) => void;
}

export function UtmDiscoveredTable({ 
  data, 
  isLoading, 
  onCreateRule 
}: UtmDiscoveredTableProps) {
  const [search, setSearch] = React.useState("");

  const filteredData = React.useMemo(() => {
    if (!search) return data;
    const lower = search.toLowerCase();
    return data.filter(
      (row) =>
        row.utm_source?.toLowerCase().includes(lower) ||
        row.utm_medium?.toLowerCase().includes(lower) ||
        row.assigned_channel?.toLowerCase().includes(lower)
    );
  }, [data, search]);

  const getChannelInfo = (channel: string | null) => {
    const found = CHANNEL_OPTIONS.find((c) => c.value === channel);
    return found || { label: channel || "Não mapeado", icon: "❓" };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        Carregando UTMs descobertas...
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground space-y-2">
        <Search className="h-8 w-8 opacity-50" />
        <p>Nenhuma UTM descoberta ainda.</p>
        <p className="text-xs">Execute uma sincronização do GA4 para descobrir as UTMs da sua conta.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex items-center gap-2 mb-4 flex-shrink-0">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Filtrar por source, medium ou canal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Badge variant="secondary" className="whitespace-nowrap">
          {filteredData.length} de {data.length}
        </Badge>
      </div>

      <div className="flex-1 border rounded-lg overflow-hidden min-h-0">
        <div className="h-full overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-background z-10">
              <TableRow>
                <TableHead className="min-w-[180px]">utm_source</TableHead>
                <TableHead className="min-w-[150px]">utm_medium</TableHead>
                <TableHead className="text-right min-w-[100px]">Sessões</TableHead>
                <TableHead className="min-w-[160px]">Canal Atual</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.map((row) => {
                const channelInfo = getChannelInfo(row.assigned_channel);
                const isUnmapped = !row.assigned_channel || row.assigned_channel === "other";

                return (
                  <TableRow key={row.id} className={isUnmapped ? "bg-warning/5" : undefined}>
                    <TableCell className="font-mono text-sm">
                      {row.utm_source || "(not set)"}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {row.utm_medium || "(not set)"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(row.sessions_count)}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={isUnmapped ? "outline" : "secondary"}
                        className={isUnmapped ? "border-warning text-warning" : ""}
                      >
                        {channelInfo.icon} {channelInfo.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onCreateRule(row.utm_source || "", row.utm_medium || "")}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Regra
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      <p className="text-xs text-muted-foreground mt-3 flex-shrink-0">
        💡 UTMs com canal "Outros" ou "Não mapeado" precisam de uma regra de mapeamento para serem classificadas corretamente.
      </p>
    </div>
  );
}
