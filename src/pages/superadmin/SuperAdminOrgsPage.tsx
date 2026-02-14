import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Check, MoreHorizontal, Pause, Loader2, Store, UserCog, Plus, Trash2, Search, Copy, Link2, Users } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useImpersonation } from "@/contexts/ImpersonationContext";

interface Organization {
  id: string;
  name: string;
  slug: string | null;
  status: string;
  org_type: string;
  created_at: string;
  owner_email?: string;
  accounts_count?: number;
  members_count?: number;
}

export default function SuperAdminOrgsPage() {
  const navigate = useNavigate();
  const { startImpersonation } = useImpersonation();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Create org dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgType, setNewOrgType] = useState<string>("brand");
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Invite to org dialog
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteOrgId, setInviteOrgId] = useState<string | null>(null);
  const [inviteOrgName, setInviteOrgName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<string>("org_member");
  const [isInviting, setIsInviting] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  // Delete confirmation
  const [deleteOrg, setDeleteOrg] = useState<Organization | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleImpersonate = async (org: Organization) => {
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
    toast.success(`Impersonando: ${org.name}`);
    navigate("/org");
  };

  const fetchOrganizations = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("organizations")
        .select("id, name, slug, status, org_type, created_at, owner_auth_user_id")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const orgsWithDetails = await Promise.all(
        (data || []).map(async (org) => {
          const [ownerRes, accountsRes, membersRes] = await Promise.all([
            org.owner_auth_user_id
              ? supabase.from("app_users").select("email").eq("auth_user_id", org.owner_auth_user_id).maybeSingle()
              : Promise.resolve({ data: null }),
            supabase.from("ecommerce_accounts").select("id", { count: "exact", head: true }).eq("org_id", org.id),
            supabase.from("org_members").select("id", { count: "exact", head: true }).eq("org_id", org.id).eq("is_active", true),
          ]);
          return {
            ...org,
            owner_email: ownerRes.data?.email || undefined,
            accounts_count: accountsRes.count || 0,
            members_count: membersRes.count || 0,
          };
        })
      );
      setOrganizations(orgsWithDetails);
    } catch (error) {
      console.error("Error fetching organizations:", error);
      toast.error("Erro ao carregar organizações");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchOrganizations(); }, []);

  const approveOrg = async (orgId: string) => {
    setProcessingId(orgId);
    try {
      const { error } = await supabase.rpc("approve_organization", { org_id: orgId });
      if (error) throw error;
      toast.success("Organização aprovada");
      fetchOrganizations();
    } catch (error: any) {
      toast.error(error.message || "Erro ao aprovar");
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
      toast.error(error.message || "Erro ao suspender");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteOrg = async () => {
    if (!deleteOrg) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase.rpc("delete_organization", { _org_id: deleteOrg.id });
      if (error) throw error;
      toast.success("Organização deletada");
      setDeleteOrg(null);
      fetchOrganizations();
    } catch (error: any) {
      toast.error(error.message || "Erro ao deletar");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCreateOrg = async () => {
    if (!newOrgName.trim()) return;
    setIsCreating(true);
    try {
      const { data, error } = await supabase.rpc("superadmin_create_organization", {
        _name: newOrgName.trim(),
        _owner_email: newOwnerEmail.trim() || null,
        _org_type: newOrgType as any,
      });
      if (error) throw error;
      const result = data as any;
      toast.success(`Organização criada!${result.owner_found ? " Owner vinculado." : newOwnerEmail ? " Owner não encontrado no sistema." : ""}`);
      setCreateOpen(false);
      setNewOrgName("");
      setNewOwnerEmail("");
      fetchOrganizations();
    } catch (error: any) {
      toast.error(error.message || "Erro ao criar");
    } finally {
      setIsCreating(false);
    }
  };

  const handleInviteToOrg = async () => {
    if (!inviteEmail.trim() || !inviteOrgId) return;
    setIsInviting(true);
    try {
      const { data, error } = await supabase.rpc("superadmin_create_invite", {
        _email: inviteEmail.trim(),
        _org_id: inviteOrgId,
        _role: inviteRole as any,
      });
      if (error) throw error;
      const result = data as any;
      const link = `${window.location.origin}/invite/${result.token}`;
      setGeneratedLink(link);
      toast.success("Convite criado!");
    } catch (error: any) {
      toast.error(error.message || "Erro ao criar convite");
    } finally {
      setIsInviting(false);
    }
  };

  const copyLink = (link: string) => {
    navigator.clipboard.writeText(link);
    toast.success("Link copiado!");
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active": return <Badge className="bg-green-500/10 text-green-500 border-green-500/30">Ativa</Badge>;
      case "pending": return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30">Pendente</Badge>;
      case "suspended": return <Badge className="bg-red-500/10 text-red-500 border-red-500/30">Suspensa</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const filtered = organizations.filter((org) => {
    const matchesSearch = !search || org.name.toLowerCase().includes(search.toLowerCase()) || org.owner_email?.toLowerCase().includes(search.toLowerCase()) || org.slug?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || org.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Organizações</h1>
            <p className="text-muted-foreground">Gerencie todas as organizações do sistema ({organizations.length})</p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Nova Organização
          </Button>
        </div>

        {/* Filters */}
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar por nome, slug ou owner..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="active">Ativas</SelectItem>
              <SelectItem value="pending">Pendentes</SelectItem>
              <SelectItem value="suspended">Suspensas</SelectItem>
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
                  <TableHead>Organização</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Contas</TableHead>
                  <TableHead>Membros</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Criada em</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-8">Nenhuma organização encontrada</TableCell>
                  </TableRow>
                ) : (
                  filtered.map((org) => (
                    <TableRow key={org.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{org.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{org.slug || "-"}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{org.org_type === "agency" ? "Agência" : "Marca"}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{org.owner_email || "-"}</TableCell>
                      <TableCell className="text-sm">{org.accounts_count}</TableCell>
                      <TableCell className="text-sm">{org.members_count}</TableCell>
                      <TableCell>{getStatusBadge(org.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(org.created_at), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" disabled={processingId === org.id}>
                              {processingId === org.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => navigate(`/superadmin/orgs/${org.id}/accounts`)}>
                              <Store className="mr-2 h-4 w-4" /> Ver Contas
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => {
                              setInviteOrgId(org.id);
                              setInviteOrgName(org.name);
                              setInviteEmail("");
                              setGeneratedLink(null);
                              setInviteOpen(true);
                            }}>
                              <Users className="mr-2 h-4 w-4" /> Convidar Usuário
                            </DropdownMenuItem>
                            {org.status === "active" && (
                              <DropdownMenuItem onClick={() => handleImpersonate(org)}>
                                <UserCog className="mr-2 h-4 w-4" /> Impersonar
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            {org.status === "pending" && (
                              <DropdownMenuItem onClick={() => approveOrg(org.id)}>
                                <Check className="mr-2 h-4 w-4" /> Aprovar
                              </DropdownMenuItem>
                            )}
                            {org.status === "active" && (
                              <DropdownMenuItem onClick={() => suspendOrg(org.id)} className="text-amber-500">
                                <Pause className="mr-2 h-4 w-4" /> Suspender
                              </DropdownMenuItem>
                            )}
                            {org.status === "suspended" && (
                              <DropdownMenuItem onClick={() => approveOrg(org.id)}>
                                <Check className="mr-2 h-4 w-4" /> Reativar
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => setDeleteOrg(org)} className="text-destructive">
                              <Trash2 className="mr-2 h-4 w-4" /> Deletar
                            </DropdownMenuItem>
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

      {/* Create Org Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova Organização</DialogTitle>
            <DialogDescription>Crie uma nova organização e opcionalmente vincule um owner existente.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome da Organização *</Label>
              <Input value={newOrgName} onChange={(e) => setNewOrgName(e.target.value)} placeholder="Ex: Minha Loja" />
            </div>
            <div>
              <Label>Tipo</Label>
              <Select value={newOrgType} onValueChange={setNewOrgType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="brand">Marca</SelectItem>
                  <SelectItem value="agency">Agência</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Email do Owner (opcional)</Label>
              <Input value={newOwnerEmail} onChange={(e) => setNewOwnerEmail(e.target.value)} placeholder="owner@empresa.com" type="email" />
              <p className="text-xs text-muted-foreground mt-1">Se o usuário já existir no sistema, será vinculado automaticamente como owner.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateOrg} disabled={isCreating || !newOrgName.trim()}>
              {isCreating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Criar Organização
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite to Org Dialog */}
      <Dialog open={inviteOpen} onOpenChange={(open) => { setInviteOpen(open); if (!open) setGeneratedLink(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convidar para {inviteOrgName}</DialogTitle>
            <DialogDescription>Gere um link de convite direto. A pessoa pode se cadastrar e aceitar sem precisar de email.</DialogDescription>
          </DialogHeader>
          {generatedLink ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-muted space-y-2">
                <Label>Link de cadastro/convite</Label>
                <div className="flex gap-2">
                  <Input value={generatedLink} readOnly className="text-xs" />
                  <Button size="icon" variant="outline" onClick={() => copyLink(generatedLink)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Envie este link para a pessoa. Ela poderá criar uma conta e aceitar o convite automaticamente.</p>
              </div>
              <div className="p-3 rounded-lg border space-y-1">
                <p className="text-xs text-muted-foreground">Link direto para signup:</p>
                <div className="flex gap-2">
                  <Input value={`${window.location.origin}/signup?redirect=/invite/${generatedLink.split("/invite/")[1]}&email=${encodeURIComponent(inviteEmail)}`} readOnly className="text-xs" />
                  <Button size="icon" variant="outline" onClick={() => copyLink(`${window.location.origin}/signup?redirect=/invite/${generatedLink.split("/invite/")[1]}&email=${encodeURIComponent(inviteEmail)}`)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => { setInviteOpen(false); setGeneratedLink(null); }}>Fechar</Button>
              </DialogFooter>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div>
                  <Label>Email *</Label>
                  <Input value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="usuario@email.com" type="email" />
                </div>
                <div>
                  <Label>Papel na Organização</Label>
                  <Select value={inviteRole} onValueChange={setInviteRole}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="org_owner">Proprietário</SelectItem>
                      <SelectItem value="org_admin">Administrador</SelectItem>
                      <SelectItem value="org_member">Membro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancelar</Button>
                <Button onClick={handleInviteToOrg} disabled={isInviting || !inviteEmail.trim()}>
                  {isInviting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}
                  Gerar Link
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteOrg} onOpenChange={(open) => !open && setDeleteOrg(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deletar organização?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação é irreversível. Todos os dados da organização <strong>{deleteOrg?.name}</strong> serão permanentemente removidos, incluindo contas, pedidos, KPIs e membros.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteOrg} disabled={isDeleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Deletar Permanentemente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SuperAdminLayout>
  );
}
