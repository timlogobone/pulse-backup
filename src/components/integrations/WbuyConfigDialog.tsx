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
import { CalendarIcon, Info, Loader2, Eye, EyeOff, Clock, ListOrdered } from "lucide-react";
import { format, differenceInDays, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useIntegrations, AccountIntegration } from "@/hooks/useIntegrations";
import { toast } from "sonner";
import { useApp } from "@/contexts/AppContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface WbuyConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integration?: AccountIntegration;
}

export function WbuyConfigDialog({ open, onOpenChange, integration }: WbuyConfigDialogProps) {
  const { upsertIntegration, MAX_SYNC_DAYS, DEFAULT_CHUNK_DAYS, createSyncChunks } = useIntegrations();
  const { currentAccount } = useApp();
  
  const [apiUser, setApiUser] = useState("");
  const [apiPassword, setApiPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  );
  const [revenueSource, setRevenueSource] = useState<"total" | "products">("total");
  const [ordersSource, setOrdersSource] = useState<"paid" | "invoiced">("paid");
  const [incrementalDays, setIncrementalDays] = useState<number>(
    integration?.incremental_sync_days || 3
  );
  const [autoSyncFrequency, setAutoSyncFrequency] = useState<number>(
    integration?.auto_sync_frequency ?? 120
  );
  const [isSaving, setIsSaving] = useState(false);

  // Query to get avg orders per day from historical data
  const { data: historicalStats } = useQuery({
    queryKey: ["wbuy-historical-stats", currentAccount?.id],
    queryFn: async () => {
      if (!currentAccount?.id) return null;
      
      // Get last 30 days of data
      const thirtyDaysAgo = subDays(new Date(), 30).toISOString().split("T")[0];
      
      const { data, error } = await supabase
        .from("kpi_daily")
        .select("orders_paid, orders_invoiced")
        .eq("account_id", currentAccount.id)
        .gte("date", thirtyDaysAgo);
      
      if (error || !data || data.length === 0) return { avgOrdersPerDay: 50 };
      
      const daysWithOrders = data.filter(d => (d.orders_paid || 0) > 0);
      if (daysWithOrders.length === 0) return { avgOrdersPerDay: 50 };
      
      const totalOrders = daysWithOrders.reduce((sum, d) => sum + (d.orders_paid || 0), 0);
      return { avgOrdersPerDay: Math.ceil(totalOrders / daysWithOrders.length) };
    },
    enabled: !!currentAccount?.id && open,
  });

  const avgOrdersPerDay = historicalStats?.avgOrdersPerDay || 50;

  // Calculate sync period info and time estimate
  const syncEstimate = useMemo(() => {
    if (!syncFromDate) return null;
    
    const today = new Date();
    const days = differenceInDays(today, syncFromDate);
    const isOverLimit = days > MAX_SYNC_DAYS;
    
    // Estimate based on avg orders per day
    const totalOrders = avgOrdersPerDay * days;
    const totalPages = Math.ceil(totalOrders / 100); // 100 orders per page
    
    // Time estimate: 
    // - Each page takes ~0.5s
    // - Rate limit pauses: 60s every 90 requests
    const rateLimitCycles = Math.floor(totalPages / 90);
    const estimatedSeconds = (totalPages * 0.5) + (rateLimitCycles * 60);
    const estimatedMinutes = Math.ceil(estimatedSeconds / 60);
    
    // Calculate chunks if over limit
    const chunks = isOverLimit 
      ? createSyncChunks(syncFromDate.toISOString().split("T")[0], today.toISOString().split("T")[0])
      : [];
    
    return { 
      days, 
      isOverLimit, 
      totalOrders,
      totalPages,
      estimatedMinutes,
      chunks: chunks.length,
      avgOrdersPerDay,
    };
  }, [syncFromDate, avgOrdersPerDay, MAX_SYNC_DAYS, createSyncChunks]);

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
      setIncrementalDays(integration.incremental_sync_days || 3);
      setAutoSyncFrequency(integration.auto_sync_frequency ?? 120);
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

      const isNewConnection = !integration;
      
      await upsertIntegration.mutateAsync({
        provider: "wbuy",
        status: "connected",
        credentials,
        settings: {
          revenue_source: revenueSource,
          orders_source: ordersSource,
        },
        sync_from_date: syncFromDate ? format(syncFromDate, "yyyy-MM-dd") : null,
        incremental_sync_days: incrementalDays,
        auto_sync_frequency: autoSyncFrequency,
      });

      if (isNewConnection) {
        toast.success("Wbuy conectada! Clique em 'Iniciar Primeira Sincronização' para importar o histórico.", { duration: 6000 });
      } else {
        toast.success("Configurações da Wbuy salvas com sucesso!");
      }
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
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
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
                      syncEstimate?.isOverLimit && "border-amber-500"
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
              
              {/* Time estimate card */}
              {syncEstimate && (
                <div className={cn(
                  "rounded-lg border p-3 space-y-2 text-sm",
                  syncEstimate.isOverLimit 
                    ? "bg-amber-500/10 border-amber-500/30" 
                    : "bg-muted/50"
                )}>
                  <div className="flex items-center gap-2 font-medium">
                    <Clock className="h-4 w-4" />
                    Estimativa de Sincronização
                  </div>
                  
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>Período:</span>
                    <span className="font-medium text-foreground">{syncEstimate.days} dias</span>
                    
                    <span>Pedidos estimados:</span>
                    <span className="font-medium text-foreground">
                      ~{syncEstimate.totalOrders.toLocaleString("pt-BR")}
                    </span>
                    
                    <span>Tempo estimado:</span>
                    <span className="font-medium text-foreground">
                      ~{syncEstimate.estimatedMinutes} {syncEstimate.estimatedMinutes === 1 ? "minuto" : "minutos"}
                    </span>
                    
                    <span className="text-[10px]">Média diária:</span>
                    <span className="text-[10px]">{syncEstimate.avgOrdersPerDay} pedidos/dia</span>
                  </div>
                  
                  {syncEstimate.isOverLimit && (
                    <Alert variant="destructive" className="bg-amber-500/10 border-amber-500/50 text-amber-700 mt-2">
                      <ListOrdered className="h-4 w-4" />
                      <AlertDescription className="text-xs">
                        <strong>Período longo ({syncEstimate.days} dias)</strong>
                        <br />
                        A sincronização será dividida em <strong>{syncEstimate.chunks} etapas</strong> de {DEFAULT_CHUNK_DAYS} dias, 
                        processadas automaticamente em segundo plano. 
                        Isso evita timeout e garante que todos os dados sejam importados.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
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
              <p className="text-xs text-muted-foreground">
                Quantos dias serão atualizados a cada sync automático.
              </p>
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
                  <SelectItem value="30">A cada 30 minutos</SelectItem>
                  <SelectItem value="60">A cada hora</SelectItem>
                  <SelectItem value="120">A cada 2 horas</SelectItem>
                  <SelectItem value="0">Desabilitado</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {autoSyncFrequency === 0 
                  ? "A sincronização automática está desabilitada."
                  : `O sistema sincronizará automaticamente a cada ${autoSyncFrequency} minutos.`
                }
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
