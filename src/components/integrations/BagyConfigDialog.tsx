import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CalendarIcon, Info, Loader2, Eye, EyeOff } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useIntegrations, AccountIntegration } from "@/hooks/useIntegrations";
import { toast } from "sonner";

interface BagyConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integration?: AccountIntegration;
}

export function BagyConfigDialog({ open, onOpenChange, integration }: BagyConfigDialogProps) {
  const { upsertIntegration } = useIntegrations();

  const [apiToken, setApiToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
  );
  const [revenueSource, setRevenueSource] = useState<"total" | "products">("total");
  const [incrementalDays, setIncrementalDays] = useState<number>(
    integration?.incremental_sync_days || 3
  );
  const [autoSyncFrequency, setAutoSyncFrequency] = useState<number>(
    integration?.auto_sync_frequency ?? 15
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (integration) {
      const creds = integration.credentials || {};
      const settings = integration.settings || {};

      setApiToken(creds.api_token || "");
      setSyncFromDate(integration.sync_from_date ? new Date(integration.sync_from_date) : undefined);
      setRevenueSource((settings.revenue_source as "total" | "products") || "total");
      setIncrementalDays(integration.incremental_sync_days || 3);
      setAutoSyncFrequency(integration.auto_sync_frequency ?? 15);
    }
  }, [integration]);

  const handleSave = async () => {
    if (!apiToken.trim() && !integration?.credentials?.api_token) {
      toast.error("Token da API é obrigatório");
      return;
    }

    setIsSaving(true);
    try {
      const credentials: Record<string, string> = {};

      if (apiToken.trim()) {
        credentials.api_token = apiToken.trim();
      } else if (integration?.credentials?.api_token) {
        credentials.api_token = integration.credentials.api_token;
      }

      const isNewConnection = !integration;

      await upsertIntegration.mutateAsync({
        provider: "bagy",
        status: "connected",
        credentials,
        settings: {
          revenue_source: revenueSource,
        },
        sync_from_date: syncFromDate ? format(syncFromDate, "yyyy-MM-dd") : null,
        incremental_sync_days: incrementalDays,
        auto_sync_frequency: autoSyncFrequency,
      });

      if (isNewConnection) {
        toast.success("Bagy conectada! Clique em 'Iniciar Primeira Sincronização' para importar o histórico.", { duration: 6000 });
      } else {
        toast.success("Configurações da Bagy salvas com sucesso!");
      }
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving Bagy config:", error);
      toast.error("Erro ao salvar configurações");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configurar Bagy</DialogTitle>
          <DialogDescription>
            Configure o token de acesso e preferências de sincronização da sua loja Bagy.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* API Token */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium">Credenciais da API</h4>

            <div className="space-y-2">
              <Label htmlFor="bagyApiToken">Token de Acesso (Bearer)</Label>
              <div className="relative">
                <Input
                  id="bagyApiToken"
                  type={showToken ? "text" : "password"}
                  value={apiToken}
                  onChange={(e) => setApiToken(e.target.value)}
                  placeholder={integration?.credentials?.api_token ? "••••••••" : "Seu token Bearer da API Bagy"}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={() => setShowToken(!showToken)}
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </div>

          {/* Sync Settings */}
          <div className="space-y-4 pt-2">
            <h4 className="text-sm font-medium">Configurações de Sincronização</h4>

            <div className="space-y-2">
              <Label>Sincronizar desde</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !syncFromDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {syncFromDate ? format(syncFromDate, "PPP", { locale: ptBR }) : "Selecione uma data"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={syncFromDate}
                    onSelect={setSyncFromDate}
                    locale={ptBR}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Metric Preferences */}
          <div className="space-y-4 pt-2">
            <h4 className="text-sm font-medium">Preferências de Métricas</h4>

            <div className="space-y-2">
              <Label>Fonte de Receita</Label>
              <Select value={revenueSource} onValueChange={(v) => setRevenueSource(v as "total" | "products")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="total">Valor Total do Pedido</SelectItem>
                  <SelectItem value="products">Soma dos Produtos (sem frete)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Dias do Sync Incremental</Label>
              <Select
                value={String(incrementalDays)}
                onValueChange={(v) => setIncrementalDays(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Último dia</SelectItem>
                  <SelectItem value="3">Últimos 3 dias</SelectItem>
                  <SelectItem value="5">Últimos 5 dias</SelectItem>
                  <SelectItem value="7">Últimos 7 dias</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Frequência de Atualização Automática</Label>
              <Select
                value={String(autoSyncFrequency)}
                onValueChange={(v) => setAutoSyncFrequency(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">A cada 15 minutos</SelectItem>
                  <SelectItem value="30">A cada 30 minutos</SelectItem>
                  <SelectItem value="60">A cada hora</SelectItem>
                  <SelectItem value="0">Desabilitado</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {autoSyncFrequency === 0
                  ? "A sincronização automática está desabilitada."
                  : `O sistema sincronizará automaticamente a cada ${autoSyncFrequency} minutos.`}
              </p>
            </div>
          </div>

          {/* Help Note */}
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              O token Bearer é fornecido pela Bagy após o processo de parceria e homologação.
              A API utiliza a base <strong>https://api.dooca.store</strong>.
            </AlertDescription>
          </Alert>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar Configurações
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
