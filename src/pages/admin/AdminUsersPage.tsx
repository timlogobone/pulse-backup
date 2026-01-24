import React, { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layouts/AdminLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState, EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
} from "lucide-react";
import { formatDate } from "@/lib/constants";

interface UserWithAccess {
  id: string;
  authUserId: string;
  name: string | null;
  email: string | null;
  status: "pending" | "approved" | "blocked";
  createdAt: string;
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserWithAccess[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("pending");
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserWithAccess | null>(null);
  const [orgName, setOrgName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const { data, error } = await supabase
        .from("app_users")
        .select(`
          id,
          auth_user_id,
          name,
          email,
          created_at,
          user_access!inner (status)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formattedUsers: UserWithAccess[] = (data || []).map((u: any) => ({
        id: u.id,
        authUserId: u.auth_user_id,
        name: u.name,
        email: u.email,
        status: u.user_access?.status || "pending",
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

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = user.status === activeTab;
    return matchesSearch && matchesTab;
  });

  const handleApproveClick = (user: UserWithAccess) => {
    setSelectedUser(user);
    setOrgName(user.name ? `${user.name}'s Organization` : "Nova Organização");
    setApproveDialogOpen(true);
  };

  const handleApprove = async () => {
    if (!selectedUser || !orgName.trim()) return;
    setIsSubmitting(true);

    try {
      // 1. Create organization
      const slug = orgName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

      const { data: org, error: orgError } = await supabase
        .from("organizations")
        .insert({
          name: orgName,
          slug: `${slug}-${Date.now()}`,
          owner_auth_user_id: selectedUser.authUserId,
        })
        .select()
        .single();

      if (orgError) throw orgError;

      // 2. Create org membership as owner
      const { error: memberError } = await supabase
        .from("org_members")
        .insert({
          org_id: org.id,
          user_id: selectedUser.id,
          role: "org_owner",
        });

      if (memberError) throw memberError;

      // 3. Create first ecommerce account
      const { data: account, error: accountError } = await supabase
        .from("ecommerce_accounts")
        .insert({
          org_id: org.id,
          name: "Minha Loja",
        })
        .select()
        .single();

      if (accountError) throw accountError;

      // 4. Create account membership as admin
      const { error: accountMemberError } = await supabase
        .from("account_members")
        .insert({
          account_id: account.id,
          user_id: selectedUser.id,
          role: "account_admin",
        });

      if (accountMemberError) throw accountMemberError;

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

      {/* Approve Dialog */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aprovar usuário</DialogTitle>
            <DialogDescription>
              Ao aprovar, uma organização e conta e-commerce serão criadas automaticamente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="glass-card p-4">
              <p className="font-medium">{selectedUser?.name || "Sem nome"}</p>
              <p className="text-sm text-muted-foreground">{selectedUser?.email}</p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Nome da Organização</label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Nome da organização"
                  className="pl-10"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setApproveDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button onClick={handleApprove} disabled={isSubmitting || !orgName.trim()}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Aprovando...
                </>
              ) : (
                <>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Aprovar e criar organização
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
