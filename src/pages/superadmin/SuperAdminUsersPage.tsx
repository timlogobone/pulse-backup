import React, { useEffect, useState } from "react";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Loader2, ShieldCheck, MoreHorizontal, Check, Ban, Trash2, Search, Building2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

interface AppUser {
  id: string;
  auth_user_id: string;
  name: string | null;
  email: string | null;
  created_at: string;
  is_superadmin?: boolean;
  access_status?: string;
  org_names?: string[];
}

export default function SuperAdminUsersPage() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deleteUser, setDeleteUser] = useState<AppUser | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const { data: appUsers, error } = await supabase
        .from("app_users")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const [rolesRes, accessRes, membershipsRes] = await Promise.all([
        supabase.from("user_roles").select("user_id, role").eq("role", "superadmin"),
        supabase.from("user_access").select("auth_user_id, status"),
        supabase.from("org_members").select("user_id, org_id, organizations!inner(name)").eq("is_active", true),
      ]);

      const superadminIds = new Set(rolesRes.data?.map((r) => r.user_id) || []);
      const accessMap = new Map(accessRes.data?.map((a) => [a.auth_user_id, a.status]) || []);

      // Build org names map by app_user_id
      const orgNamesMap = new Map<string, string[]>();
      (membershipsRes.data || []).forEach((m: any) => {
        const existing = orgNamesMap.get(m.user_id) || [];
        existing.push(m.organizations?.name || "");
        orgNamesMap.set(m.user_id, existing);
      });

      const enriched = (appUsers || []).map((user) => ({
        ...user,
        is_superadmin: superadminIds.has(user.auth_user_id),
        access_status: accessMap.get(user.auth_user_id) || "unknown",
        org_names: orgNamesMap.get(user.id) || [],
      }));

      setUsers(enriched);
    } catch (error) {
      console.error("Error fetching users:", error);
      toast.error("Erro ao carregar usuários");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const approveUser = async (authUserId: string) => {
    setProcessingId(authUserId);
    try {
      const { error } = await supabase.rpc("approve_user", { target_auth_user_id: authUserId });
      if (error) throw error;
      toast.success("Usuário aprovado");
      fetchUsers();
    } catch (error: any) {
      toast.error(error.message || "Erro ao aprovar");
    } finally {
      setProcessingId(null);
    }
  };

  const blockUser = async (authUserId: string) => {
    setProcessingId(authUserId);
    try {
      const { error } = await supabase.rpc("block_user", { target_auth_user_id: authUserId });
      if (error) throw error;
      toast.success("Usuário bloqueado");
      fetchUsers();
    } catch (error: any) {
      toast.error(error.message || "Erro ao bloquear");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUser) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase.rpc("superadmin_delete_user", { _auth_user_id: deleteUser.auth_user_id });
      if (error) throw error;
      toast.success("Usuário removido");
      setDeleteUser(null);
      fetchUsers();
    } catch (error: any) {
      toast.error(error.message || "Erro ao deletar");
    } finally {
      setIsDeleting(false);
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "approved": return <Badge className="bg-green-500/10 text-green-500 border-green-500/30">Aprovado</Badge>;
      case "pending": return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30">Pendente</Badge>;
      case "blocked": return <Badge className="bg-red-500/10 text-red-500 border-red-500/30">Bloqueado</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const filtered = users.filter((user) => {
    const matchesSearch = !search ||
      user.name?.toLowerCase().includes(search.toLowerCase()) ||
      user.email?.toLowerCase().includes(search.toLowerCase()) ||
      user.org_names?.some((n) => n.toLowerCase().includes(search.toLowerCase()));
    const matchesStatus = statusFilter === "all" || user.access_status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Usuários</h1>
          <p className="text-muted-foreground">Todos os usuários do sistema ({users.length})</p>
        </div>

        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar por nome, email ou organização..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="approved">Aprovados</SelectItem>
              <SelectItem value="pending">Pendentes</SelectItem>
              <SelectItem value="blocked">Bloqueados</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Organizações</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Criado em</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhum usuário encontrado</TableCell>
                  </TableRow>
                ) : (
                  filtered.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {user.name || "-"}
                          {user.is_superadmin && <ShieldCheck className="h-4 w-4 text-destructive" />}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{user.email || "-"}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {user.org_names && user.org_names.length > 0 ? (
                            user.org_names.map((name, i) => (
                              <Badge key={i} variant="outline" className="text-xs">
                                <Building2 className="mr-1 h-3 w-3" />{name}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground">Sem organização</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(user.access_status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(user.created_at), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        {!user.is_superadmin && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" disabled={processingId === user.auth_user_id}>
                                {processingId === user.auth_user_id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {user.access_status !== "approved" && (
                                <DropdownMenuItem onClick={() => approveUser(user.auth_user_id)}>
                                  <Check className="mr-2 h-4 w-4" /> Aprovar
                                </DropdownMenuItem>
                              )}
                              {user.access_status !== "blocked" && (
                                <DropdownMenuItem onClick={() => blockUser(user.auth_user_id)} className="text-amber-500">
                                  <Ban className="mr-2 h-4 w-4" /> Bloquear
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => setDeleteUser(user)} className="text-destructive">
                                <Trash2 className="mr-2 h-4 w-4" /> Deletar
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <AlertDialog open={!!deleteUser} onOpenChange={(open) => !open && setDeleteUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deletar usuário?</AlertDialogTitle>
            <AlertDialogDescription>
              O usuário <strong>{deleteUser?.name || deleteUser?.email}</strong> será removido de todas as organizações e contas. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} disabled={isDeleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Deletar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SuperAdminLayout>
  );
}
