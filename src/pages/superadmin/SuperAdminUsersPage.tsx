import React, { useEffect, useState } from "react";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Loader2, ShieldCheck, MoreHorizontal, Check, Ban } from "lucide-react";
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
}

export default function SuperAdminUsersPage() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const { data: appUsers, error } = await supabase
        .from("app_users")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .eq("role", "superadmin");

      const { data: accessData } = await supabase
        .from("user_access")
        .select("auth_user_id, status");

      const superadminIds = new Set(roles?.map((r) => r.user_id) || []);
      const accessMap = new Map(
        accessData?.map((a) => [a.auth_user_id, a.status]) || []
      );

      const enrichedUsers = (appUsers || []).map((user) => ({
        ...user,
        is_superadmin: superadminIds.has(user.auth_user_id),
        access_status: accessMap.get(user.auth_user_id) || "unknown",
      }));

      setUsers(enrichedUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      toast.error("Erro ao carregar usuários");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const approveUser = async (authUserId: string) => {
    setProcessingId(authUserId);
    try {
      const { error } = await supabase.rpc("approve_user", { 
        target_auth_user_id: authUserId 
      });
      if (error) throw error;
      
      toast.success("Usuário aprovado com sucesso");
      fetchUsers();
    } catch (error: any) {
      console.error("Error approving user:", error);
      toast.error(error.message || "Erro ao aprovar usuário");
    } finally {
      setProcessingId(null);
    }
  };

  const blockUser = async (authUserId: string) => {
    setProcessingId(authUserId);
    try {
      const { error } = await supabase.rpc("block_user", { 
        target_auth_user_id: authUserId 
      });
      if (error) throw error;
      
      toast.success("Usuário bloqueado");
      fetchUsers();
    } catch (error: any) {
      console.error("Error blocking user:", error);
      toast.error(error.message || "Erro ao bloquear usuário");
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/30">Aprovado</Badge>;
      case "pending":
        return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30">Pendente</Badge>;
      case "blocked":
        return <Badge className="bg-red-500/10 text-red-500 border-red-500/30">Bloqueado</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Usuários</h1>
            <p className="text-muted-foreground">Todos os usuários do sistema</p>
          </div>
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
                  <TableHead>Status</TableHead>
                  <TableHead>Criado em</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                      Nenhum usuário encontrado
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {user.name || "-"}
                          {user.is_superadmin && (
                            <ShieldCheck className="h-4 w-4 text-destructive" />
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{user.email || "-"}</TableCell>
                      <TableCell>{getStatusBadge(user.access_status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(user.created_at), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        {!user.is_superadmin && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="icon"
                                disabled={processingId === user.auth_user_id}
                              >
                                {processingId === user.auth_user_id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <MoreHorizontal className="h-4 w-4" />
                                )}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {user.access_status !== "approved" && (
                                <DropdownMenuItem onClick={() => approveUser(user.auth_user_id)}>
                                  <Check className="mr-2 h-4 w-4" />
                                  Aprovar
                                </DropdownMenuItem>
                              )}
                              {user.access_status !== "blocked" && (
                                <DropdownMenuItem 
                                  onClick={() => blockUser(user.auth_user_id)}
                                  className="text-red-500"
                                >
                                  <Ban className="mr-2 h-4 w-4" />
                                  Bloquear
                                </DropdownMenuItem>
                              )}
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
    </SuperAdminLayout>
  );
}