import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, Users, Link2, UserPlus, UserMinus } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { SocialInstagramData } from "@/hooks/useSocialInstagram";

interface SocialAnnualOverviewProps {
  year: number;
  yearData: SocialInstagramData[];
  annualTotals: {
    reach: number;
    profile_visits: number;
    link_clicks: number;
    new_followers: number;
    lost_followers: number;
  };
  avgChurnRate: number;
}

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function formatNumber(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return value.toLocaleString("pt-BR");
}

export function SocialAnnualOverview({ year, yearData, annualTotals, avgChurnRate }: SocialAnnualOverviewProps) {
  // Prepare chart data with all 12 months
  const chartData = MONTHS.map((monthName, index) => {
    const monthData = yearData.find((d) => d.month === index + 1);
    return {
      month: monthName,
      Alcance: monthData?.reach || 0,
      Visitas: monthData?.profile_visits || 0,
      Cliques: monthData?.link_clicks || 0,
      Novos: monthData?.new_followers || 0,
    };
  });

  const cards = [
    {
      title: "Alcance",
      value: annualTotals.reach,
      icon: TrendingUp,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Visitas",
      value: annualTotals.profile_visits,
      icon: Users,
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
    },
    {
      title: "Cliques",
      value: annualTotals.link_clicks,
      icon: Link2,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      title: "Novos",
      value: annualTotals.new_followers,
      icon: UserPlus,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
    },
    {
      title: "Churn Médio",
      value: avgChurnRate,
      isPercentage: true,
      icon: UserMinus,
      color: avgChurnRate > 30 ? "text-red-500" : avgChurnRate > 15 ? "text-amber-500" : "text-green-500",
      bgColor: avgChurnRate > 30 ? "bg-red-500/10" : avgChurnRate > 15 ? "bg-amber-500/10" : "bg-green-500/10",
    },
  ];

  return (
    <Card className="glass-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          Evolução do Ano ({year})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {cards.map((card) => (
            <div
              key={card.title}
              className={`rounded-lg p-3 ${card.bgColor} border border-border/50`}
            >
              <div className="flex items-center gap-2 mb-1">
                <card.icon className={`h-4 w-4 ${card.color}`} />
                <span className="text-xs text-foreground/70">{card.title}</span>
              </div>
              <p className={`text-xl font-bold tabular-nums ${card.color}`}>
                {card.isPercentage 
                  ? `${card.value.toFixed(1)}%` 
                  : formatNumber(card.value)
                }
              </p>
            </div>
          ))}
        </div>

        {/* Line Chart */}
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
              <XAxis 
                dataKey="month" 
                tick={{ fill: "hsl(var(--foreground))", fontSize: 12 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
              />
              <YAxis 
                tick={{ fill: "hsl(var(--foreground))", fontSize: 12 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                tickFormatter={(v) => formatNumber(v)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
                labelStyle={{ color: "hsl(var(--foreground))" }}
                formatter={(value: number) => [formatNumber(value), ""]}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="Alcance" 
                stroke="#3b82f6" 
                strokeWidth={2}
                dot={{ fill: "#3b82f6", r: 3 }}
                activeDot={{ r: 5 }}
              />
              <Line 
                type="monotone" 
                dataKey="Visitas" 
                stroke="#a855f7" 
                strokeWidth={2}
                dot={{ fill: "#a855f7", r: 3 }}
                activeDot={{ r: 5 }}
              />
              <Line 
                type="monotone" 
                dataKey="Cliques" 
                stroke="#22c55e" 
                strokeWidth={2}
                dot={{ fill: "#22c55e", r: 3 }}
                activeDot={{ r: 5 }}
              />
              <Line 
                type="monotone" 
                dataKey="Novos" 
                stroke="#10b981" 
                strokeWidth={2}
                dot={{ fill: "#10b981", r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
