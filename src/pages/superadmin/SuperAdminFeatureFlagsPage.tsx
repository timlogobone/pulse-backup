import React, { useEffect, useState } from "react";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, LayoutGrid, Brain } from "lucide-react";
import { toast } from "sonner";

interface FeatureFlag {
  id: string;
  key: string;
  label: string;
  description: string | null;
  category: string;
  is_enabled: boolean;
  applies_to: string;
}

export default function SuperAdminFeatureFlagsPage() {
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchFlags = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("feature_flags")
        .select("*")
        .order("category", { ascending: true })
        .order("key", { ascending: true });
      if (error) throw error;
      setFlags(data || []);
    } catch (error) {
      console.error("Error fetching flags:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchFlags(); }, []);

  const toggleFlag = async (flag: FeatureFlag) => {
    const { error } = await supabase
      .from("feature_flags")
      .update({ is_enabled: !flag.is_enabled, updated_at: new Date().toISOString() })
      .eq("id", flag.id);
    if (error) {
      toast.error("Erro ao atualizar flag");
    } else {
      toast.success(`${flag.label} ${!flag.is_enabled ? "ativada" : "desativada"}`);
      setFlags(prev => prev.map(f => f.id === flag.id ? { ...f, is_enabled: !f.is_enabled } : f));
    }
  };

  const moduleFlags = flags.filter(f => f.category === "module");
  const aiFlags = flags.filter(f => f.category === "ai");

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Feature Flags</h1>
          <p className="text-muted-foreground">Controle global de funcionalidades do sistema</p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Module flags */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LayoutGrid className="h-5 w-5" />
                  Módulos ({moduleFlags.filter(f => f.is_enabled).length}/{moduleFlags.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {moduleFlags.map((flag) => (
                  <div key={flag.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{flag.label}</span>
                        <Badge variant="outline" className="text-xs font-mono">{flag.key}</Badge>
                      </div>
                      {flag.description && (
                        <p className="text-xs text-muted-foreground mt-0.5">{flag.description}</p>
                      )}
                    </div>
                    <Switch checked={flag.is_enabled} onCheckedChange={() => toggleFlag(flag)} />
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* AI flags */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Brain className="h-5 w-5" />
                  Funcionalidades IA ({aiFlags.filter(f => f.is_enabled).length}/{aiFlags.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {aiFlags.map((flag) => (
                  <div key={flag.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{flag.label}</span>
                        <Badge variant="outline" className="text-xs font-mono">{flag.key}</Badge>
                      </div>
                      {flag.description && (
                        <p className="text-xs text-muted-foreground mt-0.5">{flag.description}</p>
                      )}
                    </div>
                    <Switch checked={flag.is_enabled} onCheckedChange={() => toggleFlag(flag)} />
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Bulk actions */}
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={async () => {
                await supabase.from("feature_flags").update({ is_enabled: true, updated_at: new Date().toISOString() }).neq("id", "");
                toast.success("Todas as flags ativadas");
                fetchFlags();
              }}>
                Ativar Todas
              </Button>
              <Button variant="outline" size="sm" onClick={async () => {
                await supabase.from("feature_flags").update({ is_enabled: false, updated_at: new Date().toISOString() }).neq("id", "");
                toast.success("Todas as flags desativadas");
                fetchFlags();
              }}>
                Desativar Todas
              </Button>
            </div>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}
