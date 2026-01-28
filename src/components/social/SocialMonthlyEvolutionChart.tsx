import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { CalendarDays } from "lucide-react";
import { SocialInstagramData } from "@/hooks/useSocialInstagram";

interface SocialMonthlyEvolutionChartProps {
  month: number;
  year: number;
  data?: SocialInstagramData;
}

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const WEEK_LABELS = ["S1 (1-7)", "S2 (8-15)", "S3 (16-23)", "S4 (24+)"];

// Fixed weeks share model (approximate distribution)
const WEEK_SHARES = [0.22, 0.26, 0.26, 0.26];

function formatNumber(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return value.toLocaleString("pt-BR");
}

export function SocialMonthlyEvolutionChart({ month, year, data }: SocialMonthlyEvolutionChartProps) {
  // Calculate current day of month to determine how much data we should show
  const today = new Date();
  const isCurrentMonth = today.getMonth() + 1 === month && today.getFullYear() === year;
  const currentDay = isCurrentMonth ? today.getDate() : 31;

  // Determine which week we're in
  const currentWeek = currentDay <= 7 ? 1 : currentDay <= 15 ? 2 : currentDay <= 23 ? 3 : 4;

  // Simulate weekly distribution based on monthly totals
  const reach = data?.reach || 0;
  const profileVisits = data?.profile_visits || 0;
  const newFollowers = data?.new_followers || 0;

  const chartData = WEEK_LABELS.map((weekLabel, index) => {
    const weekNumber = index + 1;
    const share = WEEK_SHARES[index];

    // For current month, only show weeks that have passed or are in progress
    const isActive = !isCurrentMonth || weekNumber <= currentWeek;

    return {
      week: weekLabel,
      weekNumber,
      Alcance: isActive ? Math.round(reach * share) : 0,
      Visitas: isActive ? Math.round(profileVisits * share) : 0,
      "Novos Seg.": isActive ? Math.round(newFollowers * share) : 0,
      isActive,
    };
  });

  const hasData = reach > 0 || profileVisits > 0 || newFollowers > 0;

  if (!hasData) {
    return (
      <Card className="glass-card">
        <CardHeader className="pb-2 pt-4 px-5">
          <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
            <CalendarDays className="h-4 w-4 text-primary" />
            Evolução Semanal — {MONTH_NAMES[month - 1]}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <CalendarDays className="h-10 w-10 text-foreground/15 mb-3" />
            <p className="text-sm text-foreground/40">
              Preencha os dados do mês para visualizar a evolução semanal
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2 pt-4 px-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
            <CalendarDays className="h-4 w-4 text-primary" />
            Evolução Semanal — {MONTH_NAMES[month - 1]}
          </CardTitle>
          <div className="flex items-center gap-3">
            {isCurrentMonth && (
              <span className="text-[10px] text-foreground/50 bg-primary/10 px-2 py-0.5 rounded-full">
                Dia {currentDay}
              </span>
            )}
            {/* Summary stats inline */}
            <div className="hidden sm:flex items-center gap-4 text-xs">
              <span className="text-rose-400 font-medium tabular-nums">{formatNumber(reach)}</span>
              <span className="text-amber-400 font-medium tabular-nums">{formatNumber(profileVisits)}</span>
              <span className="text-emerald-400 font-medium tabular-nums">{formatNumber(newFollowers)}</span>
            </div>
          </div>
        </div>
        <p className="text-xs text-foreground/50 mt-1">
          Distribuição estimada por semana fixa (S1: 1-7, S2: 8-15, S3: 16-23, S4: 24+)
        </p>
      </CardHeader>

      <CardContent className="px-5 pb-5">
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
              <XAxis
                dataKey="week"
                tick={{ fill: "hsl(var(--foreground) / 0.6)", fontSize: 11 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "hsl(var(--foreground) / 0.6)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatNumber(v)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 500, marginBottom: "4px" }}
                formatter={(value: number, name: string) => [formatNumber(value), name]}
              />
              <Legend
                wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                iconType="circle"
                iconSize={8}
              />
              <Line
                type="monotone"
                dataKey="Alcance"
                stroke="#f87171"
                strokeWidth={2}
                dot={{ fill: "#f87171", r: 4, strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 0 }}
              />
              <Line
                type="monotone"
                dataKey="Visitas"
                stroke="#fbbf24"
                strokeWidth={2}
                dot={{ fill: "#fbbf24", r: 4, strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 0 }}
              />
              <Line
                type="monotone"
                dataKey="Novos Seg."
                stroke="#34d399"
                strokeWidth={2}
                dot={{ fill: "#34d399", r: 4, strokeWidth: 0 }}
                activeDot={{ r: 6, strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
