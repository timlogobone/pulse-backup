import React, { useEffect, useState } from "react";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Loader2, Plus, Pencil, Building2, Users, ShoppingCart } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/constants";

interface Plan {
  id: string;
  name: string;
  price_monthly: number | null;
  is_active: boolean | null;
  features: Record<string, boolean>;
  limits: Record<string, number>;
  created_at: string | null;
}

const FEATURE_LABELS: Record<string, string> = {
  daily: "Painel Diário",
  month: "Resumo Mensal",
  year: "Resumo Anual",
  orders: "Pedidos",
  products: "Produtos",
  customers: "Clientes / RFV",
  creative_radar: "Radar de Criativos",
  regional_ads: "Ads Regionais",
  cohort: "Cohort",
  retention: "Retenção",
  planning: "Planejamento",
  forecast: "Forecast",
  projections: "Projeções",
  insights: "Insights IA",
  correlations: "Correlações",
  social: "Social Consulting",
  fees: "Taxas",
  tasks: "Tarefas",
};

const LIMIT_LABELS: Record<string, { label: string; icon: React.ReactNode }> = {
  max_accounts: { label: "Max Contas", icon: <Building2 className="h-4 w-4" /> },
  max_members: { label: "Max Membros", icon: <Users className="h-4 w-4" /> },
  max_orders: { label: "Max Pedidos/mês", icon: <ShoppingCart className="h-4 w-4" /> },
};

