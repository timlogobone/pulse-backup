import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, ArrowUpDown, ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { MetaAdCreative } from "@/hooks/useMetaAdsAnalysis";

interface Props {
  creatives: MetaAdCreative[];
}

type SortKey = "spend" | "roas" | "cpa";

const fmt = (v: number, type: "currency" | "pct" | "dec" | "num") => {
  if (type === "currency") return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (type === "pct") return `${v.toFixed(2)}%`;
  if (type === "dec") return v.toFixed(2);
  return v.toLocaleString("pt-BR");
};

type StatusLabel = "Escalar" | "Manter" | "Ajustar" | "Pausar";

function getAiStatus(c: MetaAdCreative): { label: StatusLabel; variant: "default" | "secondary" | "destructive" | "outline"; reason: string; action: string } {
  if (c.roas >= 3 && c.ctrLink >= 1) return { label: "Escalar", variant: "default", reason: "ROAS alto com CTR saudável", action: "Aumentar budget 20-30% e testar novas audiências" };
  if (c.roas >= 1.5) return { label: "Manter", variant: "secondary", reason: "ROAS positivo, mas sem destaque em CTR", action: "Manter budget e monitorar frequência" };
  if (c.frequency > 3) return { label: "Ajustar", variant: "outline", reason: "Frequência elevada — saturação criativa", action: "Renovar criativo ou pausar por 48h" };
  if (c.roas >= 0.5 && c.spend > 0) return { label: "Ajustar", variant: "outline", reason: "ROAS abaixo da meta, mas com volume", action: "Testar novo hook ou CTA na LP" };
  if (c.cpm > 0 && c.ctrLink < 0.5) return { label: "Pausar", variant: "destructive", reason: "CTR muito baixo — criativo não atrai", action: "Pausar e criar variação com novo thumb" };
  return { label: "Pausar", variant: "destructive", reason: "Performance geral negativa", action: "Pausar imediatamente e realocar budget" };
}

const PAGE_SIZE = 15;

