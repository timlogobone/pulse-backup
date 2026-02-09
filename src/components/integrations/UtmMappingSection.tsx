import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Layers, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import { UtmChannelMapping, useIntegrations } from "@/hooks/useIntegrations";
import { toast } from "sonner";
import { UtmDiscoveredTable } from "./UtmDiscoveredTable";
import { ChannelMappingCard, ChannelMappingData } from "./ChannelMappingCard";
import { Badge } from "@/components/ui/badge";
import { CHANNEL_OPTIONS } from "@/lib/constants";
import { DndContext, closestCenter, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/contexts/AppContext";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function UtmMappingSection() {
  const { currentAccount } = useApp();
  const { 
    utmMappings, 
    utmDiscovered,
    isLoadingUtmDiscovered,
    saveUtmMapping, 
    deleteUtmMapping,
    reclassifyUtms,
    initializeDefaultMappings,
    refetchUtmDiscovered,
    integrations,
  } = useIntegrations();

  const ga4Integration = integrations.find(i => i.provider === "ga4");
  const isConnected = ga4Integration?.status === "connected" || ga4Integration?.status === "syncing";

  const [activeTab, setActiveTab] = useState("discovered");
  const [localMappings, setLocalMappings] = useState<ChannelMappingData[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [pendingScrollToId, setPendingScrollToId] = useState<string | null>(null);
  const [hasLocalEdits, setHasLocalEdits] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [showReclassifyDialog, setShowReclassifyDialog] = useState(false);
  const [pendingRuleToSave, setPendingRuleToSave] = useState<ChannelMappingData | null>(null);
  const mappingListRef = useRef<HTMLDivElement>(null);

  // Sync from server when mappings change and there are no local edits
  useEffect(() => {
    if (utmMappings.length > 0 && !hasLocalEdits) {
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
  }, [utmMappings, hasLocalEdits]);

  // Scroll to new card when switching to mapping tab
  useEffect(() => {
    if (activeTab === "mapping" && pendingScrollToId) {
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
      
      setHasLocalEdits(false);
      
      // Check if there are unmapped UTMs that could be affected
      const unmappedCount = utmDiscovered.filter(
        u => !u.assigned_channel || u.assigned_channel === "other"
      ).length;
      
      if (unmappedCount > 0) {
        setPendingRuleToSave(mapping);
        setShowReclassifyDialog(true);
      } else {
        refetchUtmDiscovered();
      }
    } finally {
      setSavingId(null);
    }
  };

  const handleReclassify = async () => {
    setShowReclassifyDialog(false);
    setPendingRuleToSave(null);
    await reclassifyUtms.mutateAsync();
    refetchUtmDiscovered();
  };

  const handleSkipReclassify = () => {
    setShowReclassifyDialog(false);
    setPendingRuleToSave(null);
    refetchUtmDiscovered();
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
    
    setLocalMappings(newOrder);
    setHasLocalEdits(true);

    const existingItems = newOrder.filter(m => !m.id?.startsWith("new-"));
    if (existingItems.length > 0 && currentAccount?.id) {
      try {
        const updates = existingItems.map((item, index) => ({
          id: item.id!,
          priority: existingItems.length - index,
        }));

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

  if (!isConnected) {
    return null;
  }

  return (
    <Card>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="h-4 w-4 text-primary" />
                Mapeamento de Canais (GA4)
                {unmappedCount > 0 && (
                  <Badge variant="destructive" className="ml-2">
                    {unmappedCount} não mapeados
                  </Badge>
                )}
              </CardTitle>
              <CardDescription className="mt-1">
                Gerencie como as UTMs são classificadas em canais de tráfego
              </CardDescription>
            </div>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm">
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            </CollapsibleTrigger>
          </div>
        </CardHeader>

        <CollapsibleContent>
          <CardContent className="pt-0">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2 mb-4">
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

              <TabsContent value="discovered" className="mt-0">
                <div className="h-[500px] flex flex-col">
                  <UtmDiscoveredTable
                    data={utmDiscovered}
                    isLoading={isLoadingUtmDiscovered}
                    onCreateRule={(source, medium) => handleAddMapping(source, medium)}
                    onAcceptSuggestion={async (_utmId, channel, category, source, medium) => {
                      const newId = `new-${Date.now()}`;
                      const mapping = {
                        id: newId,
                        channel,
                        category,
                        utm_source: source,
                        utm_medium: medium,
                        is_active: true,
                        priority: localMappings.length + 10,
                      };
                      await handleSaveMapping(mapping);
                    }}
                    onAcceptAll={async (rules) => {
                      let created = 0;
                      for (const rule of rules) {
                        try {
                          await saveUtmMapping.mutateAsync({
                            channel: rule.channel,
                            category: rule.category,
                            match_type: "contains" as const,
                            utm_source: rule.source || null,
                            utm_medium: rule.medium || null,
                            utm_campaign: null,
                            priority: localMappings.length + 10 + created,
                            is_active: true,
                          } as UtmChannelMapping);
                          created++;
                        } catch (e) {
                          console.error("Error creating rule:", e);
                        }
                      }
                      if (created > 0) {
                        toast.success(`${created} regras criadas com sucesso`);
                        setHasLocalEdits(false);
                        await reclassifyUtms.mutateAsync();
                        refetchUtmDiscovered();
                      }
                    }}
                  />
                </div>
              </TabsContent>

              <TabsContent value="mapping" className="mt-0">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Arraste para reordenar. A ordem define a prioridade de classificação.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {unmappedCount > 0 && (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => reclassifyUtms.mutateAsync()}
                        disabled={reclassifyUtms.isPending}
                      >
                        <RefreshCw className={`h-4 w-4 mr-1 ${reclassifyUtms.isPending ? 'animate-spin' : ''}`} />
                        Reclassificar
                      </Button>
                    )}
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
                  className="max-h-[550px] overflow-auto pb-4"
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
          </CardContent>
        </CollapsibleContent>
      </Collapsible>

      {/* Reclassify confirmation dialog */}
      <AlertDialog open={showReclassifyDialog} onOpenChange={setShowReclassifyDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reclassificar UTMs?</AlertDialogTitle>
            <AlertDialogDescription>
              Você salvou uma nova regra de mapeamento. Deseja aplicar essa regra às{" "}
              <strong>{unmappedCount} UTMs não mapeadas</strong> existentes agora?
              <br /><br />
              Isso atualizará a classificação de canal dessas UTMs imediatamente, sem precisar 
              aguardar a próxima sincronização.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleSkipReclassify}>
              Depois
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleReclassify}>
              <RefreshCw className="h-4 w-4 mr-1" />
              Reclassificar Agora
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
