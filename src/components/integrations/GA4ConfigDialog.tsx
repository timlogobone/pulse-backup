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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CalendarIcon, Plus, Trash2, Save } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { AccountIntegration, UtmChannelMapping, useIntegrations } from "@/hooks/useIntegrations";
import { toast } from "sonner";

interface GA4ConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integration?: AccountIntegration;
}

const CHANNEL_OPTIONS = [
  { value: "facebook", label: "Facebook / Instagram" },
  { value: "google", label: "Google Ads" },
  { value: "vip_group", label: "Grupo VIP (WhatsApp/Telegram)" },
  { value: "email", label: "E-mail Marketing" },
  { value: "organic", label: "Orgânico" },
  { value: "direct", label: "Direto" },
  { value: "referral", label: "Referência" },
  { value: "other", label: "Outros" },
];

export function GA4ConfigDialog({ 
  open, 
  onOpenChange, 
  integration 
}: GA4ConfigDialogProps) {
  const { 
    utmMappings, 
    upsertIntegration, 
    saveUtmMapping, 
    deleteUtmMapping,
    initializeDefaultMappings 
  } = useIntegrations();
  
  const [propertyId, setPropertyId] = useState(integration?.settings?.property_id || "");
  const [propertyName, setPropertyName] = useState(integration?.settings?.property_name || "");
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    integration?.sync_from_date ? new Date(integration.sync_from_date) : undefined
  );
  const [localMappings, setLocalMappings] = useState<Partial<UtmChannelMapping>[]>([]);

  useEffect(() => {
    if (utmMappings.length > 0) {
      setLocalMappings(utmMappings);
    }
  }, [utmMappings]);

  const handleSaveSettings = async () => {
    try {
      await upsertIntegration.mutateAsync({
        provider: "ga4",
        settings: {
          property_id: propertyId,
          property_name: propertyName,
        },
        sync_from_date: syncFromDate?.toISOString().split("T")[0] || null,
      });
      toast.success("Configurações salvas");
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handleInitializeDefaults = async () => {
    try {
      await initializeDefaultMappings.mutateAsync();
      toast.success("Mapeamentos padrão criados");
    } catch (error) {
      toast.error("Erro ao criar mapeamentos");
    }
  };

  const handleAddMapping = () => {
    setLocalMappings([
      ...localMappings,
      { 
        channel: "other", 
        match_type: "contains" as const, 
        utm_source: "", 
        utm_medium: "",
        utm_campaign: null,
        priority: 0,
        is_active: true 
      },
    ]);
  };

  const handleUpdateMapping = (index: number, field: string, value: unknown) => {
    const updated = [...localMappings];
    updated[index] = { ...updated[index], [field]: value };
    setLocalMappings(updated);
  };

  const handleSaveMapping = async (mapping: Partial<UtmChannelMapping>) => {
    if (!mapping.channel) return;
    await saveUtmMapping.mutateAsync(mapping as UtmChannelMapping);
  };

  const handleDeleteMapping = async (index: number) => {
    const mapping = localMappings[index];
    if (mapping.id) {
      await deleteUtmMapping.mutateAsync(mapping.id);
    }
    setLocalMappings(localMappings.filter((_, i) => i !== index));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configurar Google Analytics 4</DialogTitle>
          <DialogDescription>
            Configure a conexão com GA4 e personalize o mapeamento de canais por UTM
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="connection" className="mt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="connection">Conexão</TabsTrigger>
            <TabsTrigger value="utm">Mapeamento de Canais</TabsTrigger>
          </TabsList>

          <TabsContent value="connection" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="property-id">Property ID</Label>
              <Input
                id="property-id"
                placeholder="Ex: 123456789"
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Encontre o Property ID em Admin → Property → Property Details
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
                Na primeira sincronização, os dados serão importados a partir desta data
              </p>
            </div>

            <Button onClick={handleSaveSettings} disabled={upsertIntegration.isPending}>
              Salvar Configurações
            </Button>
          </TabsContent>

          <TabsContent value="utm" className="space-y-4 mt-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium">Regras de Mapeamento</h4>
                <p className="text-xs text-muted-foreground">
                  Defina como as sessões serão classificadas por canal baseado em UTMs
                </p>
              </div>
              <div className="flex gap-2">
                {localMappings.length === 0 && (
                  <Button variant="outline" size="sm" onClick={handleInitializeDefaults}>
                    Usar Padrões
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={handleAddMapping}>
                  <Plus className="h-4 w-4 mr-1" />
                  Adicionar Regra
                </Button>
              </div>
            </div>

            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[120px]">Canal</TableHead>
                    <TableHead>utm_source contém</TableHead>
                    <TableHead>utm_medium contém</TableHead>
                    <TableHead className="w-[80px]">Prioridade</TableHead>
                    <TableHead className="w-[60px]">Ativo</TableHead>
                    <TableHead className="w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {localMappings.map((mapping, index) => (
                    <TableRow key={mapping.id || index}>
                      <TableCell>
                        <Select
                          value={mapping.channel}
                          onValueChange={(v) => handleUpdateMapping(index, "channel", v)}
                        >
                          <SelectTrigger className="h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CHANNEL_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8"
                          placeholder="fb, instagram, meta"
                          value={mapping.utm_source || ""}
                          onChange={(e) => handleUpdateMapping(index, "utm_source", e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8"
                          placeholder="cpc, paid"
                          value={mapping.utm_medium || ""}
                          onChange={(e) => handleUpdateMapping(index, "utm_medium", e.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 w-16"
                          type="number"
                          value={mapping.priority || 0}
                          onChange={(e) => handleUpdateMapping(index, "priority", parseInt(e.target.value))}
                        />
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={mapping.is_active}
                          onCheckedChange={(v) => handleUpdateMapping(index, "is_active", v)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button 
                            variant="ghost" 
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleSaveMapping(mapping)}
                          >
                            <Save className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => handleDeleteMapping(index)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {localMappings.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        Nenhuma regra configurada. Clique em "Usar Padrões" para começar.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <p className="text-xs text-muted-foreground">
              <strong>Dica:</strong> Separe múltiplos valores com vírgula. Regras com maior prioridade são verificadas primeiro.
            </p>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
