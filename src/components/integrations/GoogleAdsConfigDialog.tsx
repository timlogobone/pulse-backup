import React, { useState } from "react";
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
import { AccountIntegration, useIntegrations } from "@/hooks/useIntegrations";
import { toast } from "sonner";
import { SyncPeriodSelector } from "./SyncPeriodSelector";

interface GoogleAdsConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integration?: AccountIntegration;
}

export function GoogleAdsConfigDialog({ 
  open, 
  onOpenChange, 
  integration 
}: GoogleAdsConfigDialogProps) {
  const { upsertIntegration } = useIntegrations();
  
  const [customerId, setCustomerId] = useState(integration?.settings?.customer_id || "");
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    integration?.sync_from_date ? new Date(integration.sync_from_date) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  );
  const [incrementalDays, setIncrementalDays] = useState<number>(
    integration?.incremental_sync_days || 3
  );
  const [autoSyncFrequency, setAutoSyncFrequency] = useState<number>(
    integration?.auto_sync_frequency ?? 120
  );

  // Format customer ID as XXX-XXX-XXXX
  const formatCustomerId = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const handleCustomerIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomerId(formatCustomerId(e.target.value));
  };

  const handleSave = async () => {
    try {
      const isNewConnection = !integration;
      
      await upsertIntegration.mutateAsync({
        provider: "google_ads",
        settings: {
          customer_id: customerId,
        },
        sync_from_date: syncFromDate?.toISOString().split("T")[0] || null,
        incremental_sync_days: incrementalDays,
        auto_sync_frequency: autoSyncFrequency,
      });
      
      if (isNewConnection) {
        toast.success("Google Ads conectado! Clique em 'Iniciar Primeira Sincronização' para importar o histórico.", { duration: 6000 });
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
          <DialogTitle>Configurar Google Ads</DialogTitle>
          <DialogDescription>
            Configure a conexão com sua conta do Google Ads
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="customer-id">Customer ID</Label>
            <Input
              id="customer-id"
              placeholder="123-456-7890"
              value={customerId}
              onChange={handleCustomerIdChange}
            />
            <p className="text-xs text-muted-foreground">
              Encontre o Customer ID no canto superior direito do Google Ads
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
