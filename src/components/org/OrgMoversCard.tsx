import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown } from "lucide-react";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import { formatCurrency } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { AccountRanking } from "@/hooks/useOrgAccountsRanking";

interface OrgMoversCardProps {
  accounts: AccountRanking[];
  isAgency: boolean;
}

function getDriver(acc: AccountRanking) {
  if (acc.prevOrders === 0) return null;
  const ordersChg = ((acc.orders - acc.prevOrders) / acc.prevOrders) * 100;
  const ticketChg = acc.prevTicket > 0 ? ((acc.ticket - acc.prevTicket) / acc.prevTicket) * 100 : 0;
  return Math.abs(ordersChg) > Math.abs(ticketChg)
    ? { label: "📦 Pedidos", value: ordersChg }
    : { label: "🎫 Ticket", value: ticketChg };
}

export function OrgMoversCard({ accounts, isAgency }: OrgMoversCardProps) {
  const navigate = useNavigate();

  const withChange = accounts.filter((a) => a.prevRevenue > 0 || a.revenue > 0);
  if (withChange.length < 2) return null;

  const sorted = [...withChange].sort((a, b) => (b.revenue - b.prevRevenue) - (a.revenue - a.prevRevenue));

  const growers = sorted.filter((a) => a.revenue > a.prevRevenue).slice(0, 3);
  const decliners = [...withChange]
    .filter((a) => a.revenue < a.prevRevenue)
    .sort((a, b) => (a.revenue - a.prevRevenue) - (b.revenue - b.prevRevenue))
    .slice(0, 3);

  if (growers.length === 0 && decliners.length === 0) return null;

  function MoverItem({ acc, isGrowth }: { acc: AccountRanking; isGrowth: boolean }) {
    const change = acc.revenue - acc.prevRevenue;
    const pct = acc.prevRevenue > 0 ? (change / acc.prevRevenue) * 100 : 0;
    const driver = getDriver(acc);

    return (
      <div
        className="flex items-center gap-2 p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors"
        onClick={() => navigate(`/account/${acc.id}/overview`)}
      >
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{acc.name}</p>
          <p className={cn("text-[10px] tabular-nums", isGrowth ? "text-emerald-600" : "text-red-500")}>
            {isGrowth ? "+" : ""}{formatCurrency(change)} ({pct > 0 ? `+${pct.toFixed(0)}%` : pct < 0 ? `${pct.toFixed(0)}%` : "novo"})
          </p>
        </div>
        {driver && (
          <Badge variant="outline" className="text-[10px] shrink-0">
            {driver.label} {driver.value >= 0 ? "+" : ""}{driver.value.toFixed(0)}%
          </Badge>
        )}
      </div>
    );
  }

  return (
    <Card>
      <CardHeaderWithTooltip
        title="Movers & Shakers"
        tooltip="Contas com maiores variações absolutas de receita (R$). O driver indica se a mudança foi mais por volume de pedidos ou ticket médio."
        icon={<TrendingUp className="h-5 w-5 text-primary" />}
        className="pb-2"
      />
      <CardContent>
        <div className="grid gap-4 md:grid-cols-2">
          {growers.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-emerald-600 flex items-center gap-1 mb-1">
                <TrendingUp className="h-3 w-3" /> Maior crescimento
              </p>
              {growers.map((acc) => (
                <MoverItem key={acc.id} acc={acc} isGrowth />
              ))}
            </div>
          )}
          {decliners.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-red-500 flex items-center gap-1 mb-1">
                <TrendingDown className="h-3 w-3" /> Maior queda
              </p>
              {decliners.map((acc) => (
                <MoverItem key={acc.id} acc={acc} isGrowth={false} />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
