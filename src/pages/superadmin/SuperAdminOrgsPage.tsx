import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Check, MoreHorizontal, Pause, Loader2, Eye, Store, UserCog } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useImpersonation } from "@/contexts/ImpersonationContext";

interface Organization {
  id: string;
  name: string;
  slug: string | null;
  status: string;
  created_at: string;
  owner_email?: string;
}

export default function SuperAdminOrgsPage() {
  const navigate = useNavigate();
  const { startImpersonation } = useImpersonation();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const handleImpersonate = async (org: Organization) => {
    // Log impersonation in audit
    const { data: userData } = await supabase.auth.getUser();
    await supabase.from("audit_log").insert({
      actor_auth_user_id: userData?.user?.id || "",
      actor_email: userData?.user?.email || "",
      action: "impersonate.org",
      target_type: "org",
      target_id: org.id,
      metadata: { org_name: org.name } as any,
    });
    
    startImpersonation(org.id, org.name);
    toast.success(`Impersonando organização: ${org.name}`);
    navigate("/org");
  };

  const fetchOrganizations = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("organizations")
        .select(`
          id,
          name,
          slug,
          status,
          created_at,
          owner_auth_user_id
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Fetch owner emails
      const orgsWithEmails = await Promise.all(
        (data || []).map(async (org) => {
          if (org.owner_auth_user_id) {
            const { data: userData } = await supabase
              .from("app_users")
              .select("email")
              .eq("auth_user_id", org.owner_auth_user_id)
              .maybeSingle();
            return { ...org, owner_email: userData?.email || undefined };
          }
          return org;
        })
      );

      setOrganizations(orgsWithEmails);
    } catch (error) {
      console.error("Error fetching organizations:", error);
      toast.error("Erro ao carregar organizações");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrganizations();
  }, []);

  const approveOrg = async (orgId: string) => {
    setProcessingId(orgId);
    try {
      const { error } = await supabase.rpc("approve_organization", { org_id: orgId });
      if (error) throw error;
      
      toast.success("Organização aprovada com sucesso");
      fetchOrganizations();
    } catch (error: any) {
      console.error("Error approving org:", error);
      toast.error(error.message || "Erro ao aprovar organização");
    } finally {
      setProcessingId(null);
    }
  };

  const suspendOrg = async (orgId: string) => {
    setProcessingId(orgId);
    try {
      const { error } = await supabase.rpc("suspend_organization", { org_id: orgId });
      if (error) throw error;
      
      toast.success("Organização suspensa");
      fetchOrganizations();
    } catch (error: any) {
      console.error("Error suspending org:", error);
      toast.error(error.message || "Erro ao suspender organização");
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/30">Ativa</Badge>;
      case "pending":
        return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30">Pendente</Badge>;
      case "suspended":
        return <Badge className="bg-red-500/10 text-red-500 border-red-500/30">Suspensa</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Organizações</h1>
            <p className="text-muted-foreground">Gerencie todas as organizações do sistema</p>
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
                  <TableHead>Organização</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Criada em</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {organizations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      Nenhuma organização encontrada
                    </TableCell>
                  </TableRow>
                ) : (
                  organizations.map((org) => (
                    <TableRow key={org.id}>
                      <TableCell className="font-medium">{org.name}</TableCell>
                      <TableCell className="font-mono text-sm text-muted-foreground">
                        {org.slug || "-"}
                      </TableCell>
                      <TableCell className="text-sm">{org.owner_email || "-"}</TableCell>
                      <TableCell>{getStatusBadge(org.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(org.created_at), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              disabled={processingId === org.id}
                            >
                              {processingId === org.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <MoreHorizontal className="h-4 w-4" />
                              )}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => navigate(`/superadmin/orgs/${org.id}/accounts`)}>
                              <Store className="mr-2 h-4 w-4" />
                              Ver Contas
                            </DropdownMenuItem>
                            {org.status === "active" && (
                              <DropdownMenuItem onClick={() => handleImpersonate(org)}>
                                <UserCog className="mr-2 h-4 w-4" />
                                Impersonar
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            {org.status === "pending" && (
                              <DropdownMenuItem onClick={() => approveOrg(org.id)}>
                                <Check className="mr-2 h-4 w-4" />
                                Aprovar
                              </DropdownMenuItem>
                            )}
                            {org.status === "active" && (
                              <DropdownMenuItem 
                                onClick={() => suspendOrg(org.id)}
                                className="text-red-500"
                              >
                                <Pause className="mr-2 h-4 w-4" />
                                Suspender
                              </DropdownMenuItem>
                            )}
                            {org.status === "suspended" && (
                              <DropdownMenuItem onClick={() => approveOrg(org.id)}>
                                <Check className="mr-2 h-4 w-4" />
                                Reativar
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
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
