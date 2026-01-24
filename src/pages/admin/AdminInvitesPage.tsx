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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  Mail,
  Plus,
  MoreHorizontal,
  Loader2,
  Building2,
  Store,
  Send,
  XCircle,
  Copy,
  Clock,
} from "lucide-react";
import { formatDate, ORG_ROLES, ACCOUNT_ROLES } from "@/lib/constants";
import type { Database } from "@/integrations/supabase/types";

type OrgRole = Database["public"]["Enums"]["org_role"];
type AccountRole = Database["public"]["Enums"]["account_role"];
type InvitationStatus = Database["public"]["Enums"]["invitation_status"];
type Organization = Database["public"]["Tables"]["organizations"]["Row"];
type EcommerceAccount = Database["public"]["Tables"]["ecommerce_accounts"]["Row"];

interface Invitation {
  id: string;
  email: string;
  orgId: string;
  orgName: string;
  role: OrgRole;
  accountRoles: Record<string, AccountRole>;
  status: InvitationStatus;
  expiresAt: string | null;
  createdAt: string;
}

interface AccountAssignment {
  accountId: string;
  accountName: string;
  role: AccountRole;
  selected: boolean;
}

const INVITATION_STATUS_MAP: Record<InvitationStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pendente", variant: "secondary" },
  accepted: { label: "Aceito", variant: "default" },
  revoked: { label: "Revogado", variant: "destructive" },
  expired: { label: "Expirado", variant: "outline" },
};

