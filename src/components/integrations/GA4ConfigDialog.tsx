import React, { useState, useEffect, useRef } from "react";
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
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Settings, Search, Layers } from "lucide-react";
import { AccountIntegration, UtmChannelMapping, useIntegrations } from "@/hooks/useIntegrations";
import { toast } from "sonner";
import { SyncPeriodSelector } from "./SyncPeriodSelector";
import { UtmDiscoveredTable } from "./UtmDiscoveredTable";
import { ChannelMappingCard, ChannelMappingData } from "./ChannelMappingCard";
import { Badge } from "@/components/ui/badge";
import { CHANNEL_OPTIONS } from "@/lib/constants";
import { DndContext, closestCenter, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";

interface GA4ConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integration?: AccountIntegration;
}

export function GA4ConfigDialog({ 
  open, 
  onOpenChange, 
  integration 
}: GA4ConfigDialogProps) {
  const { currentAccount } = useApp();
  const { 
    utmMappings, 
    utmDiscovered,
    isLoadingUtmDiscovered,
    upsertIntegration, 
    saveUtmMapping, 
    deleteUtmMapping,
    initializeDefaultMappings,
    refetchUtmDiscovered,
  } = useIntegrations();
  
  const [activeTab, setActiveTab] = useState("connection");
  const [propertyId, setPropertyId] = useState(integration?.settings?.property_id || "");
  const [propertyName, setPropertyName] = useState(integration?.settings?.property_name || "");
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    integration?.sync_from_date ? new Date(integration.sync_from_date) : undefined
  );
  const [incrementalDays, setIncrementalDays] = useState<number>(
    integration?.incremental_sync_days || 3
  );
  const [autoSyncFrequency, setAutoSyncFrequency] = useState<number>(
    integration?.auto_sync_frequency ?? 15
  );
  const [localMappings, setLocalMappings] = useState<ChannelMappingData[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [pendingScrollToId, setPendingScrollToId] = useState<string | null>(null);
  const [hasLocalEdits, setHasLocalEdits] = useState(false);
  const mappingListRef = useRef<HTMLDivElement>(null);

  // Sync from server only when modal opens and there are no local edits
  useEffect(() => {
    if (open && utmMappings.length > 0 && !hasLocalEdits) {
      setLocalMappings(utmMappings.map((m, index) => ({
        id: m.id,
        channel: m.channel,
        category: (m as unknown as { category?: string }).category || 
          CHANNEL_OPTIONS.find(c => c.value === m.channel)?.defaultCategory || "other",
        utm_source: m.utm_source || "",
        utm_medium: m.utm_medium || "",
        is_active: m.is_active,
        priority: m.priority ?? (utmMappings.length - index),
      })));
    }
  }, [open, utmMappings, hasLocalEdits]);

  // Reset local edits flag when modal closes
  useEffect(() => {
    if (!open) {
      setHasLocalEdits(false);
      setPendingScrollToId(null);
    }
  }, [open]);

  // Scroll to new card when switching to mapping tab
  useEffect(() => {
    if (activeTab === "mapping" && pendingScrollToId) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(() => {
        const element = document.getElementById(`mapping-card-${pendingScrollToId}`);
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        setPendingScrollToId(null);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [activeTab, pendingScrollToId]);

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

  const handleAddMapping = (source = "", medium = "") => {
    const newId = `new-${Date.now()}`;
    const newMapping: ChannelMappingData = {
      id: newId,
      channel: "other",
      category: "other",
      utm_source: source,
      utm_medium: medium,
      is_active: true,
      priority: localMappings.length + 10,
    };
    setLocalMappings((prev) => [newMapping, ...prev]);
    setHasLocalEdits(true);
    setPendingScrollToId(newId);
    setActiveTab("mapping");
    toast.info("Nova regra criada — selecione o canal e salve", { duration: 3000 });
  };

  const handleUpdateMapping = (id: string, updates: Partial<ChannelMappingData>) => {
    setLocalMappings(prev => 
      prev.map(m => m.id === id ? { ...m, ...updates } : m)
    );
    setHasLocalEdits(true);
  };

  const handleSaveMapping = async (mapping: ChannelMappingData) => {
    if (!mapping.channel) return;
    setSavingId(mapping.id || null);
    
    try {
      const isNew = mapping.id?.startsWith("new-");
      await saveUtmMapping.mutateAsync({
        ...(isNew ? {} : { id: mapping.id }),
        channel: mapping.channel,
        category: mapping.category,
        match_type: "contains" as const,
        utm_source: mapping.utm_source || null,
        utm_medium: mapping.utm_medium || null,
        utm_campaign: null,
        priority: mapping.priority || 10,
        is_active: mapping.is_active,
      } as UtmChannelMapping);
      
      // Mark that we need to refresh from server
      setHasLocalEdits(false);
      refetchUtmDiscovered();
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteMapping = async (id: string) => {
    if (id.startsWith("new-")) {
      setLocalMappings(prev => prev.filter(m => m.id !== id));
      return;
    }
    await deleteUtmMapping.mutateAsync(id);
    setHasLocalEdits(false);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = localMappings.findIndex((i) => i.id === active.id);
    const newIndex = localMappings.findIndex((i) => i.id === over.id);
    const newOrder = arrayMove(localMappings, oldIndex, newIndex);
    
    // Update local state immediately
    setLocalMappings(newOrder);
    setHasLocalEdits(true);

    // Persist order to database for existing items
    const existingItems = newOrder.filter(m => !m.id?.startsWith("new-"));
    if (existingItems.length > 0 && currentAccount?.id) {
      try {
        // Update priorities based on position (higher position = higher priority)
        const updates = existingItems.map((item, index) => ({
          id: item.id!,
          priority: existingItems.length - index,
        }));

        // Batch update priorities
        for (const update of updates) {
          await supabase
            .from("utm_channel_mappings")
            .update({ priority: update.priority })
            .eq("id", update.id);
        }
        
        toast.success("Ordem atualizada");
      } catch (error) {
        console.error("Error updating order:", error);
        toast.error("Erro ao salvar ordem");
      }
    }
  };

  const unmappedCount = utmDiscovered.filter(
    u => !u.assigned_channel || u.assigned_channel === "other"
  ).length;

  // Calculate which UTMs match a given mapping rule
  const getMatchingUtms = (mapping: ChannelMappingData) => {
    if (!mapping.utm_source && !mapping.utm_medium) return [];
    
    const sourcePatterns = mapping.utm_source
      ? mapping.utm_source.split(",").map(s => s.trim().toLowerCase()).filter(Boolean)
      : [];
    const mediumPatterns = mapping.utm_medium
      ? mapping.utm_medium.split(",").map(s => s.trim().toLowerCase()).filter(Boolean)
      : [];

    return utmDiscovered.filter(utm => {
      const source = (utm.utm_source || "").toLowerCase();
      const medium = (utm.utm_medium || "").toLowerCase();

      const sourceMatch = sourcePatterns.length === 0 || sourcePatterns.some(p => source.includes(p));
      const mediumMatch = mediumPatterns.length === 0 || mediumPatterns.some(p => medium.includes(p));

      return sourceMatch && mediumMatch;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[85vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle>Configurar Google Analytics 4</DialogTitle>
          <DialogDescription>
            Configure a conexão com GA4, visualize UTMs descobertas e personalize o mapeamento de canais
          </DialogDescription>
        </DialogHeader>

        <Tabs 
          value={activeTab} 
          onValueChange={setActiveTab} 
          className="flex-1 flex flex-col min-h-0"
        >
          <div className="px-6 pt-4 shrink-0">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="connection" className="gap-2">
                <Settings className="h-4 w-4" />
                Conexão
              </TabsTrigger>
              <TabsTrigger value="discovered" className="gap-2">
                <Search className="h-4 w-4" />
                UTMs Descobertas
                {unmappedCount > 0 && (
                  <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-xs">
                    {unmappedCount}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="mapping" className="gap-2">
                <Layers className="h-4 w-4" />
                Regras de Mapeamento
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Connection Tab */}
          <TabsContent 
            value="connection" 
            className="flex-1 min-h-0 overflow-auto px-6 py-4 mt-0"
          >
            <div className="space-y-4 pb-4">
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

              <Button onClick={handleSaveSettings} disabled={upsertIntegration.isPending}>
                Salvar Configurações
              </Button>
            </div>
          </TabsContent>

          {/* UTMs Discovered Tab */}
          <TabsContent 
            value="discovered" 
            className="flex-1 min-h-0 flex flex-col px-6 py-4 mt-0"
          >
            <UtmDiscoveredTable
              data={utmDiscovered}
              isLoading={isLoadingUtmDiscovered}
              onCreateRule={(source, medium) => handleAddMapping(source, medium)}
            />
          </TabsContent>

          {/* Mapping Rules Tab */}
          <TabsContent 
            value="mapping" 
            className="flex-1 min-h-0 flex flex-col px-6 py-4 mt-0"
          >
            <div className="flex items-center justify-between mb-4 shrink-0">
              <div>
                <h4 className="font-medium">Regras de Mapeamento</h4>
                <p className="text-xs text-muted-foreground">
                  Arraste para reordenar. A ordem define a prioridade de classificação.
                </p>
              </div>
              <div className="flex gap-2">
                {localMappings.length === 0 && (
                  <Button variant="outline" size="sm" onClick={handleInitializeDefaults}>
                    Usar Padrões
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => handleAddMapping()}>
                  <Plus className="h-4 w-4 mr-1" />
                  Nova Regra
                </Button>
              </div>
            </div>

            <div 
              ref={mappingListRef}
              className="flex-1 min-h-0 overflow-auto pb-6"
            >
              {localMappings.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <Layers className="h-12 w-12 opacity-30 mb-4" />
                  <p>Nenhuma regra configurada.</p>
                  <p className="text-sm">Clique em "Usar Padrões" para começar com regras pré-definidas.</p>
                </div>
              ) : (
                <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={localMappings.map(m => m.id!)} strategy={verticalListSortingStrategy}>
                    <div className="space-y-3">
                      {localMappings.map((mapping, index) => (
                        <ChannelMappingCard
                          key={mapping.id}
                          id={`mapping-card-${mapping.id}`}
                          mapping={mapping}
                          position={index + 1}
                          matchingUtms={getMatchingUtms(mapping)}
                          onChange={(updates) => handleUpdateMapping(mapping.id!, updates)}
                          onSave={() => handleSaveMapping(mapping)}
                          onDelete={() => handleDeleteMapping(mapping.id!)}
                          isSaving={savingId === mapping.id}
                          isNew={mapping.id?.startsWith("new-")}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="px-6 py-4 border-t shrink-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
