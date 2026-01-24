import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { useApp } from "@/contexts/AppContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ORG_ROLES } from "@/lib/constants";
import { Loader2, Pencil, Save, X, Users, Building2 } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type OrgRole = Database["public"]["Enums"]["org_role"];

interface OrgMember {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  role: OrgRole;
}

export default function OrgSettingsPage() {
  const { currentOrg, refreshOrganizations, getCurrentOrgRole } = useApp();
  const { isSuperadmin } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [orgName, setOrgName] = useState("");

  const currentRole = getCurrentOrgRole();
  const canEdit = isSuperadmin || currentRole === "org_owner" || currentRole === "org_admin";

  useEffect(() => {
    if (currentOrg) {
      setOrgName(currentOrg.name);
      fetchMembers();
    }
  }, [currentOrg]);

  const fetchMembers = async () => {
    if (!currentOrg) return;
    setLoadingMembers(true);

    try {
      const { data, error } = await supabase
        .from("org_members")
        .select("id, user_id, role")
        .eq("org_id", currentOrg.id)
        .eq("is_active", true);

      if (error) throw error;

      // Fetch user details separately
      const userIds = (data || []).map((m) => m.user_id);
      const { data: usersData } = await supabase
        .from("app_users")
        .select("id, name, email")
        .in("id", userIds);

      const usersMap = new Map(usersData?.map((u) => [u.id, u]));

      const formattedMembers: OrgMember[] = (data || []).map((m) => {
        const user = usersMap.get(m.user_id);
        return {
          id: m.id,
          userId: m.user_id,
          userName: user?.name || null,
          userEmail: user?.email || null,
          role: m.role,
        };
      });

      setMembers(formattedMembers);
    } catch (error) {
      console.error("Error fetching members:", error);
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleSave = async () => {
    if (!currentOrg || !orgName.trim()) return;
    setIsSaving(true);

    try {
      const { error } = await supabase
        .from("organizations")
        .update({ name: orgName })
        .eq("id", currentOrg.id);

      if (error) throw error;

      toast.success("Organização atualizada!");
      setIsEditing(false);
      refreshOrganizations();
    } catch (error: any) {
      console.error("Error saving organization:", error);
      toast.error(error.message || "Erro ao salvar");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (currentOrg) {
      setOrgName(currentOrg.name);
    }
    setIsEditing(false);
  };

  if (!currentOrg) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageHeader
        title="Configurações da Organização"
        description="Gerencie sua organização e membros"
        actions={
          canEdit && !isEditing ? (
            <Button onClick={() => setIsEditing(true)}>
              <Pencil className="h-4 w-4 mr-2" />
              Editar
            </Button>
          ) : null
        }
      />

      <div className="space-y-6">
        {/* Org Settings */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">Informações da Organização</h3>
          </div>

          {isEditing ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nome da organização</Label>
                <Input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Nome da organização"
                />
              </div>
              <div className="flex gap-2 pt-4">
                <Button onClick={handleSave} disabled={isSaving}>
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Salvar
                </Button>
                <Button variant="outline" onClick={handleCancel} disabled={isSaving}>
                  <X className="h-4 w-4 mr-2" />
                  Cancelar
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Nome</p>
                <p className="font-medium">{currentOrg.name}</p>
              </div>
              {currentOrg.slug && (
                <div>
                  <p className="text-sm text-muted-foreground">Slug</p>
                  <p className="font-medium">{currentOrg.slug}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Members Section */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Users className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">Membros da Organização</h3>
          </div>

          {loadingMembers ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : members.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">Nenhum membro encontrado</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{member.userName || "Sem nome"}</p>
                        <p className="text-sm text-muted-foreground">{member.userEmail}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {ORG_ROLES[member.role]?.label || member.role}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
