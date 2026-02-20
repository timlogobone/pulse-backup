import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MetaAdCreative } from "@/hooks/useMetaAdsAnalysis";

interface Props {
  creatives: MetaAdCreative[];
}

type SortKey = keyof MetaAdCreative;

const fmt = (v: number, type: "currency" | "pct" | "dec" | "num") => {
  if (type === "currency") return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (type === "pct") return `${v.toFixed(2)}%`;
  if (type === "dec") return v.toFixed(2);
  return v.toLocaleString("pt-BR");
};

function getAiStatus(c: MetaAdCreative): { label: string; variant: "default" | "secondary" | "destructive" | "outline"; reason: string; action: string } {
  if (c.roas >= 3 && c.ctrLink >= 1) return { label: "Escalar", variant: "default", reason: "ROAS alto com CTR saudável", action: "Aumentar budget 20-30% e testar novas audiências" };
  if (c.roas >= 1.5) return { label: "Manter", variant: "secondary", reason: "ROAS positivo, mas sem destaque em CTR", action: "Manter budget e monitorar frequência" };
  if (c.frequency > 3) return { label: "Ajustar", variant: "outline", reason: "Frequência elevada — saturação criativa", action: "Renovar criativo ou pausar por 48h" };
  if (c.roas >= 0.5 && c.spend > 0) return { label: "Ajustar", variant: "outline", reason: "ROAS abaixo da meta, mas com volume", action: "Testar novo hook ou CTA na LP" };
  if (c.cpm > 0 && c.ctrLink < 0.5) return { label: "Pausar", variant: "destructive", reason: "CTR muito baixo — criativo não atrai", action: "Pausar e criar variação com novo thumb" };
  return { label: "Pausar", variant: "destructive", reason: "Performance geral negativa", action: "Pausar imediatamente e realocar budget" };
}

export function TopCreativesTable({ creatives }: Props) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("spend");
  const [sortAsc, setSortAsc] = useState(false);

  const filtered = useMemo(() => {
    let items = creatives;
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(c => c.adName.toLowerCase().includes(q) || c.campaignName.toLowerCase().includes(q) || c.adsetName.toLowerCase().includes(q));
    }
    return [...items].sort((a, b) => {
      const av = a[sortKey] as number;
      const bv = b[sortKey] as number;
      return sortAsc ? av - bv : bv - av;
    });
  }, [creatives, search, sortKey, sortAsc]);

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

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base">Top Criativos</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar criativo, campanha..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9 text-sm bg-muted/30" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[200px]">Criativo</TableHead>
              <TableHead className="min-w-[120px]">Campanha</TableHead>
              <SortHeader label="Spend" field="spend" />
              <SortHeader label="Revenue" field="revenue" />
              <SortHeader label="ROAS" field="roas" />
              <SortHeader label="CTR Link" field="ctrLink" />
              <SortHeader label="CPM" field="cpm" />
              <SortHeader label="ThumbStop" field="thumbStopRatio" />
              <SortHeader label="Hook" field="hookConnectRate" />
              <SortHeader label="CPA" field="cpa" />
              <SortHeader label="Freq" field="frequency" />
              <TableHead className="text-center">Status IA</TableHead>
              <TableHead className="min-w-[160px]">Motivo</TableHead>
              <TableHead className="min-w-[180px]">Ação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.slice(0, 50).map((c) => {
              const status = getAiStatus(c);
              return (
                <TableRow key={c.adId}>
                  <TableCell className="font-medium text-xs truncate max-w-[200px]">{c.adName}</TableCell>
                  <TableCell className="text-xs truncate max-w-[120px] text-muted-foreground">{c.campaignName}</TableCell>
                  <TableCell className="text-center tabular-nums text-xs">{fmt(c.spend, "currency")}</TableCell>
                  <TableCell className="text-center tabular-nums text-xs">{fmt(c.revenue, "currency")}</TableCell>
                  <TableCell className="text-center tabular-nums text-xs">{fmt(c.roas, "dec")}</TableCell>
                  <TableCell className="text-center tabular-nums text-xs">{fmt(c.ctrLink, "pct")}</TableCell>
                  <TableCell className="text-center tabular-nums text-xs">{fmt(c.cpm, "currency")}</TableCell>
                  <TableCell className="text-center tabular-nums text-xs">{fmt(c.thumbStopRatio, "pct")}</TableCell>
                  <TableCell className="text-center tabular-nums text-xs">{fmt(c.hookConnectRate, "pct")}</TableCell>
                  <TableCell className="text-center tabular-nums text-xs">{fmt(c.cpa, "currency")}</TableCell>
                  <TableCell className="text-center tabular-nums text-xs">{fmt(c.frequency, "dec")}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={status.variant} className="text-[10px]">{status.label}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[160px]">{status.reason}</TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[180px]">{status.action}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {filtered.length === 0 && <p className="text-center text-sm text-muted-foreground py-8">Nenhum criativo encontrado</p>}
      </CardContent>
    </Card>
  );
}
