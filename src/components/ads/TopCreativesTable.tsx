import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, ArrowUpDown, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import type { MetaAdCreative } from "@/hooks/useMetaAdsAnalysis";

interface Props {
  creatives: MetaAdCreative[];
}

// All selectable metric columns
interface MetricColumn {
  key: string;
  label: string;
  format: "currency" | "pct" | "dec" | "num";
  getValue: (c: MetaAdCreative) => number;
}

const METRIC_COLUMNS: MetricColumn[] = [
  { key: "spend", label: "Spend", format: "currency", getValue: c => c.spend },
  { key: "roas", label: "ROAS", format: "dec", getValue: c => c.roas },
  { key: "cpa", label: "CPA", format: "currency", getValue: c => c.cpa },
  { key: "revenue", label: "Revenue", format: "currency", getValue: c => c.revenue },
  { key: "ctrLink", label: "CTR Link", format: "pct", getValue: c => c.ctrLink },
  { key: "cpm", label: "CPM", format: "currency", getValue: c => c.cpm },
  { key: "thumbStopRatio", label: "ThumbStop", format: "pct", getValue: c => c.thumbStopRatio },
  { key: "hookConnectRate", label: "Hook Rate", format: "pct", getValue: c => c.hookConnectRate },
  { key: "frequency", label: "Frequência", format: "dec", getValue: c => c.frequency },
  { key: "impressions", label: "Impressões", format: "num", getValue: c => c.impressions },
  { key: "linkClicks", label: "Link Clicks", format: "num", getValue: c => c.linkClicks },
  { key: "purchases", label: "Compras", format: "num", getValue: c => c.purchases },
];

const MAX_VISIBLE_METRICS = 3;
const DEFAULT_METRICS = ["spend", "roas", "cpa"];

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
  const [sortKey, setSortKey] = useState<string>("spend");
  const [sortAsc, setSortAsc] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [campaignFilter, setCampaignFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [visibleMetrics, setVisibleMetrics] = useState<string[]>(DEFAULT_METRICS);
  const [onlyActive, setOnlyActive] = useState(false);

  const activeMetrics = useMemo(() =>
    METRIC_COLUMNS.filter(m => visibleMetrics.includes(m.key)),
    [visibleMetrics]
  );

  // All non-selected metrics for the expanded detail
  const detailMetrics = useMemo(() =>
    METRIC_COLUMNS.filter(m => !visibleMetrics.includes(m.key)),
    [visibleMetrics]
  );

  const toggleMetric = (key: string) => {
    setVisibleMetrics(prev => {
      if (prev.includes(key)) {
        if (prev.length <= 1) return prev; // keep at least 1
        return prev.filter(k => k !== key);
      }
      if (prev.length >= MAX_VISIBLE_METRICS) return prev; // max 3
      return [...prev, key];
    });
  };

  // Precompute statuses
  const creativesWithStatus = useMemo(() =>
    creatives.map(c => ({ ...c, _status: getAiStatus(c) })),
    [creatives]
  );

  // Status counts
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
    if (onlyActive) items = items.filter(c => c._status.label !== "Pausar");
    if (statusFilter !== "all") items = items.filter(c => c._status.label === statusFilter);
    if (campaignFilter !== "all") items = items.filter(c => c.campaignName === campaignFilter);
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(c => c.adName.toLowerCase().includes(q) || c.campaignName.toLowerCase().includes(q) || c.adsetName.toLowerCase().includes(q));
    }
    const metricCol = METRIC_COLUMNS.find(m => m.key === sortKey);
    if (metricCol) {
      return [...items].sort((a, b) => {
        const av = metricCol.getValue(a);
        const bv = metricCol.getValue(b);
        return sortAsc ? av - bv : bv - av;
      });
    }
    return items;
  }, [creativesWithStatus, search, sortKey, sortAsc, statusFilter, campaignFilter, onlyActive]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const paged = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(false); }
  };

  const SortHeader = ({ label, field }: { label: string; field: string }) => (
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

  // Total column count: expand icon + name + N metrics + status + action
  const totalCols = 2 + activeMetrics.length + 2;

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-3 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base">Top Criativos</CardTitle>
          <div className="flex items-center gap-2">
            {/* Column selector */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
                  <Settings2 className="h-3.5 w-3.5" />
                  Colunas ({visibleMetrics.length}/{MAX_VISIBLE_METRICS})
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-3 bg-popover border-border z-50" align="end">
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  Escolha até {MAX_VISIBLE_METRICS} métricas
                </p>
                <div className="space-y-1.5">
                  {METRIC_COLUMNS.map(m => {
                    const checked = visibleMetrics.includes(m.key);
                    const disabled = !checked && visibleMetrics.length >= MAX_VISIBLE_METRICS;
                    return (
                      <label
                        key={m.key}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs cursor-pointer transition-colors ${
                          disabled ? "opacity-40 cursor-not-allowed" : "hover:bg-muted/50"
                        }`}
                      >
                        <Checkbox
                          checked={checked}
                          disabled={disabled}
                          onCheckedChange={() => toggleMetric(m.key)}
                        />
                        {m.label}
                      </label>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>

            <div className="relative w-56">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar criativo, campanha..." value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} className="pl-9 h-9 text-sm bg-muted/30" />
            </div>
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

          <div className="flex items-center gap-1.5 ml-2 pl-2 border-l border-border/50">
            <Switch
              id="only-active"
              checked={onlyActive}
              onCheckedChange={(v) => { setOnlyActive(v); setPage(0); }}
              className="scale-75"
            />
            <label htmlFor="only-active" className="text-xs text-muted-foreground cursor-pointer select-none">
              Só ativos
            </label>
          </div>

          <div className="ml-auto w-48">
            <Select value={campaignFilter} onValueChange={v => { setCampaignFilter(v); setPage(0); }}>
              <SelectTrigger className="h-8 text-xs bg-muted/30">
                <SelectValue placeholder="Todas as campanhas" />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border z-50">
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
              {activeMetrics.map(m => (
                <SortHeader key={m.key} label={m.label} field={m.key} />
              ))}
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
                    {activeMetrics.map(m => (
                      <TableCell key={m.key} className="text-center tabular-nums text-xs">
                        {fmt(m.getValue(c), m.format)}
                      </TableCell>
                    ))}
                    <TableCell className="text-center">
                      <Badge variant={c._status.variant} className="text-[10px]">{c._status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[160px]">{c._status.action}</TableCell>
                  </TableRow>

                  {isExpanded && (
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableCell colSpan={totalCols} className="p-4">
                        <div className="space-y-3">
                          <div className="flex gap-6 text-xs">
                            <span><span className="text-muted-foreground">Campanha:</span> {c.campaignName}</span>
                            <span><span className="text-muted-foreground">Conjunto:</span> {c.adsetName}</span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {detailMetrics.map(m => (
                              <div key={m.key} className="rounded-md bg-background/60 border border-border/40 px-3 py-2">
                                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{m.label}</p>
                                <p className="text-sm font-semibold tabular-nums">{fmt(m.getValue(c), m.format)}</p>
                              </div>
                            ))}
                          </div>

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
