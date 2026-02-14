import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/contexts/AccountContext";
import { useOrg } from "@/contexts/OrgContext";
import { AccountLayout } from "@/components/layouts/AccountLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Users, Plus, Loader2, MoreHorizontal, Trash2, Shield, Settings2, Mail, Link2, Copy, Check } from "lucide-react";
import { ACCOUNT_ROLES } from "@/lib/constants";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FEATURE_PERMISSIONS, PERMISSION_GROUPS, getEffectivePermissions } from "@/lib/permissions";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type AccountRole = Database["public"]["Enums"]["account_role"];

interface AccountMember {
  id: string;
  user_id: string;
  role: AccountRole;
  is_active: boolean;
  user_name: string | null;
  user_email: string | null;
  permissions: Record<string, boolean> | null;
}

interface OrgMember {
  id: string;
  user_id: string;
  name: string | null;
  email: string | null;
}

export default function AccountMembersPage() {
  const { accountId } = useParams<{ accountId: string }>();
  const { currentAccount, isAccountAdmin } = useAccount();
  const { currentOrg } = useOrg();
  const queryClient = useQueryClient();
  
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<AccountRole>("account_member");
  const [permSheetMember, setPermSheetMember] = useState<AccountMember | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<AccountRole>("account_member");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  // Fetch current account members
  const { data: members, isLoading: membersLoading } = useQuery({
    queryKey: ["account-members", accountId],
    queryFn: async (): Promise<AccountMember[]> => {
      if (!accountId) return [];

      const { data, error } = await supabase
        .from("account_members")
        .select(`
          id,
          user_id,
          role,
          is_active,
          permissions,
          app_users!inner (
            name,
            email
          )
        `)
        .eq("account_id", accountId)
        .eq("is_active", true);

      if (error) throw error;

      return (data || []).map((m: any) => ({
        id: m.id,
        user_id: m.user_id,
        role: m.role,
        is_active: m.is_active,
        user_name: m.app_users?.name || null,
        user_email: m.app_users?.email || null,
        permissions: m.permissions || null,
      }));
    },
    enabled: !!accountId,
  });

  // Fetch org members who aren't already account members
  const { data: availableOrgMembers, isLoading: orgMembersLoading } = useQuery({
    queryKey: ["available-org-members", currentOrg?.id, accountId],
    queryFn: async (): Promise<OrgMember[]> => {
      if (!currentOrg?.id || !accountId) return [];

      const { data: orgMembers, error: orgError } = await supabase
        .from("org_members")
        .select(`
          id,
          user_id,
          app_users!inner (
            name,
            email
          )
        `)
        .eq("org_id", currentOrg.id)
        .eq("is_active", true);

      if (orgError) throw orgError;

      const memberUserIds = new Set(members?.map((m) => m.user_id) || []);

      return (orgMembers || [])
        .filter((om: any) => !memberUserIds.has(om.user_id))
        .map((om: any) => ({
          id: om.id,
          user_id: om.user_id,
          name: om.app_users?.name || null,
          email: om.app_users?.email || null,
        }));
    },
    enabled: !!currentOrg?.id && !!accountId && !!members,
  });

  const addMember = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AccountRole }) => {
      if (!accountId || !currentOrg?.id) throw new Error("Conta não selecionada");

      const { error } = await supabase.from("account_members").insert({
        account_id: accountId,
        user_id: userId,
        role,
        is_active: true,
      });

      if (error) throw error;
      await supabase.rpc("update_org_usage", { _org_id: currentOrg.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["account-members", accountId] });
      queryClient.invalidateQueries({ queryKey: ["available-org-members"] });
      toast.success("Membro adicionado com sucesso!");
      setIsAddDialogOpen(false);
      setSelectedUserId("");
      setSelectedRole("account_member");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao adicionar membro");
    },
  });

  const removeMember = useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase
        .from("account_members")
        .update({ is_active: false })
        .eq("id", memberId);

      if (error) throw error;
      if (currentOrg?.id) {
        await supabase.rpc("update_org_usage", { _org_id: currentOrg.id });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["account-members", accountId] });
      queryClient.invalidateQueries({ queryKey: ["available-org-members"] });
      toast.success("Membro removido");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao remover membro");
    },
  });

  const updatePermissions = useMutation({
    mutationFn: async ({ memberId, permissions }: { memberId: string; permissions: Record<string, boolean> }) => {
      const { error } = await supabase
        .from("account_members")
        .update({ permissions })
        .eq("id", memberId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["account-members", accountId] });
      toast.success("Permissões atualizadas!");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao atualizar permissões");
    },
  });

  const updateRole = useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: AccountRole }) => {
      const { error } = await supabase
        .from("account_members")
        .update({ role, permissions: {} })
        .eq("id", memberId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["account-members", accountId] });
      toast.success("Função atualizada!");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao atualizar função");
    },
  });

  const handleAddMember = () => {
    if (!selectedUserId) {
      toast.error("Selecione um usuário");
      return;
    }
    addMember.mutate({ userId: selectedUserId, role: selectedRole });
  };

  const createAccountInvite = useMutation({
    mutationFn: async ({ email, role }: { email: string | null; role: AccountRole }) => {
      if (!accountId) throw new Error("Conta não selecionada");
      const { data, error } = await supabase.rpc("create_account_invite", {
        _account_id: accountId,
        _email: email,
        _role: role,
      });
      if (error) throw error;
      return data as { success: boolean; token: string };
    },
    onSuccess: (data) => {
      const slug = currentOrg?.slug || "org";
      const link = `${window.location.origin}/invite/${slug}/${(data as any).token}`;
      setInviteLink(link);
      toast.success("Convite criado com sucesso!");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao criar convite");
    },
  });

  const handleCreateInvite = () => {
    createAccountInvite.mutate({
      email: inviteEmail.trim() || null,
      role: inviteRole,
    });
  };

  const handleCopyLink = async () => {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const resetInviteForm = () => {
    setInviteEmail("");
    setInviteRole("account_member");
    setInviteLink(null);
    setLinkCopied(false);
  };

  const handleTogglePermission = (member: AccountMember, permKey: string, newValue: boolean) => {
    const currentPerms = member.permissions || {};
    const updatedPerms = { ...currentPerms, [permKey]: newValue };
    updatePermissions.mutate({ memberId: member.id, permissions: updatedPerms });
    
    // Optimistically update the sheet member
    if (permSheetMember?.id === member.id) {
      setPermSheetMember({ ...member, permissions: updatedPerms });
    }
  };

  const getRoleBadge = (role: AccountRole) => {
    const roleInfo = ACCOUNT_ROLES[role];
    if (!roleInfo) return <Badge variant="outline">{role}</Badge>;
    return (
      <Badge variant={role === "account_admin" ? "default" : "secondary"}>
        {roleInfo.label}
      </Badge>
    );
  };

  const renderPermissionsSheet = () => {
    if (!permSheetMember) return null;
    
    const isAdmin = permSheetMember.role === "account_admin";
    const effectivePerms = getEffectivePermissions(
      permSheetMember.role,
      permSheetMember.permissions
    );

    return (
      <Sheet open={!!permSheetMember} onOpenChange={(open) => !open && setPermSheetMember(null)}>
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Permissões
            </SheetTitle>
            <SheetDescription>
              {permSheetMember.user_name || permSheetMember.user_email} — {ACCOUNT_ROLES[permSheetMember.role]?.label}
            </SheetDescription>
          </SheetHeader>

          {isAdmin && (
            <div className="mt-4 rounded-lg bg-muted p-3">
              <p className="text-sm text-muted-foreground">
                Administradores da conta têm acesso total a todas as funcionalidades.
              </p>
            </div>
          )}

          <div className="mt-6 space-y-6">
            {PERMISSION_GROUPS.map((group) => {
              const groupPerms = FEATURE_PERMISSIONS.filter((p) => p.group === group);
              return (
                <div key={group}>
                  <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    {group}
                  </h4>
                  <div className="space-y-3">
                    {groupPerms.map((perm) => {
                      const isEnabled = effectivePerms[perm.key] ?? false;
                      return (
                        <div key={perm.key} className="flex items-center justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">{perm.label}</p>
                            <p className="text-xs text-muted-foreground">{perm.description}</p>
                          </div>
                          <Switch
                            checked={isEnabled}
                            disabled={isAdmin || updatePermissions.isPending}
                            onCheckedChange={(checked) =>
                              handleTogglePermission(permSheetMember, perm.key, checked)
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                  <Separator className="mt-4" />
                </div>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    );
  };

  return (
    <AccountLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Membros da Conta</h1>
            <p className="text-muted-foreground">
              Gerencie os membros e permissões de {currentAccount?.name}
            </p>
          </div>
          {isAccountAdmin && (
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setIsInviteDialogOpen(true)}>
                <Mail className="h-4 w-4 mr-2" />
                Convidar
              </Button>
              <Button onClick={() => setIsAddDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Adicionar Membro
              </Button>
            </div>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Membros ({members?.length || 0})
            </CardTitle>
            <CardDescription>
              Clique em "Permissões" para configurar o acesso de cada membro.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {membersLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : members && members.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Função</TableHead>
                    {isAccountAdmin && <TableHead className="text-right">Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">
                        {member.user_name || "-"}
                      </TableCell>
                      <TableCell>{member.user_email || "-"}</TableCell>
                      <TableCell>
                        {isAccountAdmin && member.role !== "account_admin" ? (
                          <Select
                            value={member.role}
                            onValueChange={(v) =>
                              updateRole.mutate({ memberId: member.id, role: v as AccountRole })
                            }
                          >
                            <SelectTrigger className="w-36 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="account_admin">
                                {ACCOUNT_ROLES.account_admin.label}
                              </SelectItem>
                              <SelectItem value="account_member">
                                {ACCOUNT_ROLES.account_member.label}
                              </SelectItem>
                              <SelectItem value="account_viewer">
                                {ACCOUNT_ROLES.account_viewer.label}
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          getRoleBadge(member.role)
                        )}
                      </TableCell>
                      {isAccountAdmin && (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setPermSheetMember(member)}
                            >
                              <Settings2 className="h-4 w-4 mr-1" />
                              Permissões
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => removeMember.mutate(member.id)}
                                  className="text-destructive"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Remover
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Nenhum membro encontrado</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Member Dialog */}
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Adicionar Membro</DialogTitle>
              <DialogDescription>
                Selecione um membro da organização para adicionar a esta conta.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Usuário</label>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um usuário" />
                  </SelectTrigger>
                  <SelectContent>
                    {orgMembersLoading ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    ) : availableOrgMembers && availableOrgMembers.length > 0 ? (
                      availableOrgMembers.map((om) => (
                        <SelectItem key={om.user_id} value={om.user_id}>
                          {om.name || om.email || om.user_id}
                        </SelectItem>
                      ))
                    ) : (
                      <div className="text-center py-4 text-muted-foreground text-sm">
                        Todos os membros da organização já estão nesta conta
                      </div>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Função</label>
                <Select 
                  value={selectedRole} 
                  onValueChange={(v) => setSelectedRole(v as AccountRole)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="account_admin">
                      {ACCOUNT_ROLES.account_admin.label}
                    </SelectItem>
                    <SelectItem value="account_member">
                      {ACCOUNT_ROLES.account_member.label}
                    </SelectItem>
                    <SelectItem value="account_viewer">
                      {ACCOUNT_ROLES.account_viewer.label}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                Cancelar
              </Button>
              <Button 
                onClick={handleAddMember} 
                disabled={addMember.isPending || !selectedUserId}
              >
                {addMember.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Adicionando...
                  </>
                ) : (
                  "Adicionar"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Invite Dialog */}
        <Dialog open={isInviteDialogOpen} onOpenChange={(v) => { setIsInviteDialogOpen(v); if (!v) resetInviteForm(); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Convidar para {currentAccount?.name}</DialogTitle>
              <DialogDescription>
                Envie um convite por email para adicionar alguém diretamente a esta conta.
              </DialogDescription>
            </DialogHeader>
            {inviteLink ? (
              <div className="space-y-4 py-4">
                <div className="rounded-lg border bg-muted/50 p-4 space-y-3">
                  <p className="text-sm font-medium">Link de convite criado!</p>
                  <div className="flex items-center gap-2">
                    <Input value={inviteLink} readOnly className="text-xs" />
                    <Button size="icon" variant="outline" onClick={handleCopyLink}>
                      {linkCopied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    O link expira em 14 dias. Compartilhe com a pessoa convidada.
                  </p>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => { setIsInviteDialogOpen(false); resetInviteForm(); }}>
                    Fechar
                  </Button>
                  <Button onClick={resetInviteForm}>
                    <Mail className="h-4 w-4 mr-2" />
                    Novo Convite
                  </Button>
                </DialogFooter>
              </div>
            ) : (
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Email (opcional)</Label>
                  <Input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="email@exemplo.com"
                  />
                  <p className="text-xs text-muted-foreground">
                    Sem email, qualquer pessoa com o link poderá aceitar.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Função na conta</Label>
                  <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as AccountRole)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="account_admin">{ACCOUNT_ROLES.account_admin.label}</SelectItem>
                      <SelectItem value="account_member">{ACCOUNT_ROLES.account_member.label}</SelectItem>
                      <SelectItem value="account_viewer">{ACCOUNT_ROLES.account_viewer.label}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => { setIsInviteDialogOpen(false); resetInviteForm(); }}>
                    Cancelar
                  </Button>
                  <Button onClick={handleCreateInvite} disabled={createAccountInvite.isPending}>
                    {createAccountInvite.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Link2 className="h-4 w-4 mr-2" />
                    )}
                    Gerar Convite
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Permissions Sheet */}
        {renderPermissionsSheet()}
      </div>
    </AccountLayout>
  );
}
