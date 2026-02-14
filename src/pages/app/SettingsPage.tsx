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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ECOMMERCE_PLATFORMS, ACCOUNT_ROLES, ECOMMERCE_SEGMENTS } from "@/lib/constants";
import { Camera, Loader2, Pencil, Save, X, Users, Shield } from "lucide-react";
import { AccountLogoUpload } from "@/components/org/AccountLogoUpload";
import { MemberPermissionsSheet } from "@/components/settings/MemberPermissionsSheet";
import type { Database } from "@/integrations/supabase/types";

type AccountRole = Database["public"]["Enums"]["account_role"];

interface AccountMember {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  role: AccountRole;
  permissions: Record<string, boolean> | null;
}

export default function SettingsPage() {
  const { currentAccount, refreshAccounts, getCurrentAccountRole } = useApp();
  const { isSuperadmin } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [members, setMembers] = useState<AccountMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [permSheetMember, setPermSheetMember] = useState<AccountMember | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    platform: "",
    timezone: "",
    currency: "",
    segment: "",
  });

  const currentRole = getCurrentAccountRole();
  const canEdit = isSuperadmin || currentRole === "account_admin";

  useEffect(() => {
    if (currentAccount) {
      setFormData({
        name: currentAccount.name || "",
        platform: currentAccount.platform || "none",
        timezone: currentAccount.timezone || "",
        currency: currentAccount.currency || "",
        segment: (currentAccount as any).segment || "fashion",
      });
      fetchMembers();
    }
  }, [currentAccount]);

  const fetchMembers = async () => {
    if (!currentAccount) return;
    setLoadingMembers(true);

    try {
      const { data, error } = await supabase
        .from("account_members")
        .select("id, user_id, role, permissions")
        .eq("account_id", currentAccount.id)
        .eq("is_active", true);

      if (error) throw error;

      // Fetch user details separately
      const userIds = (data || []).map((m) => m.user_id);
      const { data: usersData } = await supabase
        .from("app_users")
        .select("id, name, email")
        .in("id", userIds);

      const usersMap = new Map(usersData?.map((u) => [u.id, u]));

      const formattedMembers: AccountMember[] = (data || []).map((m) => {
        const user = usersMap.get(m.user_id);
        return {
          id: m.id,
          userId: m.user_id,
          userName: user?.name || null,
          userEmail: user?.email || null,
          role: m.role,
          permissions: (m.permissions as Record<string, boolean>) || null,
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
    if (!currentAccount) return;
    setIsSaving(true);

    try {
      const { error } = await supabase
        .from("ecommerce_accounts")
        .update({
          name: formData.name,
          platform: formData.platform === "none" ? null : formData.platform || null,
          timezone: formData.timezone,
          currency: formData.currency,
          segment: formData.segment || "fashion",
        })
        .eq("id", currentAccount.id);

      if (error) throw error;

      toast.success("Conta atualizada com sucesso!");
      setIsEditing(false);
      refreshAccounts();
    } catch (error: any) {
      console.error("Error saving account:", error);
      toast.error(error.message || "Erro ao salvar");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (currentAccount) {
      setFormData({
        name: currentAccount.name || "",
        platform: currentAccount.platform || "none",
        timezone: currentAccount.timezone || "",
        currency: currentAccount.currency || "",
        segment: (currentAccount as any).segment || "fashion",
      });
    }
    setIsEditing(false);
  };

  if (!currentAccount) {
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
        title="Configurações"
        description="Configure sua conta e-commerce"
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
        {/* Account Logo */}
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold mb-4">Logo da Conta</h3>
          <div className="flex items-center gap-5">
            <AccountLogoUpload
              accountId={currentAccount.id}
              logoUrl={(currentAccount as any).logo_url ?? null}
              accountName={currentAccount.name}
              size="lg"
              editable={canEdit}
              onUploaded={() => refreshAccounts()}
            />
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {(currentAccount as any).logo_url ? "Logo da conta" : "Sem logo definido"}
              </p>
              <p className="text-xs text-muted-foreground">
                {canEdit
                  ? "Clique no ícone para enviar ou trocar o logo. Você poderá recortar a imagem antes de salvar."
                  : "Apenas administradores podem alterar o logo."}
              </p>
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    const input = document.querySelector<HTMLInputElement>('input[type="file"][accept*="image"]');
                    input?.click();
                  }}
                >
                  <Camera className="h-3.5 w-3.5 mr-1.5" />
                  {(currentAccount as any).logo_url ? "Trocar Logo" : "Adicionar Logo"}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Account Settings */}
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold mb-4">Informações da Conta</h3>
          
          {isEditing ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Nome da conta</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Nome da conta"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Plataforma</Label>
                  <Select
                    value={formData.platform}
                    onValueChange={(v) => setFormData({ ...formData, platform: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione a plataforma" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Nenhuma</SelectItem>
                      {ECOMMERCE_PLATFORMS.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Timezone</Label>
                  <Select
                    value={formData.timezone}
                    onValueChange={(v) => setFormData({ ...formData, timezone: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="America/Sao_Paulo">America/Sao_Paulo</SelectItem>
                      <SelectItem value="America/New_York">America/New_York</SelectItem>
                      <SelectItem value="Europe/London">Europe/London</SelectItem>
                      <SelectItem value="UTC">UTC</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Moeda</Label>
                  <Select
                    value={formData.currency}
                    onValueChange={(v) => setFormData({ ...formData, currency: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BRL">BRL - Real</SelectItem>
                      <SelectItem value="USD">USD - Dólar</SelectItem>
                      <SelectItem value="EUR">EUR - Euro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Segmento de Mercado</Label>
                  <Select
                    value={formData.segment}
                    onValueChange={(v) => setFormData({ ...formData, segment: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o segmento" />
                    </SelectTrigger>
                    <SelectContent>
                      {ECOMMERCE_SEGMENTS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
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
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted-foreground">Nome da conta</p>
                <p className="font-medium">{currentAccount.name}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Plataforma</p>
                <p className="font-medium">{currentAccount.platform || "Não configurada"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Timezone</p>
                <p className="font-medium">{currentAccount.timezone}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Moeda</p>
                <p className="font-medium">{currentAccount.currency}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Segmento</p>
                <p className="font-medium">
                  {ECOMMERCE_SEGMENTS.find(s => s.value === (currentAccount as any).segment)?.label || "Moda e Acessórios"}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Members Section */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Users className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">Membros da Conta</h3>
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
                  {canEdit && <TableHead className="text-right">Permissões</TableHead>}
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
                        {ACCOUNT_ROLES[member.role]?.label || member.role}
                      </Badge>
                    </TableCell>
                    {canEdit && (
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPermSheetMember(member)}
                        >
                          <Shield className="h-4 w-4 mr-1.5" />
                          Gerenciar
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Permissions Sheet */}
        {permSheetMember && (
          <MemberPermissionsSheet
            open={!!permSheetMember}
            onOpenChange={(open) => !open && setPermSheetMember(null)}
            memberId={permSheetMember.id}
            memberName={permSheetMember.userName}
            memberEmail={permSheetMember.userEmail}
            memberRole={permSheetMember.role}
            currentPermissions={permSheetMember.permissions}
            onSaved={() => fetchMembers()}
          />
        )}
      </div>
    </AppLayout>
  );
}
