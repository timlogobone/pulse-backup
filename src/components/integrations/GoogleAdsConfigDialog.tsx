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
      await upsertIntegration.mutateAsync({
        provider: "google_ads",
        settings: {
          customer_id: customerId,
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
