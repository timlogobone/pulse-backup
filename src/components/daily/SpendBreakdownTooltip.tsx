import React from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";

interface SpendBreakdownTooltipProps {
  spendTotal: number;
  spendFacebook: number;
  spendGoogle: number;
  spendTiktok: number;
  children: React.ReactNode;
}

const PLATFORM_COLORS = {
  facebook: "hsl(var(--chart-1))", // violet
  google: "hsl(var(--chart-2))",   // amber
  tiktok: "hsl(var(--chart-3))",   // pink
};

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

const formatPercent = (value: number, total: number): string => {
  if (total === 0) return "0%";
  return ((value / total) * 100).toFixed(1) + "%";
};

export function SpendBreakdownTooltip({
  spendTotal,
  spendFacebook,
  spendGoogle,
  spendTiktok,
  children,
}: SpendBreakdownTooltipProps) {
  const hasData = spendFacebook > 0 || spendGoogle > 0 || spendTiktok > 0;

  const pieData = [
    { name: "Facebook", value: spendFacebook, color: PLATFORM_COLORS.facebook },
    { name: "Google", value: spendGoogle, color: PLATFORM_COLORS.google },
    { name: "TikTok", value: spendTiktok, color: PLATFORM_COLORS.tiktok },
  ].filter((d) => d.value > 0);

  if (!hasData) {
    return <>{children}</>;
  }

  return (
    <HoverCard openDelay={200} closeDelay={100}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent className="w-56 p-3" side="top" align="center">
        <div className="space-y-3">
          <p className="text-xs font-medium text-foreground/80 text-center">
            Breakdown por Plataforma
          </p>

          {/* Mini Pie Chart */}
          <div className="h-20 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={18}
                  outerRadius={35}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="transparent"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Legend with values */}
          <div className="space-y-1.5">
            {spendFacebook > 0 && (
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: PLATFORM_COLORS.facebook }}
                  />
                  <span className="text-foreground/70">Facebook</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">
                    {formatCurrency(spendFacebook)}
                  </span>
                  <span className="text-foreground/50 text-[10px] tabular-nums">
                    {formatPercent(spendFacebook, spendTotal)}
                  </span>
                </div>
              </div>
            )}

            {spendGoogle > 0 && (
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: PLATFORM_COLORS.google }}
                  />
                  <span className="text-foreground/70">Google</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">
                    {formatCurrency(spendGoogle)}
                  </span>
                  <span className="text-foreground/50 text-[10px] tabular-nums">
                    {formatPercent(spendGoogle, spendTotal)}
                  </span>
                </div>
              </div>
            )}

            {spendTiktok > 0 && (
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: PLATFORM_COLORS.tiktok }}
                  />
                  <span className="text-foreground/70">TikTok</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">
                    {formatCurrency(spendTiktok)}
                  </span>
                  <span className="text-foreground/50 text-[10px] tabular-nums">
                    {formatPercent(spendTiktok, spendTotal)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Total */}
          <div className="pt-2 border-t border-border/50 flex items-center justify-between text-xs">
            <span className="font-medium">Total</span>
            <span className="font-bold tabular-nums">{formatCurrency(spendTotal)}</span>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
