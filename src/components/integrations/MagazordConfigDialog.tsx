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

interface MagazordConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integration?: AccountIntegration;
}

export function MagazordConfigDialog({ open, onOpenChange, integration }: MagazordConfigDialogProps) {
  const { upsertIntegration } = useIntegrations();

  const [storeUrl, setStoreUrl] = useState("");
  const [apiUser, setApiUser] = useState("");
  const [apiPassword, setApiPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [lojaId, setLojaId] = useState("");
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
  );
  const [revenueSource, setRevenueSource] = useState<"total" | "products">("total");
  const [ordersSource, setOrdersSource] = useState<"paid" | "invoiced">("paid");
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

      setStoreUrl(settings.store_url || "");
      setLojaId(settings.loja_id || "");
      setApiUser(creds.api_user || "");
      setApiPassword(creds.api_password || "");
      setSyncFromDate(integration.sync_from_date ? new Date(integration.sync_from_date) : undefined);
      setRevenueSource((settings.revenue_source as "total" | "products") || "total");
      setOrdersSource((settings.orders_source as "paid" | "invoiced") || "paid");
      setIncrementalDays(integration.incremental_sync_days || 3);
      setAutoSyncFrequency(integration.auto_sync_frequency ?? 15);
    }
  }, [integration]);

  const handleSave = async () => {
    if (!storeUrl.trim()) {
      toast.error("URL da loja é obrigatória");
      return;
    }
    if (!apiUser.trim()) {
      toast.error("Usuário da API é obrigatório");
      return;
    }
    if (!apiPassword.trim() && !integration?.credentials?.api_password) {
      toast.error("Senha da API é obrigatória");
      return;
    }

    setIsSaving(true);
    try {
      const credentials: Record<string, string> = {
        api_user: apiUser.trim(),
      };

      if (apiPassword.trim()) {
        credentials.api_password = apiPassword.trim();
      } else if (integration?.credentials?.api_password) {
        credentials.api_password = integration.credentials.api_password;
      }

      const isNewConnection = !integration;

      // Normalize store URL
      let normalizedUrl = storeUrl.trim().replace(/\/+$/, "");
      if (!normalizedUrl.startsWith("http")) {
        normalizedUrl = `https://${normalizedUrl}`;
      }

      await upsertIntegration.mutateAsync({
        provider: "magazord",
        status: "connected",
        credentials,
        settings: {
          store_url: normalizedUrl,
          loja_id: lojaId.trim() || undefined,
          revenue_source: revenueSource,
          orders_source: ordersSource,
        },
        sync_from_date: syncFromDate ? format(syncFromDate, "yyyy-MM-dd") : null,
        incremental_sync_days: incrementalDays,
        auto_sync_frequency: autoSyncFrequency,
      });

      if (isNewConnection) {
        toast.success("Magazord conectada! Clique em 'Iniciar Primeira Sincronização' para importar o histórico.", { duration: 6000 });
      } else {
        toast.success("Configurações da Magazord salvas com sucesso!");
      }
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving Magazord config:", error);
      toast.error("Erro ao salvar configurações");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configurar Magazord</DialogTitle>
          <DialogDescription>
            Configure as credenciais e preferências de sincronização da sua loja Magazord.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Store URL */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium">Conexão</h4>

            <div className="space-y-2">
              <Label htmlFor="storeUrl">URL da Loja (API)</Label>
              <Input
                id="storeUrl"
                value={storeUrl}
                onChange={(e) => setStoreUrl(e.target.value)}
                placeholder="https://sualoja.magazord.com.br/api"
              />
              <p className="text-xs text-muted-foreground">
                Exemplo: https://sualoja.magazord.com.br/api
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="lojaId">ID da Loja (opcional)</Label>
              <Input
                id="lojaId"
                value={lojaId}
                onChange={(e) => setLojaId(e.target.value)}
                placeholder="Ex: 1"
              />
            </div>
          </div>

          {/* API Credentials */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium">Credenciais da API</h4>

            <div className="space-y-2">
              <Label htmlFor="mgzApiUser">Usuário da API</Label>
              <Input
                id="mgzApiUser"
                value={apiUser}
                onChange={(e) => setApiUser(e.target.value)}
                placeholder="Seu usuário da API Magazord"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="mgzApiPassword">Senha da API</Label>
              <div className="relative">
                <Input
                  id="mgzApiPassword"
                  type={showPassword ? "text" : "password"}
                  value={apiPassword}
                  onChange={(e) => setApiPassword(e.target.value)}
                  placeholder={integration?.credentials?.api_password ? "••••••••" : "Sua senha da API Magazord"}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
              <Label>Fonte de Pedidos</Label>
              <Select value={ordersSource} onValueChange={(v) => setOrdersSource(v as "paid" | "invoiced")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="paid">Pedidos Pagos</SelectItem>
                  <SelectItem value="invoiced">Pedidos Faturados (NF emitida)</SelectItem>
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
              As credenciais da API são fornecidas pelo suporte da Magazord. A autenticação usa Basic Auth (usuário e senha).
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
