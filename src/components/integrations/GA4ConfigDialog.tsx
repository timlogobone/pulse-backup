import React, { useState, useMemo } from "react";
import { Search } from "lucide-react";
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

interface GA4ConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integration?: AccountIntegration;
}

interface GA4Property {
  propertyId: string;
  displayName: string;
  accountName: string;
}

export function GA4ConfigDialog({ 
  open, 
  onOpenChange, 
  integration 
}: GA4ConfigDialogProps) {
  const { upsertIntegration } = useIntegrations();
  
  const [propertyId, setPropertyId] = useState(integration?.settings?.property_id || "");
  const [propertyName, setPropertyName] = useState(integration?.settings?.property_name || "");
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    integration?.sync_from_date ? new Date(integration.sync_from_date) : undefined
  );
  const [incrementalDays, setIncrementalDays] = useState<number>(
    integration?.incremental_sync_days || 3
  );
  const [autoSyncFrequency, setAutoSyncFrequency] = useState<number>(
    integration?.auto_sync_frequency ?? 120
  );
  const [propertySearch, setPropertySearch] = useState("");

  // Extract available properties from OAuth response
  const availableProperties = useMemo((): GA4Property[] => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const accounts = (integration?.settings as any)?.available_accounts || [];
    const properties: GA4Property[] = [];
    
    for (const account of accounts) {
      const summaries = account.propertySummaries || [];
      for (const prop of summaries) {
        properties.push({
          propertyId: prop.property?.replace("properties/", "") || "",
          displayName: prop.displayName || "Sem nome",
          accountName: account.displayName || "Conta",
        });
      }
    }
    
    return properties;
  }, [integration?.settings]);

  const filteredProperties = useMemo(() => {
    if (!propertySearch.trim()) return availableProperties;
    const q = propertySearch.toLowerCase();
    return availableProperties.filter(p => 
      p.displayName.toLowerCase().includes(q) || 
      p.accountName.toLowerCase().includes(q) ||
      p.propertyId.includes(q)
    );
  }, [availableProperties, propertySearch]);

  const handlePropertySelect = (selectedPropertyId: string) => {
    const selected = availableProperties.find(p => p.propertyId === selectedPropertyId);
    if (selected) {
      setPropertyId(selected.propertyId);
      setPropertyName(selected.displayName);
    }
  };

  const handleSaveSettings = async () => {
    try {
      const isNewConnection = !integration;
      
      await upsertIntegration.mutateAsync({
        provider: "ga4",
        settings: {
          property_id: propertyId,
          property_name: propertyName,
        },
        sync_from_date: syncFromDate?.toISOString().split("T")[0] || null,
        incremental_sync_days: incrementalDays,
        auto_sync_frequency: autoSyncFrequency,
      });
      
      if (isNewConnection) {
        toast.success("GA4 conectado! Clique em 'Iniciar Primeira Sincronização' para importar o histórico.", { duration: 6000 });
      } else {
        toast.success("Configurações salvas");
      }
      onOpenChange(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  const canSave = !!propertyId && !upsertIntegration.isPending;
  const hasAvailableProperties = availableProperties.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configurar Google Analytics 4</DialogTitle>
          <DialogDescription>
            Configure a conexão com sua propriedade GA4
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {hasAvailableProperties && (
            <div className="space-y-2">
              <Label>Selecionar Propriedade</Label>
              {/* Search filter */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Buscar propriedade..."
                  value={propertySearch}
                  onChange={(e) => setPropertySearch(e.target.value)}
                  className="pl-8 h-8 text-sm"
                />
              </div>
              <div className="border rounded-md divide-y max-h-48 overflow-y-auto">
                {filteredProperties.length > 0 ? filteredProperties.map((prop) => (
                  <label
                    key={prop.propertyId}
                    className={`flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/50 ${
                      propertyId === prop.propertyId ? "bg-muted" : ""
                    }`}
                    onClick={() => handlePropertySelect(prop.propertyId)}
                  >
                    <div className="text-sm">
                      <span className="font-medium">{prop.displayName}</span>
                      <span className="text-muted-foreground ml-1">({prop.propertyId})</span>
                      <span className="text-muted-foreground text-xs ml-1">• {prop.accountName}</span>
                    </div>
                  </label>
                )) : (
                  <p className="text-sm text-muted-foreground px-3 py-2">
                    Nenhuma propriedade encontrada para "{propertySearch}"
                  </p>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Propriedades disponíveis na sua conta Google conectada.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="property-id">Property ID</Label>
            <Input
              id="property-id"
              placeholder="Ex: 123456789"
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              readOnly={hasAvailableProperties && !!propertyId}
              className={hasAvailableProperties && propertyId ? "bg-muted" : ""}
            />
            <p className="text-xs text-muted-foreground">
              {hasAvailableProperties 
                ? "Preenchido automaticamente ao selecionar uma propriedade acima."
                : "Encontre o Property ID em Admin → Property → Property Details"
              }
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="property-name">Nome da Propriedade (opcional)</Label>
            <Input
              id="property-name"
              placeholder="Ex: Minha Loja - GA4"
              value={propertyName}
              onChange={(e) => setPropertyName(e.target.value)}
            />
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

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSaveSettings} disabled={!canSave}>
            Salvar Configurações
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
