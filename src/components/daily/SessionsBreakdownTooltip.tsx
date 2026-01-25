import React from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface SessionsBreakdownTooltipProps {
  sessionsTotal: number;
  sessionsFacebook: number;
  sessionsGoogle: number;
  sessionsTiktok: number;
  sessionsOrganic: number;
  children: React.ReactNode;
}

const SOURCE_COLORS = {
  facebook: "hsl(var(--chart-1))", // violet
  google: "hsl(var(--chart-2))",   // amber
  tiktok: "hsl(var(--chart-3))",   // pink
  organic: "hsl(var(--chart-4))",  // green
};

const formatNumber = (value: number): string => {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 0,
  }).format(value);
};

const formatPercent = (value: number, total: number): string => {
  if (total === 0) return "0%";
  return ((value / total) * 100).toFixed(1) + "%";
};

export function SessionsBreakdownTooltip({
  sessionsTotal,
  sessionsFacebook,
  sessionsGoogle,
  sessionsTiktok,
  sessionsOrganic,
  children,
}: SessionsBreakdownTooltipProps) {
  // Calculate "other" sessions (total - known sources)
  const knownSessions = sessionsFacebook + sessionsGoogle + sessionsTiktok + sessionsOrganic;
  const sessionsOther = Math.max(0, sessionsTotal - knownSessions);
  
  const hasData = sessionsFacebook > 0 || sessionsGoogle > 0 || sessionsTiktok > 0 || sessionsOrganic > 0;

  const pieData = [
    { name: "Facebook", value: sessionsFacebook, color: SOURCE_COLORS.facebook },
    { name: "Google", value: sessionsGoogle, color: SOURCE_COLORS.google },
    { name: "TikTok", value: sessionsTiktok, color: SOURCE_COLORS.tiktok },
    { name: "Orgânico", value: sessionsOrganic, color: SOURCE_COLORS.organic },
    { name: "Outros", value: sessionsOther, color: "hsl(var(--muted-foreground))" },
  ].filter((d) => d.value > 0);

  // Always show tooltip, even if no breakdown data (will show "all other")
  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>
        <span className="cursor-help">{children}</span>
      </TooltipTrigger>
      <TooltipContent className="w-56 p-3" side="top" align="center">
        <div className="space-y-3">
          <p className="text-xs font-medium text-foreground/80 text-center">
            Breakdown por Fonte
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
            {sessionsFacebook > 0 && (
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: SOURCE_COLORS.facebook }}
                  />
                  <span className="text-foreground/70">Facebook</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">
                    {formatNumber(sessionsFacebook)}
                  </span>
                  <span className="text-foreground/50 text-[10px] tabular-nums">
                    {formatPercent(sessionsFacebook, sessionsTotal)}
                  </span>
                </div>
              </div>
            )}

            {sessionsGoogle > 0 && (
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: SOURCE_COLORS.google }}
                  />
                  <span className="text-foreground/70">Google</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">
                    {formatNumber(sessionsGoogle)}
                  </span>
                  <span className="text-foreground/50 text-[10px] tabular-nums">
                    {formatPercent(sessionsGoogle, sessionsTotal)}
                  </span>
                </div>
              </div>
            )}

            {sessionsTiktok > 0 && (
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: SOURCE_COLORS.tiktok }}
                  />
                  <span className="text-foreground/70">TikTok</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">
                    {formatNumber(sessionsTiktok)}
                  </span>
                  <span className="text-foreground/50 text-[10px] tabular-nums">
                    {formatPercent(sessionsTiktok, sessionsTotal)}
                  </span>
                </div>
              </div>
            )}

            {sessionsOrganic > 0 && (
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: SOURCE_COLORS.organic }}
                  />
                  <span className="text-foreground/70">Orgânico</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">
                    {formatNumber(sessionsOrganic)}
                  </span>
                  <span className="text-foreground/50 text-[10px] tabular-nums">
                    {formatPercent(sessionsOrganic, sessionsTotal)}
                  </span>
                </div>
              </div>
            )}

            {sessionsOther > 0 && (
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full bg-muted-foreground"
                  />
                  <span className="text-foreground/70">Outros</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">
                    {formatNumber(sessionsOther)}
                  </span>
                  <span className="text-foreground/50 text-[10px] tabular-nums">
                    {formatPercent(sessionsOther, sessionsTotal)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Total */}
          <div className="pt-2 border-t border-border/50 flex items-center justify-between text-xs">
            <span className="font-medium">Total</span>
            <span className="font-bold tabular-nums">{formatNumber(sessionsTotal)}</span>
          </div>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
