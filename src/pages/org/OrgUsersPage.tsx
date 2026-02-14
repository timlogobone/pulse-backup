import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/contexts/OrgContext";
import { OrgLayout } from "@/components/layouts/OrgLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, Mail, Loader2, MoreHorizontal, Trash2, Settings2, Store } from "lucide-react";
import { ORG_ROLES, ACCOUNT_ROLES } from "@/lib/constants";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type OrgRole = Database["public"]["Enums"]["org_role"];
type AccountRole = Database["public"]["Enums"]["account_role"];

interface OrgMember {
  id: string;
  userId: string;
  role: OrgRole;
  isActive: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    email: string | null;
    avatarUrl: string | null;
  };
}

interface OrgAccount {
  id: string;
  name: string;
}

interface AccountAccess {
  accountId: string;
  role: AccountRole;
  membershipId?: string;
}

export default function OrgUsersPage() {
  const { currentOrg, isOrgAdmin } = useOrg();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedMember, setSelectedMember] = useState<OrgMember | null>(null);
  const [accessSheet, setAccessSheet] = useState(false);
  const [pendingAccess, setPendingAccess] = useState<Record<string, AccountRole | null>>({});
  const [isSaving, setIsSaving] = useState(false);

  // Fetch org members
  const { data: members, isLoading } = useQuery({
    queryKey: ["org-members", currentOrg?.id],
    queryFn: async (): Promise<OrgMember[]> => {
      if (!currentOrg?.id) return [];
      const { data, error } = await supabase
        .from("org_members")
        .select(`id, user_id, role, is_active, created_at, app_users!inner (id, name, email, avatar_url)`)
        .eq("org_id", currentOrg.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []).map((m: any) => ({
        id: m.id,
        userId: m.user_id,
        role: m.role,
        isActive: m.is_active,
        createdAt: m.created_at,
        user: {
          id: m.app_users?.id || "",
          name: m.app_users?.name,
          email: m.app_users?.email,
          avatarUrl: m.app_users?.avatar_url,
        },
      }));
    },
    enabled: !!currentOrg?.id,
  });

  // Fetch all accounts in org
  const { data: orgAccounts } = useQuery({
    queryKey: ["org-accounts-list", currentOrg?.id],
    queryFn: async (): Promise<OrgAccount[]> => {
      if (!currentOrg?.id) return [];
      const { data, error } = await supabase
        .from("ecommerce_accounts")
        .select("id, name")
        .eq("org_id", currentOrg.id)
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentOrg?.id,
  });

  // Fetch account memberships for selected member
  const { data: memberAccess, isLoading: accessLoading } = useQuery({
    queryKey: ["member-account-access", selectedMember?.userId, currentOrg?.id],
    queryFn: async (): Promise<AccountAccess[]> => {
      if (!selectedMember?.userId || !currentOrg?.id || !orgAccounts) return [];
      const accountIds = orgAccounts.map(a => a.id);
      if (accountIds.length === 0) return [];
      const { data, error } = await supabase
        .from("account_members")
        .select("id, account_id, role")
        .eq("user_id", selectedMember.userId)
        .eq("is_active", true)
        .in("account_id", accountIds);
      if (error) throw error;
      return (data || []).map(d => ({
        accountId: d.account_id,
        role: d.role,
        membershipId: d.id,
      }));
    },
    enabled: !!selectedMember?.userId && !!orgAccounts && orgAccounts.length > 0,
  });

  // Fetch account member counts for table display
  const { data: memberCounts } = useQuery({
    queryKey: ["member-account-counts", currentOrg?.id, members?.map(m => m.userId)],
    queryFn: async (): Promise<Record<string, number>> => {
      if (!currentOrg?.id || !members || !orgAccounts) return {};
      const accountIds = orgAccounts.map(a => a.id);
      if (accountIds.length === 0) return {};
      const userIds = members.map(m => m.userId);
      const { data, error } = await supabase
        .from("account_members")
        .select("user_id, account_id")
        .eq("is_active", true)
        .in("user_id", userIds)
        .in("account_id", accountIds);
      if (error) return {};
      const counts: Record<string, number> = {};
      for (const d of data || []) {
        counts[d.user_id] = (counts[d.user_id] || 0) + 1;
      }
      return counts;
    },
    enabled: !!members && !!orgAccounts,
  });

  // Initialize pending access when sheet opens
  const openAccessSheet = (member: OrgMember) => {
    setSelectedMember(member);
    setAccessSheet(true);
    setPendingAccess({});
  };

  // When memberAccess loads, sync pendingAccess
  React.useEffect(() => {
    if (!memberAccess || !accessSheet) return;
    const initial: Record<string, AccountRole | null> = {};
    for (const a of orgAccounts || []) {
      const existing = memberAccess.find(ma => ma.accountId === a.id);
      initial[a.id] = existing ? existing.role : null;
    }
    setPendingAccess(initial);
  }, [memberAccess, accessSheet, orgAccounts]);

  const handleToggleAccess = (accountId: string, checked: boolean) => {
    setPendingAccess(prev => ({
      ...prev,
      [accountId]: checked ? "account_member" : null,
    }));
  };

  const handleRoleChange = (accountId: string, role: AccountRole) => {
    setPendingAccess(prev => ({ ...prev, [accountId]: role }));
  };

  const handleSaveAccess = async () => {
    if (!selectedMember || !currentOrg) return;
    setIsSaving(true);
    try {
      for (const [accountId, role] of Object.entries(pendingAccess)) {
        const existing = memberAccess?.find(ma => ma.accountId === accountId);
        if (role === null && existing) {
          // Remove access
          await supabase
            .from("account_members")
            .update({ is_active: false })
            .eq("id", existing.membershipId!);
        } else if (role !== null && !existing) {
          // Add access
          await supabase
            .from("account_members")
            .insert({
              account_id: accountId,
              user_id: selectedMember.userId,
              role,
              is_active: true,
            });
        } else if (role !== null && existing && existing.role !== role) {
          // Update role
          await supabase
            .from("account_members")
            .update({ role })
            .eq("id", existing.membershipId!);
        }
      }
      // Update org usage
      await supabase.rpc("update_org_usage", { _org_id: currentOrg.id });
      queryClient.invalidateQueries({ queryKey: ["member-account-access"] });
      queryClient.invalidateQueries({ queryKey: ["member-account-counts"] });
      toast.success("Acessos atualizados com sucesso!");
      setAccessSheet(false);
    } catch (error: any) {
      toast.error(error.message || "Erro ao salvar acessos");
    } finally {
      setIsSaving(false);
    }
  };

  const updateRole = useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: OrgRole }) => {
      const { error } = await supabase.from("org_members").update({ role }).eq("id", memberId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["org-members", currentOrg?.id] });
      toast.success("Função atualizada!");
    },
    onError: (error: any) => toast.error(error.message || "Erro ao atualizar função"),
  });

  const removeMember = useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase.from("org_members").update({ is_active: false }).eq("id", memberId);
      if (error) throw error;
      if (currentOrg?.id) await supabase.rpc("update_org_usage", { _org_id: currentOrg.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["org-members", currentOrg?.id] });
      toast.success("Membro removido da organização");
    },
    onError: (error: any) => toast.error(error.message || "Erro ao remover membro"),
  });

  const getInitials = (name?: string | null, email?: string | null) => {
    if (name) return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
    return email?.slice(0, 2).toUpperCase() || "U";
  };

  const getRoleBadge = (role: string) => {
    const roleInfo = ORG_ROLES[role as keyof typeof ORG_ROLES];
    return <Badge variant={role === "org_owner" ? "default" : "secondary"}>{roleInfo?.label || role}</Badge>;
  };

  return (
    <OrgLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Usuários da Organização</h1>
            <p className="text-muted-foreground">Gerencie os membros de {currentOrg?.name}</p>
          </div>
          {isOrgAdmin && (
            <Button onClick={() => navigate("/org/invites")}>
              <Mail className="h-4 w-4 mr-2" />
              Convidar Usuário
            </Button>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Membros ({members?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : members && members.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Função</TableHead>
                    <TableHead>Contas</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Membro desde</TableHead>
                    {isOrgAdmin && <TableHead className="text-right">Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                            <AvatarImage src={member.user.avatarUrl || undefined} />
                            <AvatarFallback>{getInitials(member.user.name, member.user.email)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium">{member.user.name || "Sem nome"}</div>
                            <div className="text-sm text-muted-foreground">{member.user.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {isOrgAdmin && member.role !== "org_owner" ? (
                          <Select
                            value={member.role}
                            onValueChange={(v) => updateRole.mutate({ memberId: member.id, role: v as OrgRole })}
                          >
                            <SelectTrigger className="w-36 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="org_admin">{ORG_ROLES.org_admin.label}</SelectItem>
                              <SelectItem value="org_member">{ORG_ROLES.org_member.label}</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          getRoleBadge(member.role)
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono">
                          {memberCounts?.[member.userId] || 0} / {orgAccounts?.length || 0}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={member.isActive ? "default" : "secondary"}>
                          {member.isActive ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(member.createdAt), "dd MMM yyyy", { locale: ptBR })}
                      </TableCell>
                      {isOrgAdmin && (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {member.role !== "org_owner" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openAccessSheet(member)}
                              >
                                <Settings2 className="h-4 w-4 mr-1" />
                                Acessos
                              </Button>
                            )}
                            {member.role !== "org_owner" && (
                              <AlertDialog>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon">
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <AlertDialogTrigger asChild>
                                      <DropdownMenuItem className="text-destructive">
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        Remover
                                      </DropdownMenuItem>
                                    </AlertDialogTrigger>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Remover membro?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      {member.user.name || member.user.email} será removido da organização e perderá acesso a todas as contas.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => removeMember.mutate(member.id)}
                                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      Remover
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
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
      </div>

      {/* Access Management Sheet */}
      <Sheet open={accessSheet} onOpenChange={setAccessSheet}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5" />
              Gerenciar Acessos
            </SheetTitle>
            <SheetDescription>
              Defina quais contas <strong>{selectedMember?.user.name || selectedMember?.user.email}</strong> pode acessar e com qual papel.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-4">
            {accessLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : orgAccounts && orgAccounts.length > 0 ? (
              orgAccounts.map((account) => {
                const currentRole = pendingAccess[account.id];
                const hasAccess = currentRole !== null && currentRole !== undefined;
                return (
                  <div
                    key={account.id}
                    className="flex items-center gap-4 rounded-lg border p-4"
                  >
                    <Checkbox
                      id={`access-${account.id}`}
                      checked={hasAccess}
                      onCheckedChange={(checked) =>
                        handleToggleAccess(account.id, !!checked)
                      }
                    />
                    <div className="flex-1 min-w-0">
                      <Label
                        htmlFor={`access-${account.id}`}
                        className="flex items-center gap-2 font-medium cursor-pointer"
                      >
                        <Store className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        <span className="truncate">{account.name}</span>
                      </Label>
                    </div>
                    {hasAccess && (
                      <Select
                        value={currentRole}
                        onValueChange={(v) =>
                          handleRoleChange(account.id, v as AccountRole)
                        }
                      >
                        <SelectTrigger className="w-36 h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="account_admin">Admin</SelectItem>
                          <SelectItem value="account_member">Membro</SelectItem>
                          <SelectItem value="account_viewer">Visualizador</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Store className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Nenhuma conta na organização</p>
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAccessSheet(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveAccess} disabled={isSaving}>
              {isSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salvar Acessos
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </OrgLayout>
  );
}
