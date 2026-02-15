import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ShieldAlert, TrendingDown, AlertTriangle, WifiOff, PackageX, ChevronDown, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AccountRanking } from "@/hooks/useOrgAccountsRanking";

interface OrgHealthCardProps {
  accounts: AccountRanking[];
  isAgency: boolean;
}

interface RiskCategory {
  id: string;
  label: string;
  icon: React.ReactNode;
  accounts: AccountRanking[];
  color: string;
  explanation: string;
}

export function OrgHealthCard({ accounts, isAgency }: OrgHealthCardProps) {
  const navigate = useNavigate();

  const revenueDropAccounts = accounts.filter(
    (a) => a.revenueChange !== null && a.revenueChange < -20
  );
  const lowRoasAccounts = accounts.filter(
    (a) => a.spend > 0 && a.roas < 1.0
  );
  const staleSyncAccounts = accounts.filter((a) => {
    if (!a.lastSyncAt) return false;
    const hours = (Date.now() - new Date(a.lastSyncAt).getTime()) / 3600000;
    return hours > 24;
  });
  const noOrdersAccounts = accounts.filter(
    (a) => a.orders === 0 && a.revenue === 0
  );

  const categories: RiskCategory[] = [
    {
      id: "revenue-drop",
      label: "Queda de receita > 20%",
      icon: <TrendingDown className="h-4 w-4" />,
      accounts: revenueDropAccounts,
      color: "text-red-500",
      explanation: "Contas cuja receita caiu mais de 20% comparado ao período anterior. Investigar mudanças de campanhas ou problemas operacionais.",
    },
    {
      id: "low-roas",
      label: "ROAS abaixo de 1.0",
      icon: <AlertTriangle className="h-4 w-4" />,
      accounts: lowRoasAccounts,
      color: "text-orange-500",
      explanation: "Contas que investem mais em mídia do que geram em receita (prejuízo em mídia). Revisar segmentação e criativos.",
    },
    {
      id: "stale-sync",
      label: "Sem sync > 24h",
      icon: <WifiOff className="h-4 w-4" />,
      accounts: staleSyncAccounts,
      color: "text-yellow-500",
      explanation: "Contas cujas integrações não sincronizaram nas últimas 24 horas. Dados podem estar desatualizados.",
    },
    {
      id: "no-orders",
      label: "Sem pedidos no período",
      icon: <PackageX className="h-4 w-4" />,
      accounts: noOrdersAccounts,
      color: "text-muted-foreground",
      explanation: "Contas sem nenhum pedido pago nem receita no período selecionado.",
    },
  ];

  const totalAtRisk = new Set([
    ...revenueDropAccounts.map((a) => a.id),
    ...lowRoasAccounts.map((a) => a.id),
    ...staleSyncAccounts.map((a) => a.id),
    ...noOrdersAccounts.map((a) => a.id),
  ]).size;

  const label = isAgency ? "clientes" : "contas";

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 pb-3">
        <ShieldAlert className="h-5 w-5 text-destructive" />
        <div className="flex-1">
          <CardTitle className="text-base flex items-center gap-1.5">
            Saúde da Organização
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">
                  Semáforo de risco que identifica contas com problemas de performance, ROAS ou sincronização. Clique para expandir e ver as contas afetadas.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </CardTitle>
        </div>
        {totalAtRisk > 0 ? (
          <Badge variant="destructive" className="tabular-nums">
            {totalAtRisk} {label} em risco
          </Badge>
        ) : (
          <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
            Tudo saudável
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        <TooltipProvider>
          {categories.map((cat) => (
            <RiskRow
              key={cat.id}
              category={cat}
              onNavigate={(path) => navigate(path)}
            />
          ))}
        </TooltipProvider>
      </CardContent>
    </Card>
  );
}

function RiskRow({
  category,
  onNavigate,
}: {
  category: RiskCategory;
  onNavigate: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const count = category.accounts.length;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          className={cn(
            "flex w-full items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-muted/50 transition-colors",
            count > 0 ? "cursor-pointer" : "cursor-default opacity-60"
          )}
          disabled={count === 0}
        >
          <div className="flex items-center gap-2">
            <span className={category.color}>{category.icon}</span>
            <span>{category.label}</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-3 w-3 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent className="max-w-[250px] text-xs">
                {category.explanation}
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "tabular-nums font-semibold text-sm",
                count > 0 ? category.color : "text-muted-foreground"
              )}
            >
              {count}
            </span>
            {count > 0 && (
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-muted-foreground transition-transform",
                  open && "rotate-180"
                )}
              />
            )}
          </div>
        </button>
      </CollapsibleTrigger>
      {count > 0 && (
        <CollapsibleContent className="px-3 pb-1">
          <div className="flex flex-wrap gap-1.5 pt-1">
            {category.accounts.map((acc) => {
              const reason = category.id === "revenue-drop" && acc.revenueChange !== null
                ? `${acc.revenueChange.toFixed(0)}%`
                : category.id === "low-roas" ? `${acc.roas.toFixed(1)}x`
                : category.id === "stale-sync" && acc.lastSyncAt
                ? `${Math.round((Date.now() - new Date(acc.lastSyncAt).getTime()) / 3600000)}h`
                : "";
              const route = category.id === "stale-sync"
                ? `/account/${acc.id}/integrations`
                : `/account/${acc.id}/overview`;
              return (
                <Badge
                  key={acc.id}
                  variant="outline"
                  className="cursor-pointer hover:bg-muted/80 text-xs gap-1"
                  onClick={() => onNavigate(route)}
                >
                  {acc.name}
                  {reason && <span className="text-muted-foreground font-normal">{reason}</span>}
                </Badge>
              );
            })}
          </div>
        </CollapsibleContent>
      )}
    </Collapsible>
  );
}
