import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  Cell
} from "recharts";
import { BarChart3 } from "lucide-react";
import { CampaignBudget } from "@/hooks/useCampaignBudgets";
import { cn } from "@/lib/utils";

interface BudgetEvolutionChartProps {
  budgets: CampaignBudget[];
  dailyBudgets: {
    meta: number;
    google: number;
    tiktok: number;
  };
}

const PLATFORM_COLORS = {
  meta: "hsl(var(--chart-4))", // violet
  google: "hsl(var(--chart-3))", // amber  
  tiktok: "hsl(var(--chart-5))", // cyan
};

const PLATFORM_LABELS = {
  meta: "Meta",
  google: "Google",
  tiktok: "TikTok",
};

const CHART_TOOLTIP = "Compara o orçamento planejado com o disponível por plataforma de mídia paga. Mostra também a distribuição por grupo/campanha para controle granular do investimento.";

export function BudgetEvolutionChart({ budgets, dailyBudgets }: BudgetEvolutionChartProps) {
  // Prepare chart data - group by platform and calculate totals
  const platformData = ["meta", "google", "tiktok"]
    .filter((platform) => dailyBudgets[platform as keyof typeof dailyBudgets] !== 0)
    .map((platform) => {
      const platformBudgets = budgets.filter((b) => b.platform === platform);
      const planned = platformBudgets.reduce((sum, b) => sum + b.budget, 0);
      const available = dailyBudgets[platform as keyof typeof dailyBudgets];
      
      return {
        platform,
        label: PLATFORM_LABELS[platform as keyof typeof PLATFORM_LABELS],
        planejado: planned,
        disponivel: available,
        saldo: available - planned,
        color: PLATFORM_COLORS[platform as keyof typeof PLATFORM_COLORS],
      };
    });

  // Prepare campaign-level data for detailed view
  const campaignData = budgets
    .filter((b) => b.group_name.trim() !== "")
    .map((budget) => ({
      name: budget.group_name.length > 15 ? budget.group_name.substring(0, 15) + "..." : budget.group_name,
      fullName: budget.group_name,
      valor: budget.budget,
      platform: budget.platform,
      color: PLATFORM_COLORS[budget.platform],
    }));

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
          <p className="font-medium text-sm mb-2">{data.fullName || data.label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center gap-2 text-sm">
              <div 
                className="w-2 h-2 rounded-full" 
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-muted-foreground">{entry.name}:</span>
              <span className="tabular-nums font-medium">
                {formatCurrency(entry.value)}
              </span>
            </div>
          ))}
          {data.saldo !== undefined && (
            <div className={cn("mt-2 pt-2 border-t text-sm font-medium", data.saldo >= 0 ? "text-success" : "text-destructive")}>
              Saldo: {formatCurrency(data.saldo)}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  if (budgets.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeaderWithTooltip 
          title="Orçamento por Campanha" 
          tooltip={CHART_TOOLTIP}
          icon={<BarChart3 className="h-5 w-5 text-primary" />}
        />
        <CardContent>
          <div className="h-[200px] flex items-center justify-center text-muted-foreground">
            Adicione campanhas para visualizar o gráfico
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeaderWithTooltip 
        title="Orçamento por Campanha" 
        tooltip={CHART_TOOLTIP}
        icon={<BarChart3 className="h-5 w-5 text-primary" />}
      />
      <CardContent className="space-y-6">
        {/* Platform Summary Chart */}
        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">Por Plataforma</div>
          <div className="h-[150px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={platformData} layout="vertical" margin={{ top: 5, right: 30, left: 60, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} horizontal={false} />
                <XAxis 
                  type="number" 
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                  axisLine={{ stroke: "hsl(var(--border))" }}
                  tickFormatter={(v) => `R$ ${v}`}
                />
                <YAxis 
                  type="category" 
                  dataKey="label" 
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  axisLine={{ stroke: "hsl(var(--border))" }}
                  width={60}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  wrapperStyle={{ paddingTop: "10px" }}
                  formatter={(value) => <span className="text-sm text-foreground">{value}</span>}
                />
                <Bar dataKey="planejado" name="Planejado" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                <Bar dataKey="disponivel" name="Disponível" fill="hsl(var(--muted-foreground))" opacity={0.5} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Campaign Breakdown Chart */}
        {campaignData.length > 0 && (
          <div>
            <div className="text-sm font-medium text-muted-foreground mb-2">Por Grupo/Campanha</div>
            <div className="h-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={campaignData} margin={{ top: 5, right: 30, left: 0, bottom: 50 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                    axisLine={{ stroke: "hsl(var(--border))" }}
                    angle={-45}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis 
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                    axisLine={{ stroke: "hsl(var(--border))" }}
                    tickFormatter={(v) => `R$ ${v}`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="valor" name="Valor/Dia" radius={[4, 4, 0, 0]}>
                    {campaignData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
