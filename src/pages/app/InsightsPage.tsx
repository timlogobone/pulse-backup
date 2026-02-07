import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Filter,
  Lightbulb,
  RefreshCw,
  Target,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { format, parseISO, isToday, isYesterday, isThisWeek } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface AIInsight {
  id: string;
  account_id: string;
  date: string;
  scope: string;
  type: string;
  title: string;
  message: string;
  severity: number;
  is_read: boolean;
  data: Record<string, any> | null;
  created_at: string;
}

const SCOPE_LABELS: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  overview: { label: "Visão Geral", icon: TrendingUp, color: "text-blue-500" },
  sales: { label: "Vendas", icon: Target, color: "text-emerald-500" },
  traffic: { label: "Tráfego", icon: Eye, color: "text-violet-500" },
  daily: { label: "Diário", icon: Clock, color: "text-amber-500" },
  planning: { label: "Planejamento", icon: Target, color: "text-primary" },
  customers: { label: "Clientes", icon: Brain, color: "text-rose-500" },
  creatives: { label: "Criativos", icon: Lightbulb, color: "text-orange-500" },
};

const TYPE_CONFIG: Record<string, { label: string; icon: React.ElementType; bgColor: string }> = {
  diagnosis: { label: "Diagnóstico", icon: Brain, bgColor: "bg-blue-500/10" },
  risk: { label: "Risco", icon: AlertTriangle, bgColor: "bg-red-500/10" },
  priority: { label: "Prioridade", icon: Target, bgColor: "bg-emerald-500/10" },
  opportunity: { label: "Oportunidade", icon: Lightbulb, bgColor: "bg-amber-500/10" },
};

const formatRelativeDate = (dateStr: string) => {
  const date = parseISO(dateStr);
  if (isToday(date)) return "Hoje";
  if (isYesterday(date)) return "Ontem";
  if (isThisWeek(date)) return format(date, "EEEE", { locale: ptBR });
  return format(date, "dd/MM", { locale: ptBR });
};

