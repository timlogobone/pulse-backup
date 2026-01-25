import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Plus, Trash2, Target, Copy, GripVertical, History } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCampaignBudgets, CampaignBudget } from "@/hooks/useCampaignBudgets";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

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

interface EditableBudgetRowProps {
  budget: CampaignBudget;
  availablePlatforms: typeof PLATFORMS;
  onUpdate: (id: string, field: keyof CampaignBudget, value: string | number) => void;
  onRemove: (id: string) => void;
  onDuplicate: (budget: CampaignBudget) => void;
  isSaving: boolean;
}

function EditableBudgetRow({ budget, availablePlatforms, onUpdate, onRemove, onDuplicate, isSaving }: EditableBudgetRowProps) {
  const [localName, setLocalName] = useState(budget.group_name);
  const [localBudget, setLocalBudget] = useState(budget.budget.toString());

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: budget.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  // Sync local state when budget changes from server
  useEffect(() => {
    setLocalName(budget.group_name);
    setLocalBudget(budget.budget.toString());
  }, [budget.group_name, budget.budget]);

  const handleNameBlur = () => {
    if (localName !== budget.group_name) {
      onUpdate(budget.id, "group_name", localName);
    }
  };

  const handleBudgetBlur = () => {
    const numValue = parseFloat(localBudget) || 0;
    if (numValue !== budget.budget) {
      onUpdate(budget.id, "budget", numValue);
    }
  };

  return (
    <TableRow ref={setNodeRef} style={style}>
      <TableCell className="p-1 w-8">
        <button
          className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </TableCell>
      <TableCell className="p-1">
        <Input
          value={localName}
          onChange={(e) => setLocalName(e.target.value)}
          onBlur={handleNameBlur}
          placeholder="Nome do grupo..."
          className="h-8 text-sm"
          disabled={isSaving}
        />
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={budget.platform}
          onValueChange={(value) => onUpdate(budget.id, "platform", value)}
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
            value={localBudget}
            onChange={(e) => setLocalBudget(e.target.value)}
            onBlur={handleBudgetBlur}
            className="h-8 text-sm text-right tabular-nums"
            disabled={isSaving}
          />
        </div>
      </TableCell>
      <TableCell className="p-1 text-center">
        <div className="flex items-center gap-1 justify-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={() => onDuplicate(budget)}
            disabled={isSaving}
            title="Duplicar"
          >
            <Copy className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => onRemove(budget.id)}
            disabled={isSaving}
            title="Remover"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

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
  const { budgets, addBudget, updateBudget, removeBudget, reorderBudgets, copyFromPreviousMonth, isSaving, isCopying } = useCampaignBudgets(year, month);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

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

  const handleDuplicate = (budget: CampaignBudget) => {
    addBudget({
      group_name: `${budget.group_name} (cópia)`,
      platform: budget.platform,
      budget: budget.budget,
      sort_order: budgets.length,
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = budgets.findIndex((b) => b.id === active.id);
      const newIndex = budgets.findIndex((b) => b.id === over.id);
      
      const reordered = arrayMove(budgets, oldIndex, newIndex);
      reorderBudgets(reordered.map((b, i) => ({ id: b.id, sort_order: i })));
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
    }).format(value);
  };

  // Calculate balance for all active platforms
  const platformBalances = availablePlatforms.map((platform) => {
    const dailyBudget = dailyBudgets[platform.value];
    const total = totalsByPlatform[platform.value] || 0;
    return {
      ...platform,
      balance: dailyBudget - total,
    };
  });

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Planejamento por Campanha
          </CardTitle>
          <div className="text-right space-y-0.5">
            <div className="text-xs text-muted-foreground">Tem p/ usar</div>
            {platformBalances.map((platform) => (
              <div key={platform.value} className="flex items-center justify-end gap-2">
                <span className={cn("text-xs", platform.color)}>{platform.label}:</span>
                <span className={cn("tabular-nums text-sm font-semibold", platform.balance < 0 ? "text-destructive" : "text-success")}>
                  {formatCurrency(platform.balance)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-8"></TableHead>
                <TableHead className="w-[35%]">Grupo</TableHead>
                <TableHead className="w-[20%]">Plataforma</TableHead>
                <TableHead className="w-[25%] text-right">Valor Dia</TableHead>
                <TableHead className="w-[15%]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {budgets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    <div className="text-muted-foreground mb-3">Nenhum grupo adicionado</div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyFromPreviousMonth()}
                      disabled={isCopying}
                    >
                      <History className="h-4 w-4 mr-2" />
                      {isCopying ? "Copiando..." : "Copiar do mês anterior"}
                    </Button>
                  </TableCell>
                </TableRow>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext items={budgets.map(b => b.id)} strategy={verticalListSortingStrategy}>
                    {budgets.map((budget) => (
                      <EditableBudgetRow
                        key={budget.id}
                        budget={budget}
                        availablePlatforms={availablePlatforms}
                        onUpdate={handleUpdateField}
                        onRemove={removeBudget}
                        onDuplicate={handleDuplicate}
                        isSaving={isSaving}
                      />
                    ))}
                  </SortableContext>
                </DndContext>
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={5} className="p-1">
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
