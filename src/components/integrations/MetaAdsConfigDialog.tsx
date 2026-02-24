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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { AccountIntegration, useIntegrations, MetaAdAccount, MetaAdAccountActive } from "@/hooks/useIntegrations";
import { useApp } from "@/contexts/AppContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SyncPeriodSelector } from "./SyncPeriodSelector";
import { Loader2, CheckCircle2, XCircle, Instagram, X, Plus, RefreshCw, Search } from "lucide-react";

interface InstagramTestResult {
  success: boolean;
  error?: string;
  details?: string;
  profile?: {
    id: string;
    username: string;
    name: string;
    profilePictureUrl?: string;
    followersCount?: number;
    followsCount?: number;
    mediaCount?: number;
  };
}

interface MetaAdsConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integration?: AccountIntegration;
}

// Helper to get active ad accounts from settings (with backward compat)
function getActiveAdAccounts(settings?: Record<string, any>): MetaAdAccountActive[] {
  if (!settings) return [];
  if (settings.ad_accounts && Array.isArray(settings.ad_accounts)) {
    return settings.ad_accounts;
  }
  if (settings.ad_account_id) {
    return [{ id: settings.ad_account_id, name: settings.ad_account_name || settings.ad_account_id, is_active: true }];
  }
  return [];
}