export default function InsightsPage() {
  const { currentAccount } = useApp();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [scopeFilter, setScopeFilter] = useState<string | null>(null);

  // Fetch insights
  const { data: insights, isLoading } = useQuery({
    queryKey: ["ai-insights", currentAccount?.id],
    queryFn: async (): Promise<AIInsight[]> => {
      if (!currentAccount?.id) return [];

      const { data, error } = await supabase
        .from("ai_insights")
        .select("*")
        .eq("account_id", currentAccount.id)
        .order("date", { ascending: false })
        .order("severity", { ascending: false })
        .limit(100);

      if (error) throw error;
      return (data || []) as AIInsight[];
    },
    enabled: !!currentAccount?.id,
  });

  // Mark as read mutation
  const markReadMutation = useMutation({
    mutationFn: async (insightId: string) => {
      const { error } = await supabase
        .from("ai_insights")
        .update({ is_read: true })
        .eq("id", insightId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-insights"] });
    },
  });

  // Delete insight mutation
  const deleteMutation = useMutation({
    mutationFn: async (insightId: string) => {
      const { error } = await supabase
        .from("ai_insights")
        .delete()
        .eq("id", insightId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-insights"] });
      toast.success("Insight removido");
    },
  });

  // Mark all as read
  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      if (!currentAccount?.id) return;

      const { error } = await supabase
        .from("ai_insights")
        .update({ is_read: true })
        .eq("account_id", currentAccount.id)
        .eq("is_read", false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-insights"] });
      toast.success("Todos marcados como lidos");
    },
  });

  // Filter insights
  const filteredInsights = React.useMemo(() => {
    let filtered = insights || [];

    if (filter === "unread") {
      filtered = filtered.filter(i => !i.is_read);
    } else if (filter === "read") {
      filtered = filtered.filter(i => i.is_read);
    }

    if (scopeFilter) {
      filtered = filtered.filter(i => i.scope === scopeFilter);
    }

    return filtered;
  }, [insights, filter, scopeFilter]);

  // Group by date
  const groupedInsights = React.useMemo(() => {
    const groups: Record<string, AIInsight[]> = {};

    filteredInsights.forEach(insight => {
      const dateKey = insight.date;
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(insight);
    });

    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [filteredInsights]);

  const unreadCount = (insights || []).filter(i => !i.is_read).length;
  const scopes = [...new Set((insights || []).map(i => i.scope))];

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <PageHeader
          title="Insights"
          description="Diagnósticos e ações priorizadas por IA"
        />
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending}
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Marcar todos como lidos ({unreadCount})
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
          <TabsList className="h-9">
            <TabsTrigger value="all" className="text-xs">
              Todos
            </TabsTrigger>
            <TabsTrigger value="unread" className="text-xs">
              Não lidos {unreadCount > 0 && <Badge variant="secondary" className="ml-1 text-[10px]">{unreadCount}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="read" className="text-xs">
              Lidos
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-foreground/50" />
          <div className="flex flex-wrap gap-1">
            <Button
              variant={scopeFilter === null ? "secondary" : "ghost"}
              size="sm"
              className="h-7 text-xs"
              onClick={() => setScopeFilter(null)}
            >
              Todos
            </Button>
            {scopes.map(scope => {
              const config = SCOPE_LABELS[scope] || { label: scope, icon: Brain, color: "text-foreground" };
              const Icon = config.icon;
              return (
                <Button
                  key={scope}
                  variant={scopeFilter === scope ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setScopeFilter(scope)}
                >
                  <Icon className={cn("h-3 w-3 mr-1", config.color)} />
                  {config.label}
                </Button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Insights List */}
      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="glass-card animate-pulse">
              <CardContent className="p-4">
                <div className="h-4 bg-muted rounded w-1/3 mb-2" />
                <div className="h-3 bg-muted rounded w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : groupedInsights.length === 0 ? (
        <Card className="glass-card">
          <CardContent className="py-12 text-center">
            <div className="flex justify-center mb-4">
              <div className="p-4 rounded-full bg-primary/10">
                <Brain className="h-12 w-12 text-primary" />
              </div>
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Nenhum insight encontrado
            </h3>
            <p className="text-foreground/60 max-w-md mx-auto">
              {filter === "unread" 
                ? "Você já leu todos os insights! 🎉" 
                : "Os insights de IA aparecerão aqui quando você gerar análises nos dashboards."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {groupedInsights.map(([date, dayInsights]) => (
            <div key={date}>
              <h3 className="text-sm font-medium text-foreground/60 mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4" />
                {formatRelativeDate(date)}
              </h3>

              <div className="space-y-3">
                {dayInsights.map(insight => {
                  const scopeConfig = SCOPE_LABELS[insight.scope] || { label: insight.scope, icon: Brain, color: "text-foreground" };
                  const typeConfig = TYPE_CONFIG[insight.type] || { label: insight.type, icon: Lightbulb, bgColor: "bg-muted" };
                  const ScopeIcon = scopeConfig.icon;
                  const TypeIcon = typeConfig.icon;

                  return (
                    <Card
                      key={insight.id}
                      className={cn(
                        "glass-card transition-all hover:border-primary/30",
                        !insight.is_read && "border-l-2 border-l-primary"
                      )}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <Badge className={cn("text-xs", scopeConfig.color, "bg-transparent border border-current")}>
                                <ScopeIcon className="h-3 w-3 mr-1" />
                                {scopeConfig.label}
                              </Badge>
                              <Badge variant="secondary" className={cn("text-xs", typeConfig.bgColor)}>
                                <TypeIcon className="h-3 w-3 mr-1" />
                                {typeConfig.label}
                              </Badge>
                              {insight.severity >= 3 && (
                                <Badge variant="destructive" className="text-xs">
                                  Alta Prioridade
                                </Badge>
                              )}
                            </div>

                            <h4 className="font-medium text-foreground mb-1">{insight.title}</h4>
                            <p className="text-sm text-foreground/70">{insight.message}</p>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            {!insight.is_read && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => markReadMutation.mutate(insight.id)}
                                title="Marcar como lido"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-foreground/50 hover:text-destructive"
                              onClick={() => deleteMutation.mutate(insight.id)}
                              title="Remover insight"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
