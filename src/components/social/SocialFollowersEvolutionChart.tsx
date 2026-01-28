import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Users, AlertCircle } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Bar,
  ComposedChart,
  ReferenceLine,
} from "recharts";
import { SocialInstagramData } from "@/hooks/useSocialInstagram";
import { useSocialInstagramDaily } from "@/hooks/useSocialInstagramDaily";

interface SocialFollowersEvolutionChartProps {
  yearData: SocialInstagramData[];
  rolling12Data?: SocialInstagramData[];
  year: number;
  month?: number;
}

type ViewMode = "daily" | "monthly" | "rolling12";

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function formatFullNumber(value: number): string {
  return value.toLocaleString("pt-BR");
}

export function SocialFollowersEvolutionChart({
  yearData,
  rolling12Data,
  year,
  month = new Date().getMonth() + 1,
}: SocialFollowersEvolutionChartProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("daily");
  
  // Fetch real daily data from database
  const { dailyData, isLoading: isLoadingDaily } = useSocialInstagramDaily(year, month);

  // Generate rolling 12 months labels
  const rolling12Labels = useMemo(() => {
    const labels: { label: string; month: number; year: number }[] = [];
    const currentDate = new Date();
    for (let i = 11; i >= 0; i--) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
      const monthShort = MONTHS[date.getMonth()];
      const yearShort = date.getFullYear().toString().slice(2);
      labels.push({
        label: `${monthShort}/${yearShort}`,
        month: date.getMonth() + 1,
        year: date.getFullYear(),
      });
    }
    return labels;
  }, []);

  // Generate daily chart data from real database data
  const dailyChartData = useMemo(() => {
    const daysInMonth = new Date(year, month, 0).getDate();
    const today = new Date();
    const currentDay = today.getFullYear() === year && today.getMonth() + 1 === month 
      ? today.getDate() 
      : daysInMonth;
    
    // If we have real daily data, use it
    if (dailyData.length > 0) {
      const data = [];
      for (let day = 1; day <= daysInMonth; day++) {
        const dayStr = day.toString().padStart(2, "0");
        const dateStr = `${year}-${month.toString().padStart(2, "0")}-${dayStr}`;
        const dayData = dailyData.find(d => d.date === dateStr);
        const isFuture = day > currentDay;
        
        data.push({
          day: dayStr,
          totalFollowers: isFuture ? null : (dayData?.total_followers || null),
          newFollowers: isFuture ? null : (dayData?.new_followers || 0),
          lostFollowers: isFuture ? null : -(dayData?.lost_followers || 0),
          netGrowth: isFuture ? null : ((dayData?.new_followers || 0) - (dayData?.lost_followers || 0)),
        });
      }
      return data;
    }
    
    // Fallback: show empty state for daily view when no real data
    const data = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const isFuture = day > currentDay;
      data.push({
        day: day.toString().padStart(2, "0"),
        totalFollowers: null,
        newFollowers: null,
        lostFollowers: null,
        netGrowth: null,
      });
    }
    return data;
  }, [dailyData, year, month]);

  const chartData = useMemo(() => {
    if (viewMode === "daily") {
      return dailyChartData;
    } else if (viewMode === "monthly") {
      return MONTHS.map((monthName, index) => {
        const monthData = yearData.find((d) => d.month === index + 1);
        const totalFollowers = (monthData as any)?.total_followers || 0;
        const newFollowers = monthData?.new_followers || 0;
        const lostFollowers = monthData?.lost_followers || 0;
        const netGrowth = newFollowers - lostFollowers;

        return {
          month: monthName,
          totalFollowers,
          newFollowers,
          lostFollowers: -lostFollowers,
          netGrowth,
        };
      });
    } else {
      return rolling12Labels.map((item) => {
        const monthData = rolling12Data?.find(
          (d) => d.month === item.month && d.year === item.year
        );
        const totalFollowers = (monthData as any)?.total_followers || 0;
        const newFollowers = monthData?.new_followers || 0;
        const lostFollowers = monthData?.lost_followers || 0;
        const netGrowth = newFollowers - lostFollowers;

        return {
          month: item.label,
          totalFollowers,
          newFollowers,
          lostFollowers: -lostFollowers,
          netGrowth,
        };
      });
    }
  }, [viewMode, yearData, rolling12Data, rolling12Labels, dailyChartData]);

  // Calculate summary stats (only for non-null values)
  const validData = chartData.filter(d => d.totalFollowers !== null || d.newFollowers !== null);
  const totalNetGrowth = validData.reduce((acc, d) => acc + (d.netGrowth || 0), 0);
  const totalNew = validData.reduce((acc, d) => acc + (d.newFollowers || 0), 0);
  const totalLost = validData.reduce((acc, d) => acc + Math.abs(d.lostFollowers || 0), 0);
  const latestFollowers = chartData.filter(d => d.totalFollowers !== null).pop()?.totalFollowers || 0;

  const hasData = chartData.some((d) => (d.totalFollowers !== null && d.totalFollowers > 0) || (d.newFollowers !== null && d.newFollowers > 0));
  const hasDailyData = dailyData.length > 0;

  if (!hasData && viewMode !== "daily") {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2 pt-4 px-5">
          <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
            <Users className="h-4 w-4 text-primary" />
            Evolução de Seguidores
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Users className="h-10 w-10 text-foreground/15 mb-3" />
            <p className="text-sm text-foreground/40">
              Dados de seguidores não disponíveis ainda
            </p>
            <p className="text-xs text-foreground/30 mt-1">
              Sincronize o Instagram para ver a evolução
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3 pt-4 px-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
              <Users className="h-4 w-4 text-primary" />
              Evolução de Seguidores
            </CardTitle>

            <ToggleGroup
              type="single"
              value={viewMode}
              onValueChange={(v) => v && setViewMode(v as ViewMode)}
              size="sm"
            >
              <ToggleGroupItem value="daily" aria-label="Diário" className="text-xs px-2 h-7">
                Dia
              </ToggleGroupItem>
              <ToggleGroupItem value="monthly" aria-label="Mensal" className="text-xs px-2 h-7">
                {year}
              </ToggleGroupItem>
              <ToggleGroupItem value="rolling12" aria-label="12 meses" className="text-xs px-2 h-7">
                12m
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {/* Summary stats */}
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-foreground/50">Total Atual</p>
              <p className="text-sm font-semibold tabular-nums text-foreground">
                {formatFullNumber(latestFollowers)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-foreground/50">Crescimento</p>
              <p
                className={`text-sm font-semibold tabular-nums ${
                  totalNetGrowth >= 0 ? "text-emerald-500" : "text-rose-500"
                }`}
              >
                {totalNetGrowth >= 0 ? "+" : ""}
                {formatFullNumber(totalNetGrowth)}
              </p>
            </div>
            <div className="hidden sm:block text-right">
              <p className="text-[10px] uppercase tracking-wider text-foreground/50">Novos</p>
              <p className="text-sm font-semibold tabular-nums text-emerald-500">
                +{formatFullNumber(totalNew)}
              </p>
            </div>
            <div className="hidden sm:block text-right">
              <p className="text-[10px] uppercase tracking-wider text-foreground/50">Perdidos</p>
              <p className="text-sm font-semibold tabular-nums text-rose-500">
                -{formatFullNumber(totalLost)}
              </p>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-5 pb-5">
        {viewMode === "daily" && !hasDailyData && (
          <div className="flex items-center gap-2 mb-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <AlertCircle className="h-4 w-4 text-amber-500 flex-shrink-0" />
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Dados diários não disponíveis. Sincronize o Instagram para capturar dados diários reais.
            </p>
          </div>
        )}
        
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 5 }}>
              <defs>
                <linearGradient id="followersGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
              <XAxis
                dataKey={viewMode === "daily" ? "day" : "month"}
                tick={{ fill: "hsl(var(--foreground) / 0.5)", fontSize: 10 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                tickLine={false}
                interval={viewMode === "daily" ? 4 : 0}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: "hsl(var(--foreground) / 0.5)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatFullNumber(v)}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: "hsl(var(--foreground) / 0.5)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatFullNumber(v)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 500, marginBottom: "4px" }}
                formatter={(value: number | null, name: string) => {
                  if (value === null) return ["—", ""];
                  const label =
                    name === "totalFollowers"
                      ? "Total"
                      : name === "newFollowers"
                      ? "Novos"
                      : name === "lostFollowers"
                      ? "Perdidos"
                      : "Líquido";
                  return [formatFullNumber(Math.abs(value)), label];
                }}
              />
              <ReferenceLine yAxisId="right" y={0} stroke="hsl(var(--border))" />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="totalFollowers"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fill="url(#followersGradient)"
                name="totalFollowers"
                connectNulls={false}
              />
              <Bar
                yAxisId="right"
                dataKey="newFollowers"
                fill="#22c55e"
                radius={[4, 4, 0, 0]}
                name="newFollowers"
                opacity={0.8}
              />
              <Bar
                yAxisId="right"
                dataKey="lostFollowers"
                fill="#f43f5e"
                radius={[0, 0, 4, 4]}
                name="lostFollowers"
                opacity={0.8}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-6 mt-3 pt-3 border-t border-border/30">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-1 rounded-full bg-primary" />
            <span className="text-[10px] text-foreground/60">Total Seguidores</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            <span className="text-[10px] text-foreground/60">Novos</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
            <span className="text-[10px] text-foreground/60">Perdidos</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
