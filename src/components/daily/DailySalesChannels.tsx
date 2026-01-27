import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { CardHeaderWithTooltip } from "@/components/shared/CardHeaderWithTooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChannelData {
  name: string;
  revenue: number;
  orders: number;
  spend: number;
  color: string;
}

interface DailySalesChannelsProps {
  mtdTotals: {
    revenue: number;
    spend: number;
    orders_approved: number;
    spend_facebook: number;
    spend_google: number;
    sessions_facebook: number;
    sessions_google: number;
  };
}

const CHANNEL_COLORS = {
  meta: "hsl(262, 83%, 58%)", // Violet
  google: "hsl(45, 93%, 47%)", // Amber
  organic: "hsl(142, 71%, 45%)", // Green
  email: "hsl(199, 89%, 48%)", // Cyan
};

const CHART_TOOLTIP = "Distribuição estimada da receita por canal de aquisição (Meta Ads, Google Ads, Orgânico e Email/CRM). Inclui ROAS por canal quando há investimento associado.";

export function DailySalesChannels({ mtdTotals }: DailySalesChannelsProps) {
  const totalRevenue = mtdTotals.revenue;
  const totalSpend = mtdTotals.spend;
  
  // Estimate revenue attribution based on spend proportion
  // In a real scenario, this would come from actual attribution data
  const metaSpendPct = totalSpend > 0 ? mtdTotals.spend_facebook / totalSpend : 0;
  const googleSpendPct = totalSpend > 0 ? mtdTotals.spend_google / totalSpend : 0;
  const paidPct = metaSpendPct + googleSpendPct;
  
  // Estimate revenue distribution (simplified model)
  // Paid channels: ~50-60% of revenue proportional to spend
  // Organic/Direct: ~30-40% of revenue
  // Email: ~5-10% of revenue
  const paidRevenuePct = Math.min(0.55, paidPct * 1.1); // Paid channels drive ~55% max
  const organicRevenuePct = 0.35;
  const emailRevenuePct = 0.10;
  
  const metaRevenue = totalRevenue * paidRevenuePct * (metaSpendPct / (paidPct || 1));
  const googleRevenue = totalRevenue * paidRevenuePct * (googleSpendPct / (paidPct || 1));
  const organicRevenue = totalRevenue * organicRevenuePct;
  const emailRevenue = totalRevenue * emailRevenuePct;
  
  // Estimate orders similarly
  const totalOrders = mtdTotals.orders_approved;
  const metaOrders = Math.round(totalOrders * paidRevenuePct * (metaSpendPct / (paidPct || 1)));
  const googleOrders = Math.round(totalOrders * paidRevenuePct * (googleSpendPct / (paidPct || 1)));
  const organicOrders = Math.round(totalOrders * organicRevenuePct);
  const emailOrders = Math.round(totalOrders * emailRevenuePct);

  const channels: ChannelData[] = [
    {
      name: "Meta Ads",
      revenue: metaRevenue,
      orders: metaOrders,
      spend: mtdTotals.spend_facebook,
      color: CHANNEL_COLORS.meta,
    },
    {
      name: "Google Ads",
      revenue: googleRevenue,
      orders: googleOrders,
      spend: mtdTotals.spend_google,
      color: CHANNEL_COLORS.google,
    },
    {
      name: "Orgânico/Direto",
      revenue: organicRevenue,
      orders: organicOrders,
      spend: 0,
      color: CHANNEL_COLORS.organic,
    },
    {
      name: "Email/CRM",
      revenue: emailRevenue,
      orders: emailOrders,
      spend: 0,
      color: CHANNEL_COLORS.email,
    },
  ].filter(c => c.revenue > 0 || c.spend > 0);

  const pieData = channels.map((c) => ({
    name: c.name,
    value: c.revenue,
    color: c.color,
  }));

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      const pct = totalRevenue > 0 ? (data.value / totalRevenue) * 100 : 0;
      return (
        <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
          <div className="flex items-center gap-2 mb-1">
            <div 
              className="w-3 h-3 rounded-full" 
              style={{ backgroundColor: data.payload.color }}
            />
            <span className="font-medium text-sm">{data.name}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {formatCurrency(data.value)} ({pct.toFixed(1)}%)
          </p>
        </div>
      );
    }
    return null;
  };

  const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
    if (percent < 0.05) return null; // Don't show labels for small slices
    
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text 
        x={x} 
        y={y} 
        fill="white" 
        textAnchor="middle" 
        dominantBaseline="central"
        className="text-xs font-medium"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  if (totalRevenue === 0) {
    return (
      <Card className="glass-card">
        <CardHeaderWithTooltip 
          title="Breakdown por Canal" 
          tooltip={CHART_TOOLTIP}
          icon={<BarChart3 className="h-5 w-5 text-primary" />}
        />
        <CardContent>
          <div className="text-center text-muted-foreground py-8">
            Sem dados de receita para exibir breakdown.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeaderWithTooltip 
        title="Breakdown por Canal" 
        tooltip={CHART_TOOLTIP}
        icon={<BarChart3 className="h-5 w-5 text-primary" />}
      />
      <CardContent>
        <div className="grid md:grid-cols-2 gap-6">
          {/* Pie Chart */}
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={renderCustomizedLabel}
                  outerRadius={100}
                  innerRadius={40}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  verticalAlign="bottom"
                  formatter={(value) => <span className="text-sm text-foreground">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Canal</TableHead>
                  <TableHead className="text-right">Faturamento</TableHead>
                  <TableHead className="text-right">%</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">ROAS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {channels.map((channel) => {
                  const pct = totalRevenue > 0 ? (channel.revenue / totalRevenue) * 100 : 0;
                  const roas = channel.spend > 0 ? channel.revenue / channel.spend : null;
                  
                  return (
                    <TableRow key={channel.name}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-3 h-3 rounded-full" 
                            style={{ backgroundColor: channel.color }}
                          />
                          <span className="font-medium text-sm">{channel.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        {formatCurrency(channel.revenue)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm text-muted-foreground">
                        {pct.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        {channel.orders}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        {roas !== null ? (
                          <span className={cn(
                            roas >= 3 ? "text-emerald-500" : roas >= 2 ? "text-amber-500" : "text-rose-500"
                          )}>
                            {roas.toFixed(2)}x
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                
                {/* Total Row */}
                <TableRow className="border-t-2 font-bold bg-muted/30">
                  <TableCell>TOTAL</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCurrency(totalRevenue)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">100%</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {mtdTotals.orders_approved}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {totalSpend > 0 ? `${(totalRevenue / totalSpend).toFixed(2)}x` : "-"}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
