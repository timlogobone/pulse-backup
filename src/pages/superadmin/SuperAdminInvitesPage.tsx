import React, { useEffect, useState } from "react";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Loader2, MoreHorizontal, Trash2, Search, Plus, Copy, Link2, XCircle } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

interface Invitation {
  id: string;
  email: string;
  role: string;
  invite_status: string | null;
  invite_scope: string;
  created_at: string;
  expires_at: string | null;
  token: string | null;
  org_id: string;
  org_name?: string;
}

interface OrgOption {
  id: string;
  name: string;
}

export default function SuperAdminInvitesPage() {
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [orgFilter, setOrgFilter] = useState<string>("all");

  // Create invite dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newOrgId, setNewOrgId] = useState<string>("");
  const [newRole, setNewRole] = useState<string>("org_member");
  const [isCreating, setIsCreating] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [invitesRes, orgsRes] = await Promise.all([
        supabase.from("invitations").select("*, organizations (name)").order("created_at", { ascending: false }),
        supabase.from("organizations").select("id, name").order("name"),
      ]);

      if (invitesRes.error) throw invitesRes.error;

      const enriched = (invitesRes.data || []).map((inv) => ({
        ...inv,
        org_name: (inv.organizations as any)?.name || "-",
      }));
      setInvites(enriched);
      setOrgs(orgsRes.data || []);
    } catch (error) {
      console.error("Error fetching invites:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const deleteInvite = async (id: string) => {
    try {
      const { error } = await supabase.from("invitations").delete().eq("id", id);
      if (error) throw error;
      toast.success("Convite removido");
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Erro ao remover");
    }
  };

  const revokeInvite = async (id: string) => {
    try {
      const { error } = await supabase.from("invitations").update({ invite_status: "revoked" as any }).eq("id", id);
      if (error) throw error;
      toast.success("Convite revogado");
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Erro ao revogar");
    }
  };

  const handleCreateInvite = async () => {
    if (!newEmail.trim() || !newOrgId) return;
    setIsCreating(true);
    try {
      const { data, error } = await supabase.rpc("superadmin_create_invite", {
        _email: newEmail.trim(),
        _org_id: newOrgId,
        _role: newRole as any,
      });
      if (error) throw error;
      const result = data as any;
      const link = `${window.location.origin}/invite/${result.token}`;
      setGeneratedLink(link);
      toast.success("Convite criado!");
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Erro ao criar convite");
    } finally {
      setIsCreating(false);
    }
  };

  const copyLink = (link: string) => {
    navigator.clipboard.writeText(link);
    toast.success("Link copiado!");
  };

  const getInviteLink = (invite: Invitation) => {
    if (!invite.token) return null;
    return `${window.location.origin}/invite/${invite.token}`;
  };

  const getSignupLink = (invite: Invitation) => {
    if (!invite.token) return null;
    return `${window.location.origin}/signup?redirect=/invite/${invite.token}&email=${encodeURIComponent(invite.email)}`;
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "pending": return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30">Pendente</Badge>;
      case "accepted": return <Badge className="bg-green-500/10 text-green-500 border-green-500/30">Aceito</Badge>;
      case "expired": return <Badge className="bg-red-500/10 text-red-500 border-red-500/30">Expirado</Badge>;
      case "revoked": return <Badge className="bg-gray-500/10 text-gray-500 border-gray-500/30">Revogado</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getRoleBadge = (role: string) => {
    const labels: Record<string, string> = { org_owner: "Proprietário", org_admin: "Admin", org_member: "Membro" };
    return <Badge variant="outline">{labels[role] || role}</Badge>;
  };

  const filtered = invites.filter((inv) => {
    const matchesSearch = !search || inv.email.toLowerCase().includes(search.toLowerCase()) || inv.org_name?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || inv.invite_status === statusFilter;
    const matchesOrg = orgFilter === "all" || inv.org_id === orgFilter;
    return matchesSearch && matchesStatus && matchesOrg;
  });

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Convites</h1>
            <p className="text-muted-foreground">Todos os convites do sistema ({invites.length})</p>
          </div>
          <Button onClick={() => { setCreateOpen(true); setGeneratedLink(null); setNewEmail(""); setNewOrgId(""); }}>
            <Plus className="mr-2 h-4 w-4" /> Novo Convite
          </Button>
        </div>

        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar por email ou organização..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="pending">Pendentes</SelectItem>
              <SelectItem value="accepted">Aceitos</SelectItem>
              <SelectItem value="revoked">Revogados</SelectItem>
            </SelectContent>
          </Select>
          <Select value={orgFilter} onValueChange={setOrgFilter}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Organização" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {orgs.map((org) => (
                <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
              ))}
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
                  <TableHead>Email</TableHead>
                  <TableHead>Organização</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Escopo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Enviado em</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">Nenhum convite encontrado</TableCell>
                  </TableRow>
                ) : (
                  filtered.map((invite) => (
                    <TableRow key={invite.id}>
                      <TableCell className="font-medium">{invite.email}</TableCell>
                      <TableCell className="text-sm">{invite.org_name}</TableCell>
                      <TableCell>{getRoleBadge(invite.role)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {invite.invite_scope === "account" ? "Conta" : "Org"}
                        </Badge>
                      </TableCell>
                      <TableCell>{getStatusBadge(invite.invite_status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(invite.created_at), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {invite.invite_status === "pending" && invite.token && (
                              <>
                                <DropdownMenuItem onClick={() => copyLink(getInviteLink(invite)!)}>
                                  <Copy className="mr-2 h-4 w-4" /> Copiar Link
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => copyLink(getSignupLink(invite)!)}>
                                  <Link2 className="mr-2 h-4 w-4" /> Copiar Link de Signup
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => revokeInvite(invite.id)} className="text-amber-500">
                                  <XCircle className="mr-2 h-4 w-4" /> Revogar
                                </DropdownMenuItem>
                              </>
                            )}
                            <DropdownMenuItem onClick={() => deleteInvite(invite.id)} className="text-destructive">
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

      {/* Create Invite Dialog */}
      <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) setGeneratedLink(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo Convite</DialogTitle>
            <DialogDescription>Crie um convite e gere um link direto de cadastro.</DialogDescription>
          </DialogHeader>
          {generatedLink ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-muted space-y-2">
                <Label>Link de convite</Label>
                <div className="flex gap-2">
                  <Input value={generatedLink} readOnly className="text-xs" />
                  <Button size="icon" variant="outline" onClick={() => copyLink(generatedLink)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="p-3 rounded-lg border space-y-1">
                <p className="text-xs text-muted-foreground">Link direto de cadastro:</p>
                <div className="flex gap-2">
                  <Input value={`${window.location.origin}/signup?redirect=/invite/${generatedLink.split("/invite/")[1]}&email=${encodeURIComponent(newEmail)}`} readOnly className="text-xs" />
                  <Button size="icon" variant="outline" onClick={() => copyLink(`${window.location.origin}/signup?redirect=/invite/${generatedLink.split("/invite/")[1]}&email=${encodeURIComponent(newEmail)}`)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => { setCreateOpen(false); setGeneratedLink(null); }}>Fechar</Button>
              </DialogFooter>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div>
                  <Label>Email *</Label>
                  <Input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="usuario@email.com" type="email" />
                </div>
                <div>
                  <Label>Organização *</Label>
                  <Select value={newOrgId} onValueChange={setNewOrgId}>
                    <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                    <SelectContent>
                      {orgs.map((org) => (
                        <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Papel</Label>
                  <Select value={newRole} onValueChange={setNewRole}>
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
                <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
                <Button onClick={handleCreateInvite} disabled={isCreating || !newEmail.trim() || !newOrgId}>
                  {isCreating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}
                  Gerar Link
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </SuperAdminLayout>
  );
}
