import React, { useState, useEffect, useMemo } from "react";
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
import { CalendarIcon, Info, Loader2, Eye, EyeOff, AlertTriangle } from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useIntegrations, AccountIntegration } from "@/hooks/useIntegrations";
import { toast } from "sonner";

const MAX_SYNC_DAYS = 30;

interface WbuyConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integration?: AccountIntegration;
}

export function WbuyConfigDialog({ open, onOpenChange, integration }: WbuyConfigDialogProps) {
  const { upsertIntegration } = useIntegrations();
  
  const [apiUser, setApiUser] = useState("");
  const [apiPassword, setApiPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  );
  const [revenueSource, setRevenueSource] = useState<"total" | "products">("total");
  const [ordersSource, setOrdersSource] = useState<"paid" | "invoiced">("paid");
  const [isSaving, setIsSaving] = useState(false);

  // Calculate sync period warning
  const syncPeriodInfo = useMemo(() => {
    if (!syncFromDate) return null;
    const today = new Date();
    const days = differenceInDays(today, syncFromDate);
    const isOverLimit = days > MAX_SYNC_DAYS;
    return { days, isOverLimit };
  }, [syncFromDate]);

  // Load existing settings
  useEffect(() => {
    if (integration) {
      const creds = integration.credentials || {};
      const settings = integration.settings || {};
      
      setApiUser(creds.api_user || "");
      setApiPassword(creds.api_password || "");
      setSyncFromDate(integration.sync_from_date ? new Date(integration.sync_from_date) : undefined);
      setRevenueSource((settings.revenue_source as "total" | "products") || "total");
      setOrdersSource((settings.orders_source as "paid" | "invoiced") || "paid");
    }
  }, [integration]);

  const handleSave = async () => {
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
      
      // Only update password if provided
      if (apiPassword.trim()) {
        credentials.api_password = apiPassword.trim();
      } else if (integration?.credentials?.api_password) {
        credentials.api_password = integration.credentials.api_password;
      }

      await upsertIntegration.mutateAsync({
        provider: "wbuy",
        status: "connected",
        credentials,
        settings: {
          revenue_source: revenueSource,
          orders_source: ordersSource,
        },
        sync_from_date: syncFromDate ? format(syncFromDate, "yyyy-MM-dd") : null,
      });

      toast.success("Configurações da Wbuy salvas com sucesso!");
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving Wbuy config:", error);
      toast.error("Erro ao salvar configurações");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Configurar Wbuy</DialogTitle>
          <DialogDescription>
            Configure as credenciais e preferências de sincronização da sua loja Wbuy.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* API Credentials */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium">Credenciais da API</h4>
            
            <div className="space-y-2">
              <Label htmlFor="apiUser">Usuário da API</Label>
              <Input
                id="apiUser"
                value={apiUser}
                onChange={(e) => setApiUser(e.target.value)}
                placeholder="Seu usuário da API Wbuy"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="apiPassword">Senha da API</Label>
              <div className="relative">
                <Input
                  id="apiPassword"
                  type={showPassword ? "text" : "password"}
                  value={apiPassword}
                  onChange={(e) => setApiPassword(e.target.value)}
                  placeholder={integration?.credentials?.api_password ? "••••••••" : "Sua senha da API Wbuy"}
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
                      !syncFromDate && "text-muted-foreground",
                      syncPeriodInfo?.isOverLimit && "border-amber-500"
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
              
              {/* Period warning */}
              {syncPeriodInfo && (
                <div className="text-xs text-muted-foreground">
                  Período: {syncPeriodInfo.days} dias
                </div>
              )}
              
              {syncPeriodInfo?.isOverLimit && (
                <Alert variant="destructive" className="bg-amber-500/10 border-amber-500/50 text-amber-700">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    <strong>Período longo detectado ({syncPeriodInfo.days} dias)</strong>
                    <br />
                    A sincronização manual é limitada a {MAX_SYNC_DAYS} dias para evitar timeout.
                    Para períodos maiores, recomendamos sincronizar em etapas menores.
                  </AlertDescription>
                </Alert>
              )}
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
              <p className="text-xs text-muted-foreground">
                Define qual valor será usado como receita na planilha diária.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Fonte de Pedidos</Label>
              <Select value={ordersSource} onValueChange={(v) => setOrdersSource(v as "paid" | "invoiced")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="paid">Pedidos Pagos</SelectItem>
                  <SelectItem value="invoiced">Pedidos Faturados</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Define qual status de pedido será contabilizado.
              </p>
            </div>
          </div>

          {/* Help Note */}
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              O usuário e senha da API estão no painel Wbuy em{" "}
              <strong>Plataforma → API e webhooks → Integração REST API</strong>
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
