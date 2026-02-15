import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";

export interface InstallmentApprovalItem {
  installments: string;
  paidOrders: number;
  createdOrders: number;
  approvalRate: number;
  paidValue: number;
  createdValue: number;
  approvalRateValue: number;
}

interface Props {
  data: InstallmentApprovalItem[];
  isLoading: boolean;
}

type SortDir = "asc" | "desc" | null;
type SortKey = keyof InstallmentApprovalItem;

const fmt = (v: number) => isNaN(v) || !isFinite(v) ? "0,00%" : `${v.toFixed(2)}%`;
const fmtN = (v: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(v);
const fmtC = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(v);

function SortIcon({ dir }: { dir: SortDir }) {
  if (dir === "asc") return <ArrowUp className="h-3 w-3 ml-1" />;
  if (dir === "desc") return <ArrowDown className="h-3 w-3 ml-1" />;
  return <ArrowUpDown className="h-3 w-3 ml-1 opacity-50" />;
}

export function SalesInstallmentApprovalTable({ data, isLoading }: Props) {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>(null);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      if (sortDir === "asc") setSortDir("desc");
      else if (sortDir === "desc") { setSortKey(null); setSortDir(null); }
      else setSortDir("asc");
    } else { setSortKey(key); setSortDir("asc"); }
  };

  const sorted = useMemo(() => {
    const s = [...data];
    if (sortKey && sortDir) {
      s.sort((a, b) => {
        const av = a[sortKey], bv = b[sortKey];
        if (typeof av === "string") return sortDir === "asc" ? (av as string).localeCompare(bv as string) : (bv as string).localeCompare(av as string);
        return sortDir === "asc" ? (av as number) - (bv as number) : (bv as number) - (av as number);
      });
    }
    return s;
  }, [data, sortKey, sortDir]);

  const totals = useMemo(() => {
    const tp = data.reduce((s, d) => s + d.paidOrders, 0);
    const tc = data.reduce((s, d) => s + d.createdOrders, 0);
    const tpv = data.reduce((s, d) => s + d.paidValue, 0);
    const tcv = data.reduce((s, d) => s + d.createdValue, 0);
    return {
      paidOrders: tp, createdOrders: tc,
      approvalRate: tc > 0 ? (tp / tc) * 100 : 0,
      paidValue: tpv, createdValue: tcv,
      approvalRateValue: tcv > 0 ? (tpv / tcv) * 100 : 0,
    };
  }, [data]);

  if (isLoading) return (
    <Card className="bg-card/50"><CardHeader className="pb-2"><Skeleton className="h-5 w-48" /></CardHeader>
      <CardContent><Skeleton className="h-[200px] w-full" /></CardContent></Card>
  );

  const cols: { key: SortKey; label: string; align?: string }[] = [
    { key: "installments", label: "Parcelas" },
    { key: "approvalRateValue", label: "Aprovação (R$)", align: "right" },
    { key: "approvalRate", label: "Aprovação (Pedidos)", align: "right" },
    { key: "paidOrders", label: "Pagos", align: "right" },
    { key: "createdOrders", label: "Criados", align: "right" },
    { key: "paidValue", label: "Valor Pago", align: "right" },
  ];

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Aprovação por Parcelas (Cartão)</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50 hover:bg-transparent">
                {cols.map(c => (
                  <TableHead key={c.key}
                    className={`text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground ${c.align === "right" ? "text-right" : ""}`}
                    onClick={() => handleSort(c.key)}>
                    <div className={`flex items-center ${c.align === "right" ? "justify-end" : ""}`}>
                      {c.label}<SortIcon dir={sortKey === c.key ? sortDir : null} />
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Sem dados de cartão</TableCell></TableRow>
              ) : (<>
                {sorted.map((item, i) => (
                  <TableRow key={i} className="border-border/50">
                    <TableCell className="text-sm font-medium">{item.installments}</TableCell>
                    <TableCell className="text-sm text-right tabular-nums">{fmt(item.approvalRateValue)}</TableCell>
                    <TableCell className="text-sm text-right tabular-nums">{fmt(item.approvalRate)}</TableCell>
                    <TableCell className="text-sm text-right tabular-nums">{fmtN(item.paidOrders)}</TableCell>
                    <TableCell className="text-sm text-right tabular-nums">{fmtN(item.createdOrders)}</TableCell>
                    <TableCell className="text-sm text-right tabular-nums">{fmtC(item.paidValue)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-border/50 bg-muted/30 font-medium">
                  <TableCell className="text-sm font-semibold">Totais</TableCell>
                  <TableCell className="text-sm text-right tabular-nums font-semibold">{fmt(totals.approvalRateValue)}</TableCell>
                  <TableCell className="text-sm text-right tabular-nums font-semibold">{fmt(totals.approvalRate)}</TableCell>
                  <TableCell className="text-sm text-right tabular-nums font-semibold">{fmtN(totals.paidOrders)}</TableCell>
                  <TableCell className="text-sm text-right tabular-nums font-semibold">{fmtN(totals.createdOrders)}</TableCell>
                  <TableCell className="text-sm text-right tabular-nums font-semibold">{fmtC(totals.paidValue)}</TableCell>
                </TableRow>
              </>)}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