export default function AdminInvitesPage() {
  const { user: currentUser } = useAuth();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Create invite dialog state
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [allOrgs, setAllOrgs] = useState<Organization[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const [selectedOrgRole, setSelectedOrgRole] = useState<OrgRole>("org_member");
  const [orgAccounts, setOrgAccounts] = useState<EcommerceAccount[]>([]);
  const [accountAssignments, setAccountAssignments] = useState<AccountAssignment[]>([]);

  useEffect(() => {
    fetchInvitations();
    fetchOrgs();
  }, []);

  // Fetch accounts when org changes
  useEffect(() => {
    if (selectedOrgId) {
      fetchOrgAccounts(selectedOrgId);
    } else {
      setOrgAccounts([]);
      setAccountAssignments([]);
    }
  }, [selectedOrgId]);

  const fetchInvitations = async () => {
    try {
      const { data, error } = await supabase
        .from("invitations")
        .select(`
          id,
          email,
          org_id,
          role,
          account_roles,
          invite_status,
          expires_at,
          created_at,
          organizations (name)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formattedInvitations: Invitation[] = (data || []).map((inv: any) => ({
        id: inv.id,
        email: inv.email,
        orgId: inv.org_id,
        orgName: inv.organizations?.name || "—",
        role: inv.role,
        accountRoles: inv.account_roles || {},
        status: inv.invite_status || "pending",
        expiresAt: inv.expires_at,
        createdAt: inv.created_at,
      }));

      setInvitations(formattedInvitations);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      toast.error("Erro ao carregar convites");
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

  const resetForm = () => {
    setInviteEmail("");
    setSelectedOrgId("");
    setSelectedOrgRole("org_member");
    setAccountAssignments([]);
  };

  const handleCreateInvite = async () => {
    if (!inviteEmail.trim()) {
      toast.error("Informe o email");
      return;
    }
    if (!selectedOrgId) {
      toast.error("Selecione uma organização");
      return;
    }

    setIsSubmitting(true);

    try {
      // Build account_roles JSONB
      const accountRoles: Record<string, AccountRole> = {};
      accountAssignments
        .filter((a) => a.selected)
        .forEach((a) => {
          accountRoles[a.accountId] = a.role;
        });

      // Generate token
      const token = crypto.randomUUID();
      
      // Set expiration to 7 days from now
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      const { error } = await supabase
        .from("invitations")
        .insert({
          email: inviteEmail.trim().toLowerCase(),
          org_id: selectedOrgId,
          role: selectedOrgRole,
          account_roles: accountRoles,
          token,
          invite_status: "pending",
          expires_at: expiresAt.toISOString(),
          invited_by: currentUser?.id,
        });

      if (error) throw error;

      toast.success(`Convite enviado para ${inviteEmail}`);
      setCreateDialogOpen(false);
      resetForm();
      fetchInvitations();
    } catch (error: any) {
      console.error("Error creating invitation:", error);
      toast.error(error.message || "Erro ao criar convite");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    try {
      const { error } = await supabase
        .from("invitations")
        .update({ invite_status: "revoked" })
        .eq("id", inviteId);

      if (error) throw error;

      toast.success("Convite revogado");
      fetchInvitations();
    } catch (error) {
      toast.error("Erro ao revogar convite");
    }
  };

  const handleCopyLink = async (inviteId: string) => {
    // In production, this would be a real invite link
    const link = `${window.location.origin}/invite/${inviteId}`;
    await navigator.clipboard.writeText(link);
    toast.success("Link copiado!");
  };

  const getAccountCount = (accountRoles: Record<string, AccountRole>) => {
    return Object.keys(accountRoles).length;
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <LoadingState message="Carregando convites..." />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageHeader
        title="Convites"
        description="Gerencie convites para novos usuários"
        actions={
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Novo convite
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
              <DialogHeader>
                <DialogTitle>Criar convite</DialogTitle>
                <DialogDescription>
                  Envie um convite para um novo usuário com acesso pré-configurado
                </DialogDescription>
              </DialogHeader>

              <ScrollArea className="flex-1 pr-4">
                <div className="space-y-6 py-4">
                  {/* Email */}
                  <div className="space-y-2">
                    <Label>Email do convidado</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="email@exemplo.com"
                        className="pl-10"
                      />
                    </div>
                  </div>

                  <Separator />

                  {/* Organization */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-primary" />
                      <h3 className="font-semibold">Organização</h3>
                    </div>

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

                  {/* Accounts */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Store className="h-5 w-5 text-primary" />
                      <h3 className="font-semibold">Contas E-commerce</h3>
                    </div>

                    {!selectedOrgId ? (
                      <p className="text-sm text-muted-foreground">
                        Selecione uma organização para ver as contas disponíveis
                      </p>
                    ) : orgAccounts.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Nenhuma conta encontrada nesta organização
                      </p>
                    ) : (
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
                    )}
                  </div>
                </div>
              </ScrollArea>

              <DialogFooter className="pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => {
                    setCreateDialogOpen(false);
                    resetForm();
                  }}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
                <Button onClick={handleCreateInvite} disabled={isSubmitting || !inviteEmail || !selectedOrgId}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Enviar convite
                    </>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="space-y-6">
        {invitations.length === 0 ? (
          <EmptyState
            icon="generic"
            title="Nenhum convite criado"
            description="Crie convites para adicionar usuários às organizações"
          />
        ) : (
          <div className="glass-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Organização</TableHead>
                  <TableHead>Role Org</TableHead>
                  <TableHead>Contas</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Criado em</TableHead>
                  <TableHead className="w-[70px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((invite) => (
                  <TableRow key={invite.id}>
                    <TableCell className="font-medium">{invite.email}</TableCell>
                    <TableCell>{invite.orgName}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {ORG_ROLES[invite.role]?.label || invite.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {getAccountCount(invite.accountRoles) > 0 ? (
                        <Badge variant="secondary">
                          {getAccountCount(invite.accountRoles)} conta(s)
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={INVITATION_STATUS_MAP[invite.status].variant}>
                        {INVITATION_STATUS_MAP[invite.status].label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(invite.createdAt)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleCopyLink(invite.id)}>
                            <Copy className="mr-2 h-4 w-4" />
                            Copiar link
                          </DropdownMenuItem>
                          {invite.status === "pending" && (
                            <DropdownMenuItem
                              onClick={() => handleRevokeInvite(invite.id)}
                              className="text-destructive"
                            >
                              <XCircle className="mr-2 h-4 w-4" />
                              Revogar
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
      </div>
    </AdminLayout>
  );
}
