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
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { AccountIntegration, useIntegrations, MetaAdAccount } from "@/hooks/useIntegrations";
import { toast } from "sonner";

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
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    integration?.sync_from_date ? new Date(integration.sync_from_date) : undefined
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
    if (integration?.sync_from_date) {
      setSyncFromDate(new Date(integration.sync_from_date));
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
      await upsertIntegration.mutateAsync({
        provider: "meta_ads",
        settings: {
          ad_account_id: finalAccountId.startsWith("act_") ? finalAccountId : finalAccountId,
          ad_account_name: adAccountName,
          available_accounts: availableAccounts, // preserve existing accounts
        },
        sync_from_date: syncFromDate?.toISOString().split("T")[0] || null,
      });
      toast.success("Configurações salvas");
      onOpenChange(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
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

          <div className="space-y-2">
            <Label>Puxar dados desde</Label>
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
                  {syncFromDate 
                    ? format(syncFromDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                    : "Selecione uma data"
                  }
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={syncFromDate}
                  onSelect={setSyncFromDate}
                  disabled={(date) => date > new Date()}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <p className="text-xs text-muted-foreground">
              Na primeira sincronização, os dados de spend e conversões serão importados a partir desta data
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