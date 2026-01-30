import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/contexts/AccountContext";
import { useOrg } from "@/contexts/OrgContext";
import { AccountLayout } from "@/components/layouts/AccountLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Users, Plus, Loader2, MoreHorizontal, Trash2 } from "lucide-react";
import { ACCOUNT_ROLES } from "@/lib/constants";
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
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<AccountRole>("account_member");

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
      }));
    },
    enabled: !!accountId,
  });

  // Fetch org members who aren't already account members
  const { data: availableOrgMembers, isLoading: orgMembersLoading } = useQuery({
    queryKey: ["available-org-members", currentOrg?.id, accountId],
    queryFn: async (): Promise<OrgMember[]> => {
      if (!currentOrg?.id || !accountId) return [];

      // Get all org members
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

      // Get current account member user_ids
      const memberUserIds = new Set(members?.map((m) => m.user_id) || []);

      // Filter out users already in account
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

      // Update org usage
      await supabase.rpc("update_org_usage", { _org_id: currentOrg.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["account-members", accountId] });
      queryClient.invalidateQueries({ queryKey: ["available-org-members"] });
      queryClient.invalidateQueries({ queryKey: ["org-usage", currentOrg?.id] });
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

      // Update org usage
      if (currentOrg?.id) {
        await supabase.rpc("update_org_usage", { _org_id: currentOrg.id });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["account-members", accountId] });
      queryClient.invalidateQueries({ queryKey: ["available-org-members"] });
      queryClient.invalidateQueries({ queryKey: ["org-usage", currentOrg?.id] });
      toast.success("Membro removido");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao remover membro");
    },
  });

  const handleAddMember = () => {
    if (!selectedUserId) {
      toast.error("Selecione um usuário");
      return;
    }
    addMember.mutate({ userId: selectedUserId, role: selectedRole });
  };

  const getRoleBadge = (role: AccountRole) => {
    const roleInfo = ACCOUNT_ROLES[role];
    if (!roleInfo) return <Badge variant="outline">{role}</Badge>;

    return (
      <Badge 
        variant={role === "account_admin" ? "default" : "secondary"}
      >
        {roleInfo.label}
      </Badge>
    );
  };

  return (
    <AccountLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Membros da Conta</h1>
            <p className="text-muted-foreground">
              Gerencie os membros de {currentAccount?.name}
            </p>
          </div>
          {isAccountAdmin && (
            <Button onClick={() => setIsAddDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Adicionar Membro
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
                      <TableCell>{getRoleBadge(member.role)}</TableCell>
                      {isAccountAdmin && (
                        <TableCell className="text-right">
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
      </div>
    </AccountLayout>
  );
}
