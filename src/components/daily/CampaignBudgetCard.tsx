import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Plus, Trash2, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCampaignBudgets, CampaignBudget } from "@/hooks/useCampaignBudgets";

interface CampaignBudgetCardProps {
  channelAllocations: {
    meta_pct: number;
    google_pct: number;
    tiktok_pct: number;
  };
  plannedSpend: number;
  mtdSpendMeta: number;
  mtdSpendGoogle: number;
  mtdSpendTiktok: number;
  currentDay: number;
  daysInMonth: number;
  year: number;
  month: number;
}

const PLATFORMS = [
  { value: "meta" as const, label: "Meta", color: "text-violet-500" },
  { value: "google" as const, label: "Google", color: "text-amber-500" },
  { value: "tiktok" as const, label: "TikTok", color: "text-cyan-500" },
];

export function CampaignBudgetCard({
  channelAllocations,
  plannedSpend,
  mtdSpendMeta,
  mtdSpendGoogle,
  mtdSpendTiktok,
  currentDay,
  daysInMonth,
  year,
  month,
}: CampaignBudgetCardProps) {
  const { budgets, addBudget, updateBudget, removeBudget, isSaving } = useCampaignBudgets(year, month);

  const daysRemaining = Math.max(daysInMonth - currentDay + 1, 1);

  // Calculate available daily budget per platform
  const calculateDailyBudget = (platform: "meta" | "google" | "tiktok") => {
    const pct = channelAllocations[`${platform}_pct` as keyof typeof channelAllocations];
    const planned = (plannedSpend * pct) / 100;
    const mtdSpend = {
      meta: mtdSpendMeta,
      google: mtdSpendGoogle,
      tiktok: mtdSpendTiktok,
    }[platform];
    const remaining = planned - mtdSpend;
    return remaining / daysRemaining;
  };

  const dailyBudgets = {
    meta: calculateDailyBudget("meta"),
    google: calculateDailyBudget("google"),
    tiktok: calculateDailyBudget("tiktok"),
  };

  // Only show platforms with allocation > 0
  const availablePlatforms = PLATFORMS.filter(
    (p) => channelAllocations[`${p.value}_pct` as keyof typeof channelAllocations] > 0
  );

  // Calculate totals per platform
  const totalsByPlatform = budgets.reduce(
    (acc, budget) => {
      acc[budget.platform] = (acc[budget.platform] || 0) + budget.budget;
      return acc;
    },
    {} as Record<string, number>
  );

  const handleAddRow = () => {
    const defaultPlatform = availablePlatforms[0]?.value || "meta";
    addBudget({
      group_name: "",
      platform: defaultPlatform,
      budget: 0,
      sort_order: budgets.length,
    });
  };

  const handleUpdateField = (id: string, field: keyof CampaignBudget, value: string | number) => {
    updateBudget({ id, [field]: value });
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
    }).format(value);
  };

  // Find platform with the most budget to show in header
  const primaryPlatform = availablePlatforms[0]?.value || "meta";
  const primaryDailyBudget = dailyBudgets[primaryPlatform];
  const primaryTotal = totalsByPlatform[primaryPlatform] || 0;
  const primaryBalance = primaryDailyBudget - primaryTotal;

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Planejamento por Campanha
          </CardTitle>
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Tem p/ usar</div>
            <div className={cn("tabular-nums font-semibold text-sm", primaryBalance < 0 ? "text-destructive" : "text-success")}>
              {formatCurrency(primaryBalance)}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-[40%]">Grupo</TableHead>
                <TableHead className="w-[25%]">Plataforma</TableHead>
                <TableHead className="w-[25%] text-right">Valor Dia</TableHead>
                <TableHead className="w-[10%]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {budgets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                    Nenhum grupo adicionado
                  </TableCell>
                </TableRow>
              ) : (
                budgets.map((budget) => (
                  <TableRow key={budget.id}>
                    <TableCell className="p-1">
                      <Input
                        value={budget.group_name}
                        onChange={(e) => handleUpdateField(budget.id, "group_name", e.target.value)}
                        placeholder="Nome do grupo..."
                        className="h-8 text-sm"
                        disabled={isSaving}
                      />
                    </TableCell>
                    <TableCell className="p-1">
                      <Select
                        value={budget.platform}
                        onValueChange={(value) => handleUpdateField(budget.id, "platform", value)}
                        disabled={isSaving}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {availablePlatforms.map((p) => (
                            <SelectItem key={p.value} value={p.value}>
                              <span className={p.color}>{p.label}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="p-1">
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-muted-foreground">R$</span>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          value={budget.budget}
                          onChange={(e) => handleUpdateField(budget.id, "budget", parseFloat(e.target.value) || 0)}
                          className="h-8 text-sm text-right tabular-nums"
                          disabled={isSaving}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="p-1 text-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => removeBudget(budget.id)}
                        disabled={isSaving}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={4} className="p-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-muted-foreground hover:text-foreground"
                    onClick={handleAddRow}
                    disabled={isSaving}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Adicionar linha
                  </Button>
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>

        {/* Summary by Platform */}
        <div className="space-y-2 pt-2">
          <div className="text-sm font-medium text-muted-foreground">Resumo por Plataforma</div>
          {availablePlatforms.map((platform) => {
            const total = totalsByPlatform[platform.value] || 0;
            const available = dailyBudgets[platform.value];
            const balance = available - total;
            
            return (
              <div key={platform.value} className="flex items-center justify-between text-sm">
                <span className={cn("font-medium", platform.color)}>{platform.label}</span>
                <div className="flex items-center gap-2 tabular-nums">
                  <span>{formatCurrency(total)}</span>
                  <span className="text-muted-foreground">/</span>
                  <span className="text-muted-foreground">{formatCurrency(available)}</span>
                  <span className={cn("font-medium", balance < 0 ? "text-destructive" : "text-success")}>
                    ({balance >= 0 ? "+" : ""}{formatCurrency(balance)})
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
