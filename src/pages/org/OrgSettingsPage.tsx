import React, { useState, useEffect } from "react";
import { useOrg } from "@/contexts/OrgContext";
import { supabase } from "@/integrations/supabase/client";
import { OrgLayout } from "@/components/layouts/OrgLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Building2, Globe, Shield, AlertTriangle, Loader2 } from "lucide-react";
import { ORG_ROLES } from "@/lib/constants";
import { toast } from "sonner";

export default function OrgSettingsPage() {
  const { currentOrg, currentOrgRole, isOrgAdmin, refreshOrganizations } = useOrg();
  const [orgName, setOrgName] = useState(currentOrg?.name || "");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setOrgName(currentOrg?.name || "");
  }, [currentOrg?.name]);

  const hasChanges = orgName.trim() !== (currentOrg?.name || "");

  const handleSave = async () => {
    if (!currentOrg?.id || !orgName.trim()) return;

    setIsSaving(true);
    try {
      // Refresh session to avoid RLS failures
      await supabase.auth.refreshSession();

      const { error } = await supabase
        .from("organizations")
        .update({ name: orgName.trim() })
        .eq("id", currentOrg.id);

      if (error) throw error;

      await refreshOrganizations();
      toast.success("Configurações salvas!");
    } catch (error: any) {
      console.error("Error saving org settings:", error);
      toast.error(error.message || "Erro ao salvar configurações");
    } finally {
      setIsSaving(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/10 text-green-500">Ativa</Badge>;
      case "pending":
        return <Badge className="bg-yellow-500/10 text-yellow-500">Pendente</Badge>;
      case "suspended":
        return <Badge className="bg-red-500/10 text-red-500">Suspensa</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <OrgLayout>
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-bold">Configurações da Organização</h1>
          <p className="text-muted-foreground">
            Gerencie as configurações de {currentOrg?.name}
          </p>
        </div>

        {/* General Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Informações Gerais
            </CardTitle>
            <CardDescription>
              Dados básicos da organização
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Nome da Organização</Label>
                <Input
                  id="name"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  disabled={!isOrgAdmin}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="slug">Slug</Label>
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="slug"
                    value={currentOrg?.slug || ""}
                    disabled
                    readOnly
                    className="font-mono text-sm"
                  />
                </div>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Status</Label>
                <div>{getStatusBadge(currentOrg?.status || "unknown")}</div>
              </div>
              <div className="space-y-2">
                <Label>Sua Função</Label>
                <div>
                  <Badge variant="outline">
                    <Shield className="h-3 w-3 mr-1" />
                    {currentOrgRole ? ORG_ROLES[currentOrgRole]?.label : "N/A"}
                  </Badge>
                </div>
              </div>
            </div>

            {isOrgAdmin && (
              <>
                <Separator />
                <div className="flex justify-end">
                  <Button 
                    onClick={handleSave} 
                    disabled={!hasChanges || isSaving}
                  >
                    {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Salvar Alterações
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Danger Zone - Only for org_owner */}
        {currentOrgRole === "org_owner" && (
          <Card className="border-destructive/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" />
                Zona de Perigo
              </CardTitle>
              <CardDescription>
                Ações irreversíveis para a organização
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg border border-destructive/30 bg-destructive/5">
                <div>
                  <p className="font-medium">Transferir Propriedade</p>
                  <p className="text-sm text-muted-foreground">
                    Transfere a propriedade para outro membro
                  </p>
                </div>
                <Button variant="outline" className="text-destructive border-destructive/50" disabled>
                  Transferir
                </Button>
              </div>

              <div className="flex items-center justify-between p-4 rounded-lg border border-destructive/30 bg-destructive/5">
                <div>
                  <p className="font-medium">Excluir Organização</p>
                  <p className="text-sm text-muted-foreground">
                    Remove permanentemente a organização e todos os dados
                  </p>
                </div>
                <Button variant="destructive" disabled>
                  Excluir
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </OrgLayout>
  );
}