export default function SuperAdminPlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editPlan, setEditPlan] = useState<Plan | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newPlanName, setNewPlanName] = useState("");
  const [newPlanPrice, setNewPlanPrice] = useState("");
  const [orgsPerPlan, setOrgsPerPlan] = useState<Record<string, number>>({});

  const fetchPlans = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("plans")
        .select("*")
        .order("price_monthly", { ascending: true });
      if (error) throw error;
      setPlans((data || []).map((p: any) => ({
        ...p,
        features: (p.features || {}) as Record<string, boolean>,
        limits: (p.limits || {}) as Record<string, number>,
      })));

      // Count orgs per plan
      const { data: orgs } = await supabase
        .from("organizations")
        .select("plan_id");
      const counts: Record<string, number> = {};
      (orgs || []).forEach((o: any) => {
        if (o.plan_id) counts[o.plan_id] = (counts[o.plan_id] || 0) + 1;
      });
      setOrgsPerPlan(counts);
    } catch (error) {
      console.error("Error fetching plans:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchPlans(); }, []);

  const handleToggleActive = async (plan: Plan) => {
    const { error } = await supabase
      .from("plans")
      .update({ is_active: !plan.is_active })
      .eq("id", plan.id);
    if (error) {
      toast.error("Erro ao atualizar plano");
    } else {
      toast.success(`Plano ${!plan.is_active ? "ativado" : "desativado"}`);
      fetchPlans();
    }
  };

  const handleToggleFeature = (featureKey: string) => {
    if (!editPlan) return;
    setEditPlan({
      ...editPlan,
      features: { ...editPlan.features, [featureKey]: !editPlan.features[featureKey] },
    });
  };

  const handleLimitChange = (limitKey: string, value: string) => {
    if (!editPlan) return;
    setEditPlan({
      ...editPlan,
      limits: { ...editPlan.limits, [limitKey]: parseInt(value) || 0 },
    });
  };

  const handleSaveEdit = async () => {
    if (!editPlan) return;
    const { error } = await supabase
      .from("plans")
      .update({
        features: editPlan.features as any,
        limits: editPlan.limits as any,
        price_monthly: editPlan.price_monthly,
        name: editPlan.name,
      })
      .eq("id", editPlan.id);
    if (error) {
      toast.error("Erro ao salvar plano");
    } else {
      toast.success("Plano atualizado");
      setEditPlan(null);
      fetchPlans();
    }
  };

  const handleCreatePlan = async () => {
    if (!newPlanName.trim()) return;
    const allFeatures: Record<string, boolean> = {};
    Object.keys(FEATURE_LABELS).forEach(k => allFeatures[k] = false);
    
    const { error } = await supabase.from("plans").insert({
      name: newPlanName.trim(),
      price_monthly: parseFloat(newPlanPrice) || 0,
      features: allFeatures as any,
      limits: { max_accounts: 1, max_members: 2, max_orders: 5000 } as any,
    });
    if (error) {
      toast.error("Erro ao criar plano");
    } else {
      toast.success("Plano criado");
      setIsCreateOpen(false);
      setNewPlanName("");
      setNewPlanPrice("");
      fetchPlans();
    }
  };

  const formatPrice = (price: number | null) => {
    if (price === null || price === 0) return "Grátis";
    return formatCurrency(price);
  };

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Planos</h1>
            <p className="text-muted-foreground">Gerencie os planos de assinatura</p>
          </div>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Plano
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            {/* Plan cards */}
            <div className="grid gap-4 md:grid-cols-3">
              {plans.map((plan) => (
                <Card key={plan.id} className={!plan.is_active ? "opacity-60" : ""}>
                  <CardHeader className="flex flex-row items-start justify-between pb-2">
                    <div>
                      <CardTitle className="text-lg">{plan.name}</CardTitle>
                      <p className="text-2xl font-bold mt-1">{formatPrice(plan.price_monthly)}</p>
                      {plan.price_monthly ? <p className="text-xs text-muted-foreground">/mês</p> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={plan.is_active ? "bg-green-500/10 text-green-500 border-green-500/30" : "bg-red-500/10 text-red-500 border-red-500/30"}>
                        {plan.is_active ? "Ativo" : "Inativo"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="text-sm text-muted-foreground">
                      {orgsPerPlan[plan.id] || 0} organizações vinculadas
                    </div>
                    
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase">Limites</p>
                      {Object.entries(LIMIT_LABELS).map(([key, { label }]) => (
                        <div key={key} className="flex justify-between text-sm">
                          <span>{label}</span>
                          <span className="font-mono">
                            {plan.limits[key] === -1 ? "∞" : (plan.limits[key] ?? "—")}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase">
                        Funcionalidades ({Object.values(plan.features).filter(Boolean).length}/{Object.keys(FEATURE_LABELS).length})
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditPlan(plan)}>
                        <Pencil className="h-3 w-3 mr-1" />
                        Editar
                      </Button>
                      <Button
                        variant={plan.is_active ? "destructive" : "default"}
                        size="sm"
                        onClick={() => handleToggleActive(plan)}
                      >
                        {plan.is_active ? "Desativar" : "Ativar"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}

        {/* Edit Plan Sheet */}
        <Sheet open={!!editPlan} onOpenChange={(open) => !open && setEditPlan(null)}>
          <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Editar Plano: {editPlan?.name}</SheetTitle>
              <SheetDescription>Configure funcionalidades e limites</SheetDescription>
            </SheetHeader>
            {editPlan && (
              <div className="space-y-6 mt-6">
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <Label>Nome</Label>
                    <Input
                      value={editPlan.name}
                      onChange={(e) => setEditPlan({ ...editPlan, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Preço mensal (R$)</Label>
                    <Input
                      type="number"
                      value={editPlan.price_monthly ?? 0}
                      onChange={(e) => setEditPlan({ ...editPlan, price_monthly: parseFloat(e.target.value) || 0 })}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="font-semibold text-sm uppercase text-muted-foreground">Limites</h4>
                  {Object.entries(LIMIT_LABELS).map(([key, { label, icon }]) => (
                    <div key={key} className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2 text-sm">
                        {icon}
                        <span>{label}</span>
                      </div>
                      <Input
                        className="w-24 text-right"
                        type="number"
                        value={editPlan.limits[key] ?? 0}
                        onChange={(e) => handleLimitChange(key, e.target.value)}
                      />
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground">Use -1 para ilimitado</p>
                </div>

                <div className="space-y-3">
                  <h4 className="font-semibold text-sm uppercase text-muted-foreground">Funcionalidades</h4>
                  {Object.entries(FEATURE_LABELS).map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between">
                      <span className="text-sm">{label}</span>
                      <Switch
                        checked={editPlan.features[key] ?? false}
                        onCheckedChange={() => handleToggleFeature(key)}
                      />
                    </div>
                  ))}
                </div>

                <Button onClick={handleSaveEdit} className="w-full">
                  Salvar Alterações
                </Button>
              </div>
            )}
          </SheetContent>
        </Sheet>

        {/* Create Plan Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Novo Plano</DialogTitle>
              <DialogDescription>Crie um novo plano de assinatura</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nome do Plano</Label>
                <Input
                  placeholder="Ex: Enterprise"
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Preço mensal (R$)</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={newPlanPrice}
                  onChange={(e) => setNewPlanPrice(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreatePlan} disabled={!newPlanName.trim()}>Criar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </SuperAdminLayout>
  );
}