export function TopCreativesTable({ creatives }: Props) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("spend");
  const [sortAsc, setSortAsc] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [campaignFilter, setCampaignFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  // Precompute statuses
  const creativesWithStatus = useMemo(() =>
    creatives.map(c => ({ ...c, _status: getAiStatus(c) })),
    [creatives]
  );

  // Status counts (before text/campaign filters)
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { Escalar: 0, Manter: 0, Ajustar: 0, Pausar: 0 };
    creativesWithStatus.forEach(c => { counts[c._status.label] = (counts[c._status.label] || 0) + 1; });
    return counts;
  }, [creativesWithStatus]);

  // Unique campaigns
  const campaigns = useMemo(() =>
    [...new Set(creatives.map(c => c.campaignName))].sort(),
    [creatives]
  );

  const filtered = useMemo(() => {
    let items = creativesWithStatus;
    if (statusFilter !== "all") items = items.filter(c => c._status.label === statusFilter);
    if (campaignFilter !== "all") items = items.filter(c => c.campaignName === campaignFilter);
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(c => c.adName.toLowerCase().includes(q) || c.campaignName.toLowerCase().includes(q) || c.adsetName.toLowerCase().includes(q));
    }
    return [...items].sort((a, b) => {
      const av = a[sortKey] as number;
      const bv = b[sortKey] as number;
      return sortAsc ? av - bv : bv - av;
    });
  }, [creativesWithStatus, search, sortKey, sortAsc, statusFilter, campaignFilter]);

  // Reset page when filters change
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const paged = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(false); }
  };

  const SortHeader = ({ label, field }: { label: string; field: SortKey }) => (
    <TableHead className="text-center whitespace-nowrap">
      <Button variant="ghost" size="sm" className="h-auto p-0 text-xs font-medium" onClick={() => toggleSort(field)}>
        {label} <ArrowUpDown className="ml-1 h-3 w-3" />
      </Button>
    </TableHead>
  );

  const statusChips: { key: string; label: string; variant: "default" | "secondary" | "destructive" | "outline" }[] = [
    { key: "all", label: "Todos", variant: "secondary" },
    { key: "Escalar", label: "Escalar", variant: "default" },
    { key: "Manter", label: "Manter", variant: "secondary" },
    { key: "Ajustar", label: "Ajustar", variant: "outline" },
    { key: "Pausar", label: "Pausar", variant: "destructive" },
  ];

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-3 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base">Top Criativos</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar criativo, campanha..." value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} className="pl-9 h-9 text-sm bg-muted/30" />
          </div>
        </div>

        {/* Filters row */}
        <div className="flex flex-wrap items-center gap-2">
          {statusChips.map(chip => {
            const count = chip.key === "all" ? creatives.length : statusCounts[chip.key] || 0;
            const isActive = statusFilter === chip.key;
            return (
              <button
                key={chip.key}
                onClick={() => { setStatusFilter(chip.key); setPage(0); }}
                className="focus:outline-none"
              >
                <Badge
                  variant={isActive ? chip.variant : "outline"}
                  className={`cursor-pointer text-xs transition-all ${isActive ? "ring-1 ring-ring" : "opacity-60 hover:opacity-100"}`}
                >
                  {chip.label} ({count})
                </Badge>
              </button>
            );
          })}

          <div className="ml-auto w-48">
            <Select value={campaignFilter} onValueChange={v => { setCampaignFilter(v); setPage(0); }}>
              <SelectTrigger className="h-8 text-xs bg-muted/30">
                <SelectValue placeholder="Todas as campanhas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as campanhas</SelectItem>
                {campaigns.map(c => (
                  <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead className="min-w-[180px]">Criativo</TableHead>
              <SortHeader label="Spend" field="spend" />
              <SortHeader label="ROAS" field="roas" />
              <SortHeader label="CPA" field="cpa" />
              <TableHead className="text-center">Status IA</TableHead>
              <TableHead className="min-w-[160px]">Ação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((c) => {
              const isExpanded = expandedId === c.adId;
              return (
                <React.Fragment key={c.adId}>
                  <TableRow
                    className="cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? null : c.adId)}
                  >
                    <TableCell className="p-2 text-muted-foreground">
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </TableCell>
                    <TableCell className="font-medium text-xs truncate max-w-[200px]">{c.adName}</TableCell>
                    <TableCell className="text-center tabular-nums text-xs">{fmt(c.spend, "currency")}</TableCell>
                    <TableCell className="text-center tabular-nums text-xs">{fmt(c.roas, "dec")}</TableCell>
                    <TableCell className="text-center tabular-nums text-xs">{fmt(c.cpa, "currency")}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={c._status.variant} className="text-[10px]">{c._status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[160px]">{c._status.action}</TableCell>
                  </TableRow>

                  {isExpanded && (
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableCell colSpan={7} className="p-4">
                        <div className="space-y-3">
                          {/* Campaign info */}
                          <div className="flex gap-6 text-xs">
                            <span><span className="text-muted-foreground">Campanha:</span> {c.campaignName}</span>
                            <span><span className="text-muted-foreground">Conjunto:</span> {c.adsetName}</span>
                          </div>

                          {/* Metrics grid */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {[
                              { label: "Revenue", value: fmt(c.revenue, "currency") },
                              { label: "CTR Link", value: fmt(c.ctrLink, "pct") },
                              { label: "CPM", value: fmt(c.cpm, "currency") },
                              { label: "ThumbStop", value: fmt(c.thumbStopRatio, "pct") },
                              { label: "Hook Rate", value: fmt(c.hookConnectRate, "pct") },
                              { label: "Frequência", value: fmt(c.frequency, "dec") },
                              { label: "Impressões", value: fmt(c.impressions, "num") },
                              { label: "Link Clicks", value: fmt(c.linkClicks, "num") },
                            ].map(m => (
                              <div key={m.label} className="rounded-md bg-background/60 border border-border/40 px-3 py-2">
                                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{m.label}</p>
                                <p className="text-sm font-semibold tabular-nums">{m.value}</p>
                              </div>
                            ))}
                          </div>

                          {/* Reason */}
                          <div className="text-xs bg-background/60 border border-border/40 rounded-md px-3 py-2">
                            <span className="text-muted-foreground font-medium">Motivo: </span>
                            {c._status.reason}
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              );
            })}
          </TableBody>
        </Table>

        {filtered.length === 0 && <p className="text-center text-sm text-muted-foreground py-8">Nenhum criativo encontrado</p>}

        {/* Pagination */}
        {filtered.length > 0 && (
          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-muted-foreground">
              {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} de {filtered.length} criativos
            </p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" className="h-7 w-7 p-0" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground px-2">{safePage + 1} / {totalPages}</span>
              <Button variant="outline" size="sm" className="h-7 w-7 p-0" disabled={safePage >= totalPages - 1} onClick={() => setPage(safePage + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
