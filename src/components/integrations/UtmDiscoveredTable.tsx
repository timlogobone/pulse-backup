import React from "react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Check, AlertCircle, Sparkles, X, Loader2, CheckCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { CHANNEL_OPTIONS } from "@/lib/constants";
import { formatNumber } from "@/lib/constants";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface UtmDiscoveredRow {
  id: string;
  utm_source: string | null;
  utm_medium: string | null;
  sessions_count: number;
  first_seen_at: string | null;
  last_seen_at: string | null;
  assigned_channel: string | null;
}

export interface AISuggestion {
  utm_id: string;
  channel: string;
  category: string;
  confidence: "high" | "medium" | "low";
  reason: string;
}

interface UtmDiscoveredTableProps {
  data: UtmDiscoveredRow[];
  isLoading?: boolean;
  onCreateRule: (source: string, medium: string) => void;
  onAcceptSuggestion?: (utmId: string, channel: string, category: string, source: string, medium: string) => void;
  onAcceptAll?: (suggestions: Array<{ channel: string; category: string; source: string; medium: string }>) => void;
}

export function UtmDiscoveredTable({ 
  data, isLoading, onCreateRule, onAcceptSuggestion, onAcceptAll,
}: UtmDiscoveredTableProps) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"unmapped" | "mapped" | "all">("unmapped");
  const [suggestions, setSuggestions] = React.useState<AISuggestion[]>([]);
  const [isLoadingAI, setIsLoadingAI] = React.useState(false);
  const [acceptedIds, setAcceptedIds] = React.useState<Set<string>>(new Set());

  const { unmappedCount, mappedCount } = React.useMemo(() => {
    let unmapped = 0, mapped = 0;
    for (const row of data) {
      if (row.assigned_channel && row.assigned_channel !== "other") mapped++;
      else unmapped++;
    }
    return { unmappedCount: unmapped, mappedCount: mapped };
  }, [data]);

  const filteredData = React.useMemo(() => {
    let result = data;
    if (statusFilter !== "all") {
      result = result.filter((row) => {
        const isMapped = row.assigned_channel && row.assigned_channel !== "other";
        return statusFilter === "mapped" ? isMapped : !isMapped;
      });
    }
    if (search) {
      const lower = search.toLowerCase();
      result = result.filter(
        (row) =>
          row.utm_source?.toLowerCase().includes(lower) ||
          row.utm_medium?.toLowerCase().includes(lower) ||
          row.assigned_channel?.toLowerCase().includes(lower)
      );
    }
    return result;
  }, [data, search, statusFilter]);

  const getChannelInfo = (channel: string | null) => {
    return CHANNEL_OPTIONS.find((c) => c.value === channel) || { label: channel || "Não mapeado", icon: "❓" };
  };

  const handleSuggestAI = async () => {
    const unmapped = data.filter(r => !r.assigned_channel || r.assigned_channel === "other");
    if (unmapped.length === 0) {
      toast.info("Todas as UTMs já estão mapeadas!");
      return;
    }

    setIsLoadingAI(true);
    setSuggestions([]);
    setAcceptedIds(new Set());

    try {
      const { data: result, error } = await supabase.functions.invoke("suggest-utm-mappings", {
        body: {
          utms: unmapped.map(u => ({
            id: u.id,
            utm_source: u.utm_source,
            utm_medium: u.utm_medium,
            sessions_count: u.sessions_count,
          })),
          channels: CHANNEL_OPTIONS.map(c => ({
            value: c.value,
            label: c.label,
            defaultCategory: c.defaultCategory,
          })),
        },
      });

      if (error) throw error;
      if (result?.suggestions) {
        setSuggestions(result.suggestions);
        toast.success(`${result.suggestions.length} sugestões geradas pela IA`);
      }
    } catch (err: unknown) {
      console.error("AI suggestion error:", err);
      const message = err instanceof Error ? err.message : "Erro ao gerar sugestões";
      toast.error(message);
    } finally {
      setIsLoadingAI(false);
    }
  };

  const handleAccept = (suggestion: AISuggestion) => {
    const utm = data.find(r => r.id === suggestion.utm_id);
    if (!utm) return;
    onAcceptSuggestion?.(
      suggestion.utm_id, suggestion.channel, suggestion.category,
      utm.utm_source || "", utm.utm_medium || ""
    );
    setAcceptedIds(prev => new Set(prev).add(suggestion.utm_id));
  };

  const handleDismiss = (utmId: string) => {
    setSuggestions(prev => prev.filter(s => s.utm_id !== utmId));
  };

  const handleAcceptAllHigh = () => {
    const highConfidence = suggestions.filter(
      s => s.confidence === "high" && !acceptedIds.has(s.utm_id)
    );
    if (highConfidence.length === 0) {
      toast.info("Nenhuma sugestão de alta confiança pendente");
      return;
    }
    const rules = highConfidence.map(s => {
      const utm = data.find(r => r.id === s.utm_id);
      return {
        channel: s.channel,
        category: s.category,
        source: utm?.utm_source || "",
        medium: utm?.utm_medium || "",
      };
    });
    onAcceptAll?.(rules);
    setAcceptedIds(prev => {
      const next = new Set(prev);
      highConfidence.forEach(s => next.add(s.utm_id));
      return next;
    });
  };

  const getSuggestionForUtm = (utmId: string) => suggestions.find(s => s.utm_id === utmId);

  const pendingHighCount = suggestions.filter(
    s => s.confidence === "high" && !acceptedIds.has(s.utm_id)
  ).length;

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center py-12 text-muted-foreground">
        Carregando UTMs descobertas...
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-12 text-muted-foreground space-y-2">
        <Search className="h-8 w-8 opacity-50" />
        <p>Nenhuma UTM descoberta ainda.</p>
        <p className="text-xs">Execute uma sincronização do GA4 para descobrir as UTMs da sua conta.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      {/* Status filter + AI button */}
      <div className="flex items-center justify-between gap-3 mb-3 flex-shrink-0">
        <ToggleGroup 
          type="single" value={statusFilter} 
          onValueChange={(v) => v && setStatusFilter(v as typeof statusFilter)}
          className="justify-start"
        >
          <ToggleGroupItem value="unmapped" className="gap-1.5 text-xs px-3">
            <AlertCircle className="h-3.5 w-3.5" />
            Não Mapeadas
            {unmappedCount > 0 && (
              <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-xs">{unmappedCount}</Badge>
            )}
          </ToggleGroupItem>
          <ToggleGroupItem value="mapped" className="gap-1.5 text-xs px-3">
            <Check className="h-3.5 w-3.5" />
            Mapeadas
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{mappedCount}</Badge>
          </ToggleGroupItem>
          <ToggleGroupItem value="all" className="gap-1.5 text-xs px-3">
            Todas
            <Badge variant="outline" className="ml-1 h-5 px-1.5 text-xs">{data.length}</Badge>
          </ToggleGroupItem>
        </ToggleGroup>

        {unmappedCount > 0 && (
          <Button
            variant="outline" size="sm"
            onClick={handleSuggestAI}
            disabled={isLoadingAI}
            className="gap-1.5"
          >
            {isLoadingAI ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {isLoadingAI ? "Analisando..." : "Sugerir com IA"}
          </Button>
        )}
      </div>

      {/* Search + accept all */}
      <div className="flex items-center gap-2 mb-3 flex-shrink-0">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Filtrar por source, medium ou canal..."
            value={search} onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Badge variant="secondary" className="whitespace-nowrap">{filteredData.length} resultados</Badge>
        {pendingHighCount > 0 && (
          <Button variant="default" size="sm" onClick={handleAcceptAllHigh} className="gap-1.5 whitespace-nowrap">
            <CheckCheck className="h-4 w-4" />
            Aceitar Todas ({pendingHighCount})
          </Button>
        )}
      </div>

      <div className="flex-1 min-h-0 border rounded-lg overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 bg-background z-10">
            <TableRow>
              <TableHead className="min-w-[180px]">utm_source</TableHead>
              <TableHead className="min-w-[150px]">utm_medium</TableHead>
              <TableHead className="text-right min-w-[100px]">Sessões</TableHead>
              <TableHead className="min-w-[160px]">Canal Atual</TableHead>
              {suggestions.length > 0 && (
                <TableHead className="min-w-[200px]">Sugestão IA</TableHead>
              )}
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.map((row) => {
              const channelInfo = getChannelInfo(row.assigned_channel);
              const isUnmapped = !row.assigned_channel || row.assigned_channel === "other";
              const suggestion = getSuggestionForUtm(row.id);
              const isAccepted = acceptedIds.has(row.id);

              return (
                <TableRow key={row.id} className={isUnmapped ? "bg-warning/5" : undefined}>
                  <TableCell className="font-mono text-sm">{row.utm_source || "(not set)"}</TableCell>
                  <TableCell className="font-mono text-sm">{row.utm_medium || "(not set)"}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(row.sessions_count)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={isUnmapped ? "outline" : "secondary"}
                      className={isUnmapped ? "border-warning text-warning" : ""}
                    >
                      {channelInfo.icon} {channelInfo.label}
                    </Badge>
                  </TableCell>
                  {suggestions.length > 0 && (
                    <TableCell>
                      {suggestion && !isAccepted ? (
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={
                              suggestion.confidence === "high"
                                ? "border-green-500 text-green-700 bg-green-50 dark:bg-green-950 dark:text-green-400"
                                : suggestion.confidence === "medium"
                                ? "border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-950 dark:text-yellow-400"
                                : "border-muted-foreground text-muted-foreground"
                            }
                            title={suggestion.reason}
                          >
                            {getChannelInfo(suggestion.channel).icon}{" "}
                            {getChannelInfo(suggestion.channel).label}
                          </Badge>
                          <div className="flex gap-0.5">
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleAccept(suggestion)} title="Aceitar sugestão">
                              <Check className="h-3.5 w-3.5 text-green-600" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleDismiss(row.id)} title="Ignorar">
                              <X className="h-3.5 w-3.5 text-muted-foreground" />
                            </Button>
                          </div>
                        </div>
                      ) : isAccepted ? (
                        <Badge variant="secondary" className="gap-1">
                          <Check className="h-3 w-3" /> Aceita
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <Button variant="ghost" size="sm" onClick={() => onCreateRule(row.utm_source || "", row.utm_medium || "")}>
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

      {statusFilter === "unmapped" && unmappedCount > 0 && suggestions.length === 0 && (
        <p className="text-xs text-muted-foreground mt-3 flex-shrink-0">
          💡 Clique em "Sugerir com IA" para classificar automaticamente ou "+ Regra" para mapear manualmente.
        </p>
      )}
      {statusFilter === "mapped" && mappedCount > 0 && (
        <p className="text-xs text-muted-foreground mt-3 flex-shrink-0">
          ✅ Essas UTMs já estão mapeadas para canais. A classificação é aplicada automaticamente nas próximas sincronizações.
        </p>
      )}
    </div>
  );
}
