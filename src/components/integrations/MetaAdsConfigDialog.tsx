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
import { AccountIntegration, useIntegrations, MetaAdAccount } from "@/hooks/useIntegrations";
import { toast } from "sonner";
import { SyncPeriodSelector } from "./SyncPeriodSelector";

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
      
      await upsertIntegration.mutateAsync({
        provider: "meta_ads",
        settings: {
          ad_account_id: finalAccountId.startsWith("act_") ? finalAccountId : finalAccountId,
          ad_account_name: adAccountName,
          available_accounts: availableAccounts, // preserve existing accounts
          instagram_business_id: instagramBusinessId || undefined,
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
            <Input
              id="instagram-business-id"
              placeholder="Ex: 17841400000000000"
              value={instagramBusinessId}
              onChange={(e) => setInstagramBusinessId(e.target.value)}
            />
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