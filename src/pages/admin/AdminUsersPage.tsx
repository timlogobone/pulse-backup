import React, { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layouts/AdminLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState, EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  Search,
  MoreHorizontal,
  CheckCircle,
  XCircle,
  Ban,
  Loader2,
  Building2,
  Plus,
  Store,
} from "lucide-react";
import { formatDate, ORG_ROLES, ACCOUNT_ROLES } from "@/lib/constants";
import type { Database } from "@/integrations/supabase/types";

type OrgRole = Database["public"]["Enums"]["org_role"];
type AccountRole = Database["public"]["Enums"]["account_role"];
type Organization = Database["public"]["Tables"]["organizations"]["Row"];
type EcommerceAccount = Database["public"]["Tables"]["ecommerce_accounts"]["Row"];

interface UserWithAccess {
  id: string;
  authUserId: string;
  name: string | null;
  email: string | null;
  status: "pending" | "approved" | "blocked";
  createdAt: string;
}

interface AccountAssignment {
  accountId: string;
  accountName: string;
  role: AccountRole;
  selected: boolean;
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserWithAccess[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("pending");
  
  // Approval dialog state
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserWithAccess | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Org selection
  const [allOrgs, setAllOrgs] = useState<Organization[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const [createNewOrg, setCreateNewOrg] = useState(true);
  const [newOrgName, setNewOrgName] = useState("");
  const [selectedOrgRole, setSelectedOrgRole] = useState<OrgRole>("org_member");
  
  // Account selection
  const [orgAccounts, setOrgAccounts] = useState<EcommerceAccount[]>([]);
  const [accountAssignments, setAccountAssignments] = useState<AccountAssignment[]>([]);
  const [createNewAccount, setCreateNewAccount] = useState(true);
  const [newAccountName, setNewAccountName] = useState("Minha Loja");
  const [newAccountRole, setNewAccountRole] = useState<AccountRole>("account_admin");

  useEffect(() => {
    fetchUsers();
    fetchOrgs();
  }, []);

  // Fetch org accounts when selected org changes
  useEffect(() => {
    if (selectedOrgId && !createNewOrg) {
      fetchOrgAccounts(selectedOrgId);
    } else {
      setOrgAccounts([]);
      setAccountAssignments([]);
    }
  }, [selectedOrgId, createNewOrg]);

  const fetchUsers = async () => {
    try {
      // Query 1: Fetch all app_users
      const { data: appUsersData, error: usersError } = await supabase
        .from("app_users")
        .select("id, auth_user_id, name, email, created_at")
        .order("created_at", { ascending: false });

      if (usersError) throw usersError;

      // Query 2: Fetch all user_access
      const { data: accessData, error: accessError } = await supabase
        .from("user_access")
        .select("auth_user_id, status");

      if (accessError) throw accessError;

      // Combine the data
      const accessMap = new Map(accessData?.map((a) => [a.auth_user_id, a.status]));

      const formattedUsers: UserWithAccess[] = (appUsersData || []).map((u) => ({
        id: u.id,
        authUserId: u.auth_user_id,
        name: u.name,
        email: u.email,
        status: accessMap.get(u.auth_user_id) || "pending",
        createdAt: u.created_at,
      }));

      setUsers(formattedUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      toast.error("Erro ao carregar usuários");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchOrgs = async () => {
    try {
      const { data, error } = await supabase
        .from("organizations")
        .select("*")
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      setAllOrgs(data || []);
    } catch (error) {
      console.error("Error fetching organizations:", error);
    }
  };

  const fetchOrgAccounts = async (orgId: string) => {
    try {
      const { data, error } = await supabase
        .from("ecommerce_accounts")
        .select("*")
        .eq("org_id", orgId)
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      
      setOrgAccounts(data || []);
      setAccountAssignments((data || []).map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        role: "account_member" as AccountRole,
        selected: false,
      })));
    } catch (error) {
      console.error("Error fetching accounts:", error);
    }
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = user.status === activeTab;
    return matchesSearch && matchesTab;
  });

  const handleApproveClick = (user: UserWithAccess) => {
    setSelectedUser(user);
    setNewOrgName(user.name ? `${user.name}'s Organization` : "Nova Organização");
    setCreateNewOrg(true);
    setSelectedOrgId("");
    setSelectedOrgRole("org_owner");
    setCreateNewAccount(true);
    setNewAccountName("Minha Loja");
    setNewAccountRole("account_admin");
    setAccountAssignments([]);
    setApproveDialogOpen(true);
  };

  const toggleAccountSelection = (accountId: string) => {
    setAccountAssignments((prev) =>
      prev.map((a) =>
        a.accountId === accountId ? { ...a, selected: !a.selected } : a
      )
    );
  };

  const updateAccountRole = (accountId: string, role: AccountRole) => {
    setAccountAssignments((prev) =>
      prev.map((a) =>
        a.accountId === accountId ? { ...a, role } : a
      )
    );
  };

  const handleApprove = async () => {
    if (!selectedUser) return;
    if (createNewOrg && !newOrgName.trim()) {
      toast.error("Informe o nome da organização");
      return;
    }
    if (!createNewOrg && !selectedOrgId) {
      toast.error("Selecione uma organização");
      return;
    }
    
    setIsSubmitting(true);

    try {
      let orgId = selectedOrgId;
      
      // 1. Create organization if needed
      if (createNewOrg) {
        const slug = newOrgName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");

        const { data: org, error: orgError } = await supabase
          .from("organizations")
          .insert({
            name: newOrgName,
            slug: `${slug}-${Date.now()}`,
            owner_auth_user_id: selectedUser.authUserId,
          })
          .select()
          .single();

        if (orgError) throw orgError;
        orgId = org.id;
      }

      // 2. Create org membership
      const { error: memberError } = await supabase
        .from("org_members")
        .insert({
          org_id: orgId,
          user_id: selectedUser.id,
          role: selectedOrgRole,
        });

      if (memberError) throw memberError;

      // 3. Handle account assignments
      if (createNewOrg || createNewAccount) {
        // Create new account
        const { data: account, error: accountError } = await supabase
          .from("ecommerce_accounts")
          .insert({
            org_id: orgId,
            name: newAccountName || "Minha Loja",
          })
          .select()
          .single();

        if (accountError) throw accountError;

        // Create account membership
        const { error: accountMemberError } = await supabase
          .from("account_members")
          .insert({
            account_id: account.id,
            user_id: selectedUser.id,
            role: newAccountRole,
          });

        if (accountMemberError) throw accountMemberError;
      }
      
      // Add selected existing accounts
      const selectedAccounts = accountAssignments.filter((a) => a.selected);
      if (selectedAccounts.length > 0) {
        const { error: accountMembersError } = await supabase
          .from("account_members")
          .insert(
            selectedAccounts.map((a) => ({
              account_id: a.accountId,
              user_id: selectedUser.id,
              role: a.role,
            }))
          );

        if (accountMembersError) throw accountMembersError;
      }

      // 4. Update user access to approved
      const { error: accessError } = await supabase
        .from("user_access")
        .update({
          status: "approved",
          approved_by: currentUser?.id,
          approved_at: new Date().toISOString(),
        })
        .eq("auth_user_id", selectedUser.authUserId);

      if (accessError) throw accessError;

      toast.success(`${selectedUser.name || selectedUser.email} foi aprovado!`);
      setApproveDialogOpen(false);
      setSelectedUser(null);
      fetchUsers();
      fetchOrgs();
    } catch (error: any) {
      console.error("Error approving user:", error);
      toast.error(error.message || "Erro ao aprovar usuário");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBlock = async (user: UserWithAccess) => {
    try {
      const { error } = await supabase
        .from("user_access")
        .update({ status: "blocked" })
        .eq("auth_user_id", user.authUserId);

      if (error) throw error;

      toast.success(`${user.name || user.email} foi bloqueado`);
      fetchUsers();
    } catch (error) {
      toast.error("Erro ao bloquear usuário");
    }
  };

  const handleUnblock = async (user: UserWithAccess) => {
    try {
      const { error } = await supabase
        .from("user_access")
        .update({ status: "approved" })
        .eq("auth_user_id", user.authUserId);

      if (error) throw error;

      toast.success(`${user.name || user.email} foi desbloqueado`);
      fetchUsers();
    } catch (error) {
      toast.error("Erro ao desbloquear usuário");
    }
  };

  const getTabCount = (status: string) => {
    return users.filter((u) => u.status === status).length;
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <LoadingState message="Carregando usuários..." />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageHeader
        title="Usuários"
        description="Gerencie aprovações e acessos de usuários"
      />

      <div className="space-y-6">
        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="pending" className="gap-2">
              Pendentes
              {getTabCount("pending") > 0 && (
                <span className="bg-warning/20 text-warning px-2 py-0.5 rounded-full text-xs">
                  {getTabCount("pending")}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="approved">
              Aprovados ({getTabCount("approved")})
            </TabsTrigger>
            <TabsTrigger value="blocked">
              Bloqueados ({getTabCount("blocked")})
            </TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="mt-6">
            {filteredUsers.length === 0 ? (
              <EmptyState
                icon="generic"
                title="Nenhum usuário encontrado"
                description={
                  activeTab === "pending"
                    ? "Não há usuários aguardando aprovação."
                    : `Não há usuários ${activeTab === "approved" ? "aprovados" : "bloqueados"}.`
                }
              />
            ) : (
              <div className="glass-card overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Usuário</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Cadastro</TableHead>
                      <TableHead className="w-[70px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{user.name || "Sem nome"}</p>
                            <p className="text-sm text-muted-foreground">
                              {user.email}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={user.status} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(user.createdAt)}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {user.status === "pending" && (
                                <DropdownMenuItem
                                  onClick={() => handleApproveClick(user)}
                                >
                                  <CheckCircle className="mr-2 h-4 w-4 text-success" />
                                  Aprovar
                                </DropdownMenuItem>
                              )}
                              {user.status === "pending" && (
                                <DropdownMenuItem
                                  onClick={() => handleBlock(user)}
                                  className="text-destructive"
                                >
                                  <XCircle className="mr-2 h-4 w-4" />
                                  Rejeitar
                                </DropdownMenuItem>
                              )}
                              {user.status === "approved" && (
                                <DropdownMenuItem
                                  onClick={() => handleBlock(user)}
                                  className="text-destructive"
                                >
                                  <Ban className="mr-2 h-4 w-4" />
                                  Bloquear
                                </DropdownMenuItem>
                              )}
                              {user.status === "blocked" && (
                                <DropdownMenuItem
                                  onClick={() => handleUnblock(user)}
                                >
                                  <CheckCircle className="mr-2 h-4 w-4 text-success" />
                                  Desbloquear
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Approve Dialog - Full Form */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Aprovar usuário</DialogTitle>
            <DialogDescription>
              Configure a organização, role e contas para o usuário
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="flex-1 pr-4">
            <div className="space-y-6 py-4">
              {/* User info */}
              <div className="glass-card p-4">
                <p className="font-medium">{selectedUser?.name || "Sem nome"}</p>
                <p className="text-sm text-muted-foreground">{selectedUser?.email}</p>
              </div>

              {/* Organization Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  <h3 className="font-semibold">Organização</h3>
                </div>
                
                <div className="flex items-center gap-4">
                  <Button
                    type="button"
                    variant={createNewOrg ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCreateNewOrg(true)}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Criar nova
                  </Button>
                  <Button
                    type="button"
                    variant={!createNewOrg ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCreateNewOrg(false)}
                    disabled={allOrgs.length === 0}
                  >
                    Usar existente
                  </Button>
                </div>

                {createNewOrg ? (
                  <div className="space-y-2">
                    <Label>Nome da nova organização</Label>
                    <Input
                      value={newOrgName}
                      onChange={(e) => setNewOrgName(e.target.value)}
                      placeholder="Nome da organização"
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label>Selecionar organização</Label>
                    <Select value={selectedOrgId} onValueChange={setSelectedOrgId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Escolha uma organização" />
                      </SelectTrigger>
                      <SelectContent>
                        {allOrgs.map((org) => (
                          <SelectItem key={org.id} value={org.id}>
                            {org.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Role na organização</Label>
                  <Select value={selectedOrgRole} onValueChange={(v) => setSelectedOrgRole(v as OrgRole)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(ORG_ROLES).map(([key, { label }]) => (
                        <SelectItem key={key} value={key}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              {/* Accounts Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Store className="h-5 w-5 text-primary" />
                  <h3 className="font-semibold">Contas E-commerce</h3>
                </div>

                {/* New account option */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="createNewAccount"
                    checked={createNewAccount}
                    onCheckedChange={(checked) => setCreateNewAccount(!!checked)}
                  />
                  <Label htmlFor="createNewAccount" className="cursor-pointer">
                    Criar nova conta e-commerce
                  </Label>
                </div>

                {createNewAccount && (
                  <div className="ml-6 space-y-3 p-3 border border-border rounded-lg">
                    <div className="space-y-2">
                      <Label>Nome da conta</Label>
                      <Input
                        value={newAccountName}
                        onChange={(e) => setNewAccountName(e.target.value)}
                        placeholder="Nome da loja"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Role na conta</Label>
                      <Select value={newAccountRole} onValueChange={(v) => setNewAccountRole(v as AccountRole)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(ACCOUNT_ROLES).map(([key, { label }]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {/* Existing accounts (only shown when using existing org) */}
                {!createNewOrg && orgAccounts.length > 0 && (
                  <div className="space-y-3">
                    <Label className="text-muted-foreground">Ou selecione contas existentes:</Label>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {accountAssignments.map((assignment) => (
                        <div
                          key={assignment.accountId}
                          className={`flex items-center justify-between p-3 border rounded-lg transition-colors ${
                            assignment.selected ? "border-primary bg-primary/5" : "border-border"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Checkbox
                              checked={assignment.selected}
                              onCheckedChange={() => toggleAccountSelection(assignment.accountId)}
                            />
                            <span className="font-medium">{assignment.accountName}</span>
                          </div>
                          {assignment.selected && (
                            <Select
                              value={assignment.role}
                              onValueChange={(v) => updateAccountRole(assignment.accountId, v as AccountRole)}
                            >
                              <SelectTrigger className="w-40">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.entries(ACCOUNT_ROLES).map(([key, { label }]) => (
                                  <SelectItem key={key} value={key}>
                                    {label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </ScrollArea>

          <DialogFooter className="pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => setApproveDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button onClick={handleApprove} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Aprovando...
                </>
              ) : (
                <>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Aprovar usuário
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
