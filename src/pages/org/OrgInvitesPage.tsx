import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/contexts/OrgContext";
import { OrgLayout } from "@/components/layouts/OrgLayout";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Mail, Clock, CheckCircle, XCircle, Plus, Loader2, Trash2, Building2, Store, Copy } from "lucide-react";
import { ORG_ROLES, ACCOUNT_ROLES } from "@/lib/constants";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type OrgRole = Database["public"]["Enums"]["org_role"];
type AccountRole = Database["public"]["Enums"]["account_role"];
type InviteScope = Database["public"]["Enums"]["invite_scope"];

interface Invitation {
  id: string;
  email: string;
  role: OrgRole;
  status: string;
  createdAt: string;
  expiresAt: string | null;
  inviteScope: InviteScope;
  targetAccountId: string | null;
  targetAccountName?: string | null;
  accountRoles: Record<string, AccountRole> | null;
  token: string | null;
}

interface Account {
  id: string;
  name: string;
}

export default function OrgInvitesPage() {
  const { currentOrg, isOrgAdmin, isAgency } = useOrg();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<OrgRole>("org_member");
  const [inviteScope, setInviteScope] = React.useState<InviteScope>("org");
  const [targetAccountId, setTargetAccountId] = React.useState<string>("");
  const [selectedAccountRoles, setSelectedAccountRoles] = React.useState<Record<string, AccountRole>>({});

  // Fetch accounts for org
  const { data: accounts } = useQuery({
    queryKey: ["org-accounts-for-invite", currentOrg?.id],
    queryFn: async (): Promise<Account[]> => {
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

  const { data: invites, isLoading } = useQuery({
    queryKey: ["org-invites", currentOrg?.id],
    queryFn: async (): Promise<Invitation[]> => {
      if (!currentOrg?.id) return [];

      const { data, error } = await supabase
        .from("invitations")
        .select(`
          *,
          ecommerce_accounts (name)
        `)
        .eq("org_id", currentOrg.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []).filter((inv: any) => inv.invite_status !== 'revoked').map((inv: any) => ({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        status: inv.invite_status || "pending",
        createdAt: inv.created_at || "",
        expiresAt: inv.expires_at,
        inviteScope: inv.invite_scope || "org",
        targetAccountId: inv.target_account_id,
        targetAccountName: inv.ecommerce_accounts?.name || null,
        accountRoles: inv.account_roles || null,
        token: inv.token || null,
      }));
    },
    enabled: !!currentOrg?.id,
  });

  const createInvite = useMutation({
    mutationFn: async ({ 
      email, 
      role, 
      inviteScope, 
      targetAccountId, 
      accountRoles 
    }: { 
      email: string; 
      role: OrgRole;
      inviteScope: InviteScope;
      targetAccountId: string | null;
      accountRoles: Record<string, AccountRole> | null;
    }) => {
      if (!currentOrg?.id) throw new Error("Organização não selecionada");

      const { data: userData } = await supabase.auth.getUser();
      const invitedBy = userData?.user?.id || null;

      // Generate unique token
      const token = crypto.randomUUID();

      const insertData: any = {
        org_id: currentOrg.id,
        email,
        role,
        token,
        invited_by: invitedBy,
        invite_status: "pending",
        invite_scope: inviteScope,
        expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      };

      if (inviteScope === "account" && targetAccountId) {
        insertData.target_account_id = targetAccountId;
      }

      if (inviteScope === "org" && accountRoles && Object.keys(accountRoles).length > 0) {
        insertData.account_roles = accountRoles;
      }

      const { error } = await supabase.from("invitations").insert(insertData);

      if (error) throw error;
      return token;
    },
    onSuccess: (token) => {
      queryClient.invalidateQueries({ queryKey: ["org-invites", currentOrg?.id] });
      const inviteUrl = `${window.location.origin}/invite/${token}`;
      
      // Copy to clipboard
      navigator.clipboard.writeText(inviteUrl).then(() => {
        toast.success(
          <div className="space-y-2">
            <p>Convite criado e link copiado!</p>
            <p className="text-xs text-muted-foreground break-all">{inviteUrl}</p>
          </div>
        );
      }).catch(() => {
        toast.success(
          <div className="space-y-2">
            <p>Convite criado com sucesso!</p>
            <p className="text-xs text-muted-foreground break-all">{inviteUrl}</p>
          </div>
        );
      });
      
      resetForm();
      setIsDialogOpen(false);
    },
    onError: (error: any) => {
      toast.error("Erro ao enviar convite: " + error.message);
    },
  });

  const revokeInvite = useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await supabase
        .from("invitations")
        .update({ invite_status: "revoked" as any })
        .eq("id", inviteId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["org-invites", currentOrg?.id] });
      toast.success("Convite revogado");
    },
    onError: (error: any) => {
      toast.error("Erro ao revogar convite: " + error.message);
    },
  });

  const resetForm = () => {
    setEmail("");
    setRole("org_member");
    setInviteScope("org");
    setTargetAccountId("");
    setSelectedAccountRoles({});
  };

  const toggleAccountRole = (accountId: string, checked: boolean) => {
    setSelectedAccountRoles(prev => {
      if (checked) {
        return { ...prev, [accountId]: "account_member" };
      } else {
        const { [accountId]: removed, ...rest } = prev;
        return rest;
      }
    });
  };

  const updateAccountRole = (accountId: string, role: AccountRole) => {
    setSelectedAccountRoles(prev => ({
      ...prev,
      [accountId]: role,
    }));
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "accepted":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <CheckCircle className="h-3 w-3 mr-1" />
            Aceito
          </Badge>
        );
      case "expired":
        return (
          <Badge variant="secondary">
            <XCircle className="h-3 w-3 mr-1" />
            Expirado
          </Badge>
        );
      case "revoked":
        return (
          <Badge variant="destructive">
            <XCircle className="h-3 w-3 mr-1" />
            Revogado
          </Badge>
        );
      default:
        return (
          <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
            <Clock className="h-3 w-3 mr-1" />
            Pendente
          </Badge>
        );
    }
  };

  const getScopeBadge = (invite: Invitation) => {
    if (invite.inviteScope === "account") {
      return (
        <Badge variant="outline" className="text-xs">
          <Store className="h-3 w-3 mr-1" />
          {invite.targetAccountName || "Conta"}
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-xs">
        <Building2 className="h-3 w-3 mr-1" />
        Organização
      </Badge>
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    
    if (inviteScope === "account" && !targetAccountId) {
      toast.error("Selecione uma conta para o convite direto");
      return;
    }

    createInvite.mutate({ 
      email: email.trim(), 
      role,
      inviteScope,
      targetAccountId: inviteScope === "account" ? targetAccountId : null,
      accountRoles: inviteScope === "org" && Object.keys(selectedAccountRoles).length > 0 
        ? selectedAccountRoles 
        : null,
    });
  };

  const copyInviteLink = (invite: Invitation) => {
    if (!invite.token) {
      toast.error("Token não disponível para este convite");
      return;
    }
    const slug = currentOrg?.slug || currentOrg?.id || "";
    const link = `${window.location.origin}/invite/${slug}/${invite.token}`;
    navigator.clipboard.writeText(link);
    toast.success("Link copiado!");
  };

  return (
    <OrgLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Convites</h1>
            <p className="text-muted-foreground">
              Gerencie os convites de {currentOrg?.name}
            </p>
          </div>
          {isOrgAdmin && (
            <Dialog open={isDialogOpen} onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) resetForm();
            }}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Novo Convite
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <form onSubmit={handleSubmit}>
                  <DialogHeader>
                    <DialogTitle>Convidar Usuário</DialogTitle>
                    <DialogDescription>
                      Envie um convite para adicionar um novo membro.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    {/* Invite Scope Selection */}
                    <div className="space-y-2">
                      <Label>Tipo de Convite</Label>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant={inviteScope === "org" ? "default" : "outline"}
                          className="justify-start h-auto py-3"
                          onClick={() => {
                            setInviteScope("org");
                            setTargetAccountId("");
                          }}
                        >
                          <Building2 className="h-4 w-4 mr-2" />
                          <div className="text-left">
                            <div className="font-medium">Organização</div>
                            <div className="text-xs opacity-70">Acesso geral</div>
                          </div>
                        </Button>
                        <Button
                          type="button"
                          variant={inviteScope === "account" ? "default" : "outline"}
                          className="justify-start h-auto py-3"
                          onClick={() => setInviteScope("account")}
                          disabled={!accounts || accounts.length === 0}
                        >
                          <Store className="h-4 w-4 mr-2" />
                          <div className="text-left">
                            <div className="font-medium">Conta Específica</div>
                            <div className="text-xs opacity-70">Acesso direto</div>
                          </div>
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="usuario@exemplo.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>

                    {inviteScope === "org" && (
                      <div className="space-y-2">
                        <Label htmlFor="role">Função na Organização</Label>
                        <Select value={role} onValueChange={(v) => setRole(v as OrgRole)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="org_admin">
                              {ORG_ROLES.org_admin.label}
                            </SelectItem>
                            <SelectItem value="org_member">
                              {ORG_ROLES.org_member.label}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {inviteScope === "account" && (
                      <div className="space-y-2">
                        <Label>Conta de Destino</Label>
                        <Select value={targetAccountId} onValueChange={setTargetAccountId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione uma conta" />
                          </SelectTrigger>
                          <SelectContent>
                            {accounts?.map((acc) => (
                              <SelectItem key={acc.id} value={acc.id}>
                                {acc.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {/* Account Role Assignment (only for org invites) */}
                    {inviteScope === "org" && accounts && accounts.length > 0 && (
                      <div className="space-y-2">
                        <Label>Acesso a Contas (opcional)</Label>
                        <div className="border rounded-md p-3 space-y-2 max-h-48 overflow-y-auto">
                          {accounts.map((acc) => (
                            <div key={acc.id} className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Checkbox
                                  id={`acc-${acc.id}`}
                                  checked={acc.id in selectedAccountRoles}
                                  onCheckedChange={(checked) => 
                                    toggleAccountRole(acc.id, checked as boolean)
                                  }
                                />
                                <label 
                                  htmlFor={`acc-${acc.id}`}
                                  className="text-sm cursor-pointer"
                                >
                                  {acc.name}
                                </label>
                              </div>
                              {acc.id in selectedAccountRoles && (
                                <Select
                                  value={selectedAccountRoles[acc.id]}
                                  onValueChange={(v) => 
                                    updateAccountRole(acc.id, v as AccountRole)
                                  }
                                >
                                  <SelectTrigger className="w-32 h-8">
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
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Selecione as contas que o usuário terá acesso imediato.
                        </p>
                      </div>
                    )}
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsDialogOpen(false)}
                    >
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={createInvite.isPending}>
                      {createInvite.isPending && (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      )}
                      Enviar Convite
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Convites ({invites?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : invites && invites.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Função</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Enviado em</TableHead>
                    {isOrgAdmin && <TableHead className="text-right">Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invites.map((invite) => (
                    <TableRow key={invite.id}>
                      <TableCell className="font-medium">{invite.email}</TableCell>
                      <TableCell>{getScopeBadge(invite)}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {ORG_ROLES[invite.role]?.label || invite.role}
                        </Badge>
                      </TableCell>
                      <TableCell>{getStatusBadge(invite.status)}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(invite.createdAt), "dd MMM yyyy", { locale: ptBR })}
                      </TableCell>
                      {isOrgAdmin && (
                        <TableCell className="text-right">
                          {invite.status === "pending" && (
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => copyInviteLink(invite)}
                              >
                                <Copy className="h-4 w-4 mr-1" />
                                Copiar Link
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => revokeInvite.mutate(invite.id)}
                                disabled={revokeInvite.isPending}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Nenhum convite encontrado</p>
                {isOrgAdmin && (
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => setIsDialogOpen(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Enviar primeiro convite
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </OrgLayout>
  );
}