export function MetaAdsConfigDialog({ 
  open, 
  onOpenChange, 
  integration 
}: MetaAdsConfigDialogProps) {
  const { upsertIntegration } = useIntegrations();
  const { currentAccount } = useApp();
  
  const [availableAccounts, setAvailableAccounts] = useState<MetaAdAccount[]>(
    integration?.settings?.available_accounts || []
  );
  const [accountSearch, setAccountSearch] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const [adAccounts, setAdAccounts] = useState<MetaAdAccountActive[]>([]);
  const [manualAccountId, setManualAccountId] = useState("");
  const [manualAccountName, setManualAccountName] = useState("");
  const [instagramBusinessId, setInstagramBusinessId] = useState(
    integration?.settings?.instagram_business_id || ""
  );
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    integration?.sync_from_date ? new Date(integration.sync_from_date) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  );
  const [incrementalDays, setIncrementalDays] = useState<number>(
    integration?.incremental_sync_days || 3
  );
  const [autoSyncFrequency, setAutoSyncFrequency] = useState<number>(
    integration?.auto_sync_frequency ?? 120
  );
  
  const [instagramTestResult, setInstagramTestResult] = useState<InstagramTestResult | null>(null);
  const [isTestingInstagram, setIsTestingInstagram] = useState(false);

  // Update local state when integration changes
  useEffect(() => {
    if (integration) {
      setAdAccounts(getActiveAdAccounts(integration.settings));
      setAvailableAccounts(integration.settings?.available_accounts || []);
      if (integration.settings?.instagram_business_id) {
        setInstagramBusinessId(integration.settings.instagram_business_id);
      }
      if (integration.sync_from_date) {
        setSyncFromDate(new Date(integration.sync_from_date));
      }
      if (integration.incremental_sync_days) {
        setIncrementalDays(integration.incremental_sync_days);
      }
      if (integration.auto_sync_frequency !== undefined) {
        setAutoSyncFrequency(integration.auto_sync_frequency);
      }
    }
  }, [integration]);

  useEffect(() => {
    setInstagramTestResult(null);
  }, [instagramBusinessId]);

  // Filter available accounts by search
  const filteredAccounts = useMemo(() => {
    if (!accountSearch.trim()) return availableAccounts;
    const q = accountSearch.toLowerCase();
    return availableAccounts.filter(a => 
      a.name.toLowerCase().includes(q) || a.id.toLowerCase().includes(q)
    );
  }, [availableAccounts, accountSearch]);

  // Refresh ad accounts from Meta API
  const handleRefreshAccounts = async () => {
    if (!currentAccount?.id) return;
    setIsRefreshing(true);
    try {
      const { data, error } = await supabase.functions.invoke("refresh-meta-ad-accounts", {
        body: { accountId: currentAccount.id },
      });
      if (error) throw error;
      if (data?.accounts) {
        setAvailableAccounts(data.accounts);
        toast.success(`${data.count} contas encontradas`);
      }
    } catch (err: any) {
      toast.error("Erro ao atualizar contas: " + (err?.message || "Erro desconhecido"));
    } finally {
      setIsRefreshing(false);
    }
  };

  const toggleAvailableAccount = (account: MetaAdAccount) => {
    setAdAccounts(prev => {
      const exists = prev.find(a => a.id === account.id);
      if (exists) {
        return prev.filter(a => a.id !== account.id);
      }
      return [...prev, { id: account.id, name: account.name, is_active: true }];
    });
  };

  const handleAddManualAccount = () => {
    const id = manualAccountId.trim().replace(/^act_/, "");
    if (!id) return;
    if (adAccounts.find(a => a.id === id)) {
      toast.error("Esta conta já foi adicionada");
      return;
    }
    setAdAccounts(prev => [...prev, { id, name: manualAccountName.trim() || id, is_active: true }]);
    setManualAccountId("");
    setManualAccountName("");
  };

  const removeAccount = (id: string) => {
    setAdAccounts(prev => prev.filter(a => a.id !== id));
  };

  const handleTestInstagramConnection = async () => {
    if (!instagramBusinessId || !currentAccount?.id) {
      toast.error("Insira um Instagram Business ID");
      return;
    }
    setIsTestingInstagram(true);
    setInstagramTestResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("test-instagram-connection", {
        body: { accountId: currentAccount.id, instagramBusinessId },
      });
      if (error) {
        setInstagramTestResult({ success: false, error: "Erro ao testar conexão", details: error.message });
      } else {
        setInstagramTestResult(data as InstagramTestResult);
        if (data.success) toast.success(`Instagram conectado: @${data.profile?.username}`);
      }
    } catch {
      setInstagramTestResult({ success: false, error: "Erro de conexão", details: "Não foi possível conectar ao servidor" });
    } finally {
      setIsTestingInstagram(false);
    }
  };

  const handleSave = async () => {
    // Auto-add pending manual account before saving
    let finalAccounts = [...adAccounts];
    const pendingId = manualAccountId.trim().replace(/^act_/, "");
    if (pendingId && !finalAccounts.find(a => a.id === pendingId)) {
      finalAccounts.push({ id: pendingId, name: manualAccountName.trim() || pendingId, is_active: true });
      setAdAccounts(finalAccounts);
      setManualAccountId("");
      setManualAccountName("");
    }

    if (finalAccounts.length === 0) {
      toast.error("Selecione ou adicione ao menos uma conta de anúncios");
      return;
    }
    try {
      const isNewConnection = !integration?.settings?.ad_account_id && !integration?.settings?.ad_accounts;
      const instagramUsername = instagramTestResult?.success 
        ? instagramTestResult.profile?.username 
        : integration?.settings?.instagram_username;
      const firstAccount = finalAccounts[0];

      await upsertIntegration.mutateAsync({
        provider: "meta_ads",
        settings: {
          ad_accounts: finalAccounts,
          ad_account_id: firstAccount.id,
          ad_account_name: firstAccount.name,
          available_accounts: availableAccounts,
          instagram_business_id: instagramBusinessId || undefined,
          instagram_username: instagramBusinessId ? instagramUsername : undefined,
        },
        sync_from_date: syncFromDate?.toISOString().split("T")[0] || null,
        incremental_sync_days: incrementalDays,
        auto_sync_frequency: autoSyncFrequency,
      });
      
      if (isNewConnection) {
        toast.success("Meta Ads conectado! Clique em 'Iniciar Primeira Sincronização' para importar o histórico.", { duration: 6000 });
      } else {
        toast.success("Configurações salvas");
      }
      onOpenChange(false);
    } catch {
      // Error handled by mutation
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configurar Meta Ads</DialogTitle>
          <DialogDescription>
            Configure a conexão com suas contas do Meta Ads (Facebook/Instagram).
            Você pode selecionar múltiplas contas de anúncio.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {/* Selected Ad Accounts */}
          <div className="space-y-2">
            <Label>Contas de Anúncio Ativas</Label>
            {adAccounts.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {adAccounts.map(account => (
                  <Badge key={account.id} variant="secondary" className="gap-1 pr-1">
                    {account.name} ({account.id})
                    <button
                      type="button"
                      onClick={() => removeAccount(account.id)}
                      className="ml-1 rounded-full hover:bg-muted p-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma conta selecionada</p>
            )}
          </div>

          {/* Available Accounts from OAuth */}
          {availableAccounts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Contas Disponíveis</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRefreshAccounts}
                  disabled={isRefreshing}
                  className="h-7 text-xs gap-1"
                >
                  <RefreshCw className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`} />
                  Atualizar lista
                </Button>
              </div>
              {/* Search filter */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Buscar conta por nome ou ID..."
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                  className="pl-8 h-8 text-sm"
                />
              </div>
              <div className="border rounded-md divide-y max-h-48 overflow-y-auto">
                {filteredAccounts.length > 0 ? filteredAccounts.map(account => {
                  const isSelected = adAccounts.some(a => a.id === account.id);
                  return (
                    <label
                      key={account.id}
                      className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/50"
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleAvailableAccount(account)}
                      />
                      <div className="text-sm">
                        <span className="font-medium">{account.name}</span>
                        <span className="text-muted-foreground ml-1">({account.id})</span>
                      </div>
                    </label>
                  );
                }) : (
                  <p className="text-sm text-muted-foreground px-3 py-2">
                    Nenhuma conta encontrada para "{accountSearch}"
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Show refresh button even if no accounts yet */}
          {availableAccounts.length === 0 && integration?.status === "connected" && (
            <div className="space-y-2">
              <Label>Contas Disponíveis</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefreshAccounts}
                disabled={isRefreshing}
                className="w-full gap-2"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                {isRefreshing ? "Buscando contas..." : "Carregar contas do Facebook"}
              </Button>
            </div>
          )}

          {/* Manual Account Input */}
          <div className="space-y-2">
            <Label>Adicionar Conta Manualmente</Label>
            <div className="flex gap-2">
              <Input
                placeholder="ID (ex: 123456789)"
                value={manualAccountId}
                onChange={(e) => setManualAccountId(e.target.value)}
                className="flex-1"
              />
              <Input
                placeholder="Nome (opcional)"
                value={manualAccountName}
                onChange={(e) => setManualAccountName(e.target.value)}
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleAddManualAccount}
                disabled={!manualAccountId.trim()}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Use para adicionar contas que não aparecem na lista acima.
            </p>
          </div>

          {/* Instagram Business ID */}
          <div className="space-y-2">
            <Label htmlFor="instagram-business-id">Instagram Business ID (opcional)</Label>
            <div className="flex gap-2">
              <Input
                id="instagram-business-id"
                placeholder="Ex: 17841400000000000"
                value={instagramBusinessId}
                onChange={(e) => setInstagramBusinessId(e.target.value)}
                className="flex-1"
              />
              <Button 
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestInstagramConnection}
                disabled={!instagramBusinessId || isTestingInstagram}
                className="shrink-0"
              >
                {isTestingInstagram ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Instagram className="h-4 w-4" />
                )}
                <span className="ml-1 hidden sm:inline">Testar</span>
              </Button>
            </div>
            
            {instagramTestResult && (
              <div className={`p-2 rounded-md text-xs ${
                instagramTestResult.success 
                  ? "bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900" 
                  : "bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900"
              }`}>
                {instagramTestResult.success ? (
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-green-800 dark:text-green-300">
                        @{instagramTestResult.profile?.username}
                      </p>
                      <p className="text-green-700 dark:text-green-400">
                        {instagramTestResult.profile?.name} • {instagramTestResult.profile?.followersCount?.toLocaleString()} seguidores
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-red-800 dark:text-red-300">
                        {instagramTestResult.error}
                      </p>
                      {instagramTestResult.details && (
                        <p className="text-red-700 dark:text-red-400">
                          {instagramTestResult.details}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            
            <p className="text-xs text-muted-foreground">
              Necessário para sincronizar dados do Instagram (Social Consulting). 
              Encontre o ID em Configurações do Instagram Business → Sobre esta conta.
            </p>
          </div>

          <SyncPeriodSelector
            syncFromDate={syncFromDate}
            onSyncFromDateChange={setSyncFromDate}
            maxMonths={13}
          />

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

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={upsertIntegration.isPending}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
