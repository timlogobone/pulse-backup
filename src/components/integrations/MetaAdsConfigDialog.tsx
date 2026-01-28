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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AccountIntegration, useIntegrations, MetaAdAccount } from "@/hooks/useIntegrations";
import { useApp } from "@/contexts/AppContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SyncPeriodSelector } from "./SyncPeriodSelector";
import { Loader2, CheckCircle2, XCircle, Instagram } from "lucide-react";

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

export function MetaAdsConfigDialog({ 
  open, 
  onOpenChange, 
  integration 
}: MetaAdsConfigDialogProps) {
  const { upsertIntegration } = useIntegrations();
  const { currentAccount } = useApp();
  
  const availableAccounts: MetaAdAccount[] = integration?.settings?.available_accounts || [];
  const hasAvailableAccounts = availableAccounts.length > 0;
  
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    integration?.settings?.ad_account_id || ""
  );
  const [manualAccountId, setManualAccountId] = useState("");
  const [adAccountName, setAdAccountName] = useState(integration?.settings?.ad_account_name || "");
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
    integration?.auto_sync_frequency ?? 15
  );
  const [useManualInput, setUseManualInput] = useState(false);
  
  // Instagram test connection state
  const [instagramTestResult, setInstagramTestResult] = useState<InstagramTestResult | null>(null);
  const [isTestingInstagram, setIsTestingInstagram] = useState(false);

  // Update local state when integration changes
  useEffect(() => {
    if (integration?.settings?.ad_account_id) {
      setSelectedAccountId(integration.settings.ad_account_id);
    }
    if (integration?.settings?.ad_account_name) {
      setAdAccountName(integration.settings.ad_account_name);
    }
    if (integration?.settings?.instagram_business_id) {
      setInstagramBusinessId(integration.settings.instagram_business_id);
    }
    if (integration?.sync_from_date) {
      setSyncFromDate(new Date(integration.sync_from_date));
    }
    if (integration?.incremental_sync_days) {
      setIncrementalDays(integration.incremental_sync_days);
    }
    if (integration?.auto_sync_frequency !== undefined) {
      setAutoSyncFrequency(integration.auto_sync_frequency);
    }
  }, [integration]);

  // Clear test result when ID changes
  useEffect(() => {
    setInstagramTestResult(null);
  }, [instagramBusinessId]);

  // Test Instagram connection
  const handleTestInstagramConnection = async () => {
    if (!instagramBusinessId || !currentAccount?.id) {
      toast.error("Insira um Instagram Business ID");
      return;
    }

    setIsTestingInstagram(true);
    setInstagramTestResult(null);

    try {
      const { data, error } = await supabase.functions.invoke("test-instagram-connection", {
        body: {
          accountId: currentAccount.id,
          instagramBusinessId: instagramBusinessId,
        },
      });

      if (error) {
        setInstagramTestResult({
          success: false,
          error: "Erro ao testar conexão",
          details: error.message,
        });
      } else {
        setInstagramTestResult(data as InstagramTestResult);
        if (data.success) {
          toast.success(`Instagram conectado: @${data.profile?.username}`);
        }
      }
    } catch (err) {
      setInstagramTestResult({
        success: false,
        error: "Erro de conexão",
        details: "Não foi possível conectar ao servidor",
      });
    } finally {
      setIsTestingInstagram(false);
    }
  };

  // When selecting from dropdown, auto-fill the name
  const handleAccountSelect = (accountId: string) => {
    setSelectedAccountId(accountId);
    const account = availableAccounts.find(a => a.id === accountId);
    if (account) {
      setAdAccountName(account.name);
    }
  };

  const handleSave = async () => {
    const finalAccountId = useManualInput ? manualAccountId : selectedAccountId;
    
    if (!finalAccountId) {
      toast.error("Selecione ou insira um Ad Account ID");
      return;
    }

    try {
      const isNewConnection = !integration?.settings?.ad_account_id;
      
      // Include instagram_username if test was successful
      const instagramUsername = instagramTestResult?.success 
        ? instagramTestResult.profile?.username 
        : integration?.settings?.instagram_username;
      
      await upsertIntegration.mutateAsync({
        provider: "meta_ads",
        settings: {
          ad_account_id: finalAccountId.startsWith("act_") ? finalAccountId : finalAccountId,
          ad_account_name: adAccountName,
          available_accounts: availableAccounts, // preserve existing accounts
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
    } catch (error) {
      // Error handled by mutation
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configurar Meta Ads</DialogTitle>
          <DialogDescription>
            Configure a conexão com sua conta do Meta Ads (Facebook/Instagram)
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {/* Ad Account Selection */}
          {hasAvailableAccounts && !useManualInput ? (
            <div className="space-y-2">
              <Label>Conta de Anúncios</Label>
              <Select value={selectedAccountId} onValueChange={handleAccountSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma conta de anúncios" />
                </SelectTrigger>
                <SelectContent>
                  {availableAccounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.name} ({account.id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-foreground underline"
                onClick={() => setUseManualInput(true)}
              >
                Inserir ID manualmente
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="ad-account-id">Ad Account ID</Label>
              <Input
                id="ad-account-id"
                placeholder="act_123456789 ou 123456789"
                value={useManualInput ? manualAccountId : selectedAccountId}
                onChange={(e) => {
                  if (useManualInput) {
                    setManualAccountId(e.target.value);
                  } else {
                    setSelectedAccountId(e.target.value);
                  }
                }}
              />
              <p className="text-xs text-muted-foreground">
                Encontre o Ad Account ID no Gerenciador de Anúncios → Configurações da Conta
              </p>
              {hasAvailableAccounts && useManualInput && (
                <button
                  type="button"
                  className="text-xs text-muted-foreground hover:text-foreground underline"
                  onClick={() => setUseManualInput(false)}
                >
                  Selecionar da lista
                </button>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="ad-account-name">Nome da Conta (opcional)</Label>
            <Input
              id="ad-account-name"
              placeholder="Ex: Minha Loja - Meta"
              value={adAccountName}
              onChange={(e) => setAdAccountName(e.target.value)}
            />
          </div>

          {/* Instagram Business ID for Social Consulting */}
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
            
            {/* Test Result Display */}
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
                <SelectItem value="15">A cada 15 minutos</SelectItem>
                <SelectItem value="30">A cada 30 minutos</SelectItem>
                <SelectItem value="60">A cada hora</SelectItem>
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