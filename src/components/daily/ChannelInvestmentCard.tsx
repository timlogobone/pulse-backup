import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { PieChart, DollarSign, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChannelAllocation } from "@/hooks/useChannelAllocation";

interface ChannelInvestmentCardProps {
  plannedSpend: number;
  mtdSpendMeta: number;
  mtdSpendGoogle: number;
  mtdSpendTiktok: number;
  currentDay: number;
  daysInMonth: number;
  year: number;
  month: number;
}

const CHANNELS = [
  { key: "meta_pct" as const, label: "Meta", color: "text-violet-500" },
  { key: "google_pct" as const, label: "Google", color: "text-amber-500" },
  { key: "tiktok_pct" as const, label: "TikTok", color: "text-cyan-500" },
];

export function ChannelInvestmentCard({
  plannedSpend,
  mtdSpendMeta,
  mtdSpendGoogle,
  mtdSpendTiktok,
  currentDay,
  daysInMonth,
  year,
  month,
}: ChannelInvestmentCardProps) {
  const { data: allocation, updateAllocation, isSaving } = useChannelAllocation(year, month);
  
  const [localValues, setLocalValues] = useState({
    meta_pct: allocation.meta_pct,
    google_pct: allocation.google_pct,
    tiktok_pct: allocation.tiktok_pct,
  });

  useEffect(() => {
    setLocalValues({
      meta_pct: allocation.meta_pct,
      google_pct: allocation.google_pct,
      tiktok_pct: allocation.tiktok_pct,
    });
  }, [allocation.meta_pct, allocation.google_pct, allocation.tiktok_pct]);

  const total = localValues.meta_pct + localValues.google_pct + localValues.tiktok_pct;
  const isValid = total === 100;

  const handleChange = (key: keyof typeof localValues, value: string) => {
    const numValue = parseFloat(value) || 0;
    setLocalValues((prev) => ({ ...prev, [key]: numValue }));
  };

  const handleBlur = () => {
    if (isValid) {
      updateAllocation(localValues);
    }
  };

  const daysRemaining = Math.max(daysInMonth - currentDay + 1, 1);

  const mtdSpendByChannel = {
    meta: mtdSpendMeta,
    google: mtdSpendGoogle,
    tiktok: mtdSpendTiktok,
  };

  const calculateChannelData = (key: "meta" | "google" | "tiktok", pct: number) => {
    const planned = (plannedSpend * pct) / 100;
    const spent = mtdSpendByChannel[key];
    const remaining = planned - spent;
    const dailyBudget = remaining / daysRemaining;
    return { planned, spent, remaining, dailyBudget };
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
    }).format(value);
  };

  const channelData = {
    meta: calculateChannelData("meta", localValues.meta_pct),
    google: calculateChannelData("google", localValues.google_pct),
    tiktok: calculateChannelData("tiktok", localValues.tiktok_pct),
  };

  const activeChannels = CHANNELS.filter((ch) => localValues[ch.key] > 0);

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <PieChart className="h-5 w-5 text-primary" />
          Alocação de Investimento
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Percentage Inputs */}
        <div className="space-y-3">
          {CHANNELS.map((channel) => (
            <div key={channel.key} className="flex items-center gap-3">
              <Label className={cn("w-16 font-medium", channel.color)}>{channel.label}</Label>
              <div className="flex items-center gap-2 flex-1">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={localValues[channel.key]}
                  onChange={(e) => handleChange(channel.key, e.target.value)}
                  onBlur={handleBlur}
                  className="w-20 text-center tabular-nums"
                  disabled={isSaving}
                />
                <span className="text-muted-foreground">%</span>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-3 pt-1">
            <Label className="w-16 font-medium">Total</Label>
            <span
              className={cn(
                "tabular-nums font-semibold",
                isValid ? "text-success" : "text-destructive"
              )}
            >
              {total}%
            </span>
            {!isValid && (
              <span className="text-xs text-destructive">
                (deve somar 100%)
              </span>
            )}
          </div>
        </div>

        <Separator />

        {/* Channel Breakdown */}
        <div className="space-y-4">
          {activeChannels.map((channel) => {
            const key = channel.key.replace("_pct", "") as "meta" | "google" | "tiktok";
            const data = channelData[key];
            
            return (
              <div key={channel.key} className="space-y-2">
                <div className="flex items-center gap-2">
                  <DollarSign className={cn("h-4 w-4", channel.color)} />
                  <span className={cn("font-medium text-sm", channel.color)}>
                    Investimento {channel.label}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm pl-6">
                  <div className="text-muted-foreground">Tem para usar</div>
                  <div className={cn("tabular-nums font-medium text-right", data.remaining < 0 ? "text-destructive" : "text-success")}>
                    {formatCurrency(data.remaining)}
                  </div>
                  <div className="text-muted-foreground">Dias pro resto do mês</div>
                  <div className="tabular-nums font-medium text-right">{daysRemaining}</div>
                  <div className="text-muted-foreground flex items-center gap-1">
                    <TrendingUp className="h-3 w-3" />
                    Média por dia
                  </div>
                  <div className={cn("tabular-nums font-medium text-right", data.dailyBudget < 0 ? "text-destructive" : "text-foreground")}>
                    {formatCurrency(data.dailyBudget)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
