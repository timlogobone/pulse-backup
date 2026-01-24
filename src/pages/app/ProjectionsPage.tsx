import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useProjectionSimulator, SavedScenario } from "@/hooks/useProjectionSimulator";
import { Calculator, Save, RotateCcw, Trash2, FolderOpen, Loader2, TrendingUp, DollarSign, Users, ShoppingCart, Target, Percent } from "lucide-react";
import { toast } from "sonner";

export default function ProjectionsPage() {
  const {
    inputs,
    outputs,
    updateInput,
    resetInputs,
    loadScenario,
    scenarios,
    isLoadingScenarios,
    saveScenario,
    isSaving,
    deleteScenario,
    isDeleting,
  } = useProjectionSimulator();

  const [scenarioName, setScenarioName] = useState("");
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [loadDialogOpen, setLoadDialogOpen] = useState(false);

  const handleSave = () => {
    if (!scenarioName.trim()) {
      toast.error("Digite um nome para o cenário");
      return;
    }
    saveScenario(scenarioName, {
      onSuccess: () => {
        toast.success("Cenário salvo com sucesso!");
        setSaveDialogOpen(false);
        setScenarioName("");
      },
      onError: () => toast.error("Erro ao salvar cenário"),
    });
  };

  const handleLoad = (scenario: SavedScenario) => {
    loadScenario(scenario);
    setLoadDialogOpen(false);
    toast.success(`Cenário "${scenario.name}" carregado`);
  };

  const handleDelete = (id: string, name: string) => {
    deleteScenario(id, {
      onSuccess: () => toast.success(`Cenário "${name}" excluído`),
      onError: () => toast.error("Erro ao excluir cenário"),
    });
  };

  const formatCurrency = (value: number) =>
    value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const inputConfigs: Array<{
    key: keyof typeof inputs;
    label: string;
    icon: typeof DollarSign;
    prefix?: string;
    suffix?: string;
    step: number;
  }> = [
    { key: "investimento", label: "Investimento em Mídia", icon: DollarSign, prefix: "R$", step: 100 },
    { key: "cps", label: "CPS (Custo por Sessão)", icon: Target, prefix: "R$", step: 0.1 },
    { key: "conversao", label: "Taxa de Conversão", icon: Percent, suffix: "%", step: 0.1 },
    { key: "ticket", label: "Ticket Médio", icon: ShoppingCart, prefix: "R$", step: 10 },
    { key: "aprovacao", label: "Taxa de Aprovação", icon: Users, suffix: "%", step: 1 },
  ];

  return (
    <AppLayout>
      <PageHeader title="Projeções" description="Simule cenários alterando variáveis">
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={resetInputs}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Resetar
          </Button>
          <Dialog open={loadDialogOpen} onOpenChange={setLoadDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <FolderOpen className="h-4 w-4 mr-2" />
                Carregar
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Carregar Cenário</DialogTitle>
              </DialogHeader>
              {isLoadingScenarios ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : scenarios.length === 0 ? (
                <p className="text-center py-8 text-foreground/60">Nenhum cenário salvo</p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {scenarios.map((scenario) => (
                    <div
                      key={scenario.id}
                      className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
                      onClick={() => handleLoad(scenario)}
                    >
                      <div>
                        <div className="font-medium text-foreground">{scenario.name}</div>
                        <div className="text-xs text-foreground/60">
                          Invest: {formatCurrency(scenario.inputs.investimento)} → Fat: {formatCurrency(scenario.outputs.faturamento)}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(scenario.id, scenario.name);
                        }}
                        disabled={isDeleting}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </DialogContent>
          </Dialog>
          <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Save className="h-4 w-4 mr-2" />
                Salvar
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Salvar Cenário</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Nome do Cenário</Label>
                  <Input
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    placeholder="Ex: Cenário otimista Q1"
                  />
                </div>
                <div className="text-sm text-foreground/60">
                  Invest: {formatCurrency(inputs.investimento)} → Fat: {formatCurrency(outputs.faturamento)} (ROAS {outputs.roas}x)
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSaveDialogOpen(false)}>Cancelar</Button>
                <Button onClick={handleSave} disabled={isSaving}>
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  Salvar
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Inputs Card */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Variáveis de Entrada
            </CardTitle>
            <CardDescription>Ajuste os valores para simular diferentes cenários</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {inputConfigs.map(({ key, label, icon: Icon, prefix, suffix, step }) => (
              <div key={key} className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-foreground/60" />
                  {label}
                </Label>
                <div className="flex items-center gap-2">
                  {prefix && <span className="text-foreground/60">{prefix}</span>}
                  <Input
                    type="number"
                    value={inputs[key]}
                    onChange={(e) => updateInput(key, parseFloat(e.target.value) || 0)}
                    step={step}
                    className="flex-1"
                  />
                  {suffix && <span className="text-foreground/60">{suffix}</span>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Outputs Card */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Resultados Projetados
            </CardTitle>
            <CardDescription>Valores calculados com base nas variáveis de entrada</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                <div className="text-sm text-foreground/70 mb-1">Sessões</div>
                <div className="text-2xl font-bold text-foreground">{outputs.sessoes.toLocaleString("pt-BR")}</div>
                <div className="text-xs text-foreground/60">Investimento ÷ CPS</div>
              </div>

              <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                <div className="text-sm text-foreground/70 mb-1">Pedidos Pagos</div>
                <div className="text-2xl font-bold text-foreground">{outputs.pedidosPagos.toLocaleString("pt-BR")}</div>
                <div className="text-xs text-foreground/60">Sessões × Conversão</div>
              </div>

              <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                <div className="text-sm text-foreground/70 mb-1">Pedidos Aprovados</div>
                <div className="text-2xl font-bold text-foreground">{outputs.pedidosAprovados.toLocaleString("pt-BR")}</div>
                <div className="text-xs text-foreground/60">Pagos × Aprovação</div>
              </div>

              <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                <div className="text-sm text-foreground/70 mb-1">CAC</div>
                <div className="text-2xl font-bold text-foreground">{formatCurrency(outputs.cac)}</div>
                <div className="text-xs text-foreground/60">Custo por aquisição</div>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="p-6 rounded-lg bg-primary/10 border border-primary/20">
                <div className="text-sm text-primary mb-1">Faturamento Projetado</div>
                <div className="text-3xl font-bold text-primary">{formatCurrency(outputs.faturamento)}</div>
                <div className="text-xs text-foreground/60">Aprovados × Ticket</div>
              </div>

              <div className="p-6 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <div className="text-sm text-emerald-600 dark:text-emerald-400 mb-1">ROAS</div>
                <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">{outputs.roas}x</div>
                <div className="text-xs text-foreground/60">Faturamento ÷ Investimento</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
