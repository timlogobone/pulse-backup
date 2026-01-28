import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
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
      "Visitas ao Perfil": monthData?.profile_visits || 0,
      "Cliques no Link": monthData?.link_clicks || 0,
      "Novos Seguidores": monthData?.new_followers || 0,
      "Churn (%)": monthData ? 
        (monthData.new_followers > 0 ? (monthData.lost_followers / monthData.new_followers) * 100 : 0) : 0,
    };
  });

  const summaryCards = [
    { label: "ALCANCE", value: formatNumber(annualTotals.reach) },
    { label: "VISITAS", value: formatNumber(annualTotals.profile_visits) },
    { label: "CLIQUES", value: formatNumber(annualTotals.link_clicks) },
    { label: "NOVOS", value: formatNumber(annualTotals.new_followers) },
    { label: "CHURN (MÉDIA)", value: `${avgChurnRate.toFixed(1)}%` },
  ];

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3 pt-4 px-5">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-medium flex items-center gap-2 text-foreground/90">
            <TrendingUp className="h-4 w-4 text-primary" />
            Evolução do ano ({year})
          </CardTitle>
          
          {/* Inline summary cards */}
          <div className="hidden lg:flex items-center gap-6">
            {summaryCards.map((card) => (
              <div key={card.label} className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-foreground/50 mb-0.5">{card.label}</p>
                <p className="text-sm font-semibold tabular-nums text-foreground">{card.value}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-foreground/50 mt-1">
          Visão mês a mês do Instagram (independente do mês selecionado acima)
        </p>
      </CardHeader>
      
      <CardContent className="px-5 pb-5">
        {/* Mobile summary cards */}
        <div className="grid grid-cols-5 gap-2 mb-4 lg:hidden">
          {summaryCards.map((card) => (
            <div key={card.label} className="text-center p-2 bg-muted/30 rounded-lg">
              <p className="text-[9px] uppercase tracking-wider text-foreground/50 mb-0.5">{card.label}</p>
              <p className="text-xs font-semibold tabular-nums text-foreground">{card.value}</p>
            </div>
          ))}
        </div>

        {/* Line Chart */}
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
              <XAxis 
                dataKey="month" 
                tick={{ fill: "hsl(var(--foreground) / 0.5)", fontSize: 10 }}
                axisLine={{ stroke: "hsl(var(--border))" }}
                tickLine={false}
              />
              <YAxis 
                tick={{ fill: "hsl(var(--foreground) / 0.5)", fontSize: 10 }}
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
                labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 500 }}
                formatter={(value: number) => [formatNumber(value), ""]}
              />
              <Legend 
                wrapperStyle={{ fontSize: "10px", paddingTop: "8px" }}
                iconType="circle"
                iconSize={6}
              />
              <Line 
                type="monotone" 
                dataKey="Alcance" 
                stroke="#ef4444" 
                strokeWidth={1.5}
                dot={{ fill: "#ef4444", r: 2 }}
                activeDot={{ r: 4 }}
              />
              <Line 
                type="monotone" 
                dataKey="Visitas ao Perfil" 
                stroke="#f97316" 
                strokeWidth={1.5}
                dot={{ fill: "#f97316", r: 2 }}
                activeDot={{ r: 4 }}
              />
              <Line 
                type="monotone" 
                dataKey="Cliques no Link" 
                stroke="#eab308" 
                strokeWidth={1.5}
                dot={{ fill: "#eab308", r: 2 }}
                activeDot={{ r: 4 }}
              />
              <Line 
                type="monotone" 
                dataKey="Novos Seguidores" 
                stroke="#22c55e" 
                strokeWidth={1.5}
                dot={{ fill: "#22c55e", r: 2 }}
                activeDot={{ r: 4 }}
              />
              <Line 
                type="monotone" 
                dataKey="Churn (%)" 
                stroke="#ec4899" 
                strokeWidth={1.5}
                dot={{ fill: "#ec4899", r: 2 }}
                activeDot={{ r: 4 }}
                yAxisId={0}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
