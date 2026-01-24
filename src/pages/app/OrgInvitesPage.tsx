import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { useApp } from "@/contexts/AppContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { ORG_ROLES, ACCOUNT_ROLES, formatDate } from "@/lib/constants";
import { Loader2, Plus, Mail, Copy, Trash2, Store } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type OrgRole = Database["public"]["Enums"]["org_role"];
type AccountRole = Database["public"]["Enums"]["account_role"];
type InvitationStatus = Database["public"]["Enums"]["invitation_status"];
type EcommerceAccount = Database["public"]["Tables"]["ecommerce_accounts"]["Row"];

interface Invitation {
  id: string;
  email: string;
  role: OrgRole;
  status: InvitationStatus;
  createdAt: string;
  expiresAt: string | null;
  accountRoles: Record<string, AccountRole>;
}

interface AccountAssignment {
  accountId: string;
  accountName: string;
  role: AccountRole;
  selected: boolean;
}

const STATUS_MAP: Record<InvitationStatus, { label: string; className: string }> = {
  pending: { label: "Pendente", className: "badge-warning" },
  accepted: { label: "Aceito", className: "badge-success" },
  expired: { label: "Expirado", className: "badge-danger" },
  revoked: { label: "Revogado", className: "badge-danger" },
};

export default function OrgInvitesPage() {
  const { currentOrg, getCurrentOrgRole, accounts } = useApp();
  const { appUser, isSuperadmin } = useAuth();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("org_member");
  const [accountAssignments, setAccountAssignments] = useState<AccountAssignment[]>([]);

  const currentRole = getCurrentOrgRole();
  const canManage = isSuperadmin || currentRole === "org_owner" || currentRole === "org_admin";

  useEffect(() => {
    if (currentOrg) {
      fetchInvitations();
    }
  }, [currentOrg]);

  useEffect(() => {
    // Initialize account assignments when accounts change
    setAccountAssignments(
      accounts.map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        role: "account_member" as AccountRole,
        selected: false,
      }))
    );
  }, [accounts]);

  const fetchInvitations = async () => {
    if (!currentOrg) return;
    setIsLoading(true);

    try {
      const { data, error } = await supabase
        .from("invitations")
        .select("*")
        .eq("org_id", currentOrg.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted: Invitation[] = (data || []).map((inv) => ({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        status: inv.invite_status || "pending",
        createdAt: inv.created_at || "",
        expiresAt: inv.expires_at,
        accountRoles: (inv.account_roles as Record<string, AccountRole>) || {},
      }));

      setInvitations(formatted);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      toast.error("Erro ao carregar convites");
    } finally {
      setIsLoading(false);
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
    setInviteRole("org_member");
    setAccountAssignments(
      accounts.map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        role: "account_member" as AccountRole,
        selected: false,
      }))
    );
  };

  const handleCreateInvite = async () => {
    if (!currentOrg || !inviteEmail.trim() || !appUser) return;
    setIsSubmitting(true);

    try {
      // Build account_roles JSONB
      const selectedAccounts = accountAssignments.filter((a) => a.selected);
      const accountRoles: Record<string, AccountRole> = {};
      selectedAccounts.forEach((a) => {
        accountRoles[a.accountId] = a.role;
      });

      // Generate token
      const token = crypto.randomUUID();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      const { error } = await supabase.from("invitations").insert({
        email: inviteEmail.toLowerCase().trim(),
        org_id: currentOrg.id,
        role: inviteRole,
        account_roles: accountRoles,
        token,
        expires_at: expiresAt.toISOString(),
        invited_by: appUser.id,
      });

      if (error) throw error;

      toast.success("Convite enviado!");
      setDialogOpen(false);
      resetForm();
      fetchInvitations();
    } catch (error: any) {
      console.error("Error creating invite:", error);
      toast.error(error.message || "Erro ao criar convite");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyLink = (invite: Invitation) => {
    const link = `${window.location.origin}/invite/${invite.id}`;
    navigator.clipboard.writeText(link);
    toast.success("Link copiado!");
  };

  const handleRevoke = async (inviteId: string) => {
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

  if (!currentOrg) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  if (!canManage) {
    return (
      <AppLayout>
        <PageHeader title="Convites" description="Você não tem permissão para gerenciar convites" />
        <EmptyState
          icon="generic"
          title="Acesso restrito"
          description="Apenas administradores podem gerenciar convites."
        />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageHeader
        title="Convites"
        description="Gerencie convites para sua organização"
        actions={
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Novo Convite
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Enviar Convite</DialogTitle>
                <DialogDescription>
                  Convide um novo membro para a organização
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="email@exemplo.com"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Role na organização</Label>
                  <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as OrgRole)}>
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

                {accounts.length > 0 && (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Store className="h-4 w-4 text-primary" />
                        <Label>Acesso às contas (opcional)</Label>
                      </div>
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
                              <span className="font-medium text-sm">{assignment.accountName}</span>
                            </div>
                            {assignment.selected && (
                              <Select
                                value={assignment.role}
                                onValueChange={(v) => updateAccountRole(assignment.accountId, v as AccountRole)}
                              >
                                <SelectTrigger className="w-36 h-8">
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
                  </>
                )}
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setDialogOpen(false);
                    resetForm();
                  }}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={handleCreateInvite}
                  disabled={isSubmitting || !inviteEmail.trim()}
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Mail className="h-4 w-4 mr-2" />
                  )}
                  Enviar Convite
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="glass-card">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : invitations.length === 0 ? (
          <div className="p-12 text-center">
            <Mail className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nenhum convite</h3>
            <p className="text-muted-foreground mb-4">
              Envie convites para adicionar membros à organização
            </p>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Enviar Convite
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Contas</TableHead>
                <TableHead>Criado em</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitations.map((invite) => (
                <TableRow key={invite.id}>
                  <TableCell className="font-medium">{invite.email}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {ORG_ROLES[invite.role]?.label || invite.role}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={STATUS_MAP[invite.status]?.className}>
                      {STATUS_MAP[invite.status]?.label || invite.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {Object.keys(invite.accountRoles).length > 0 ? (
                      <Badge variant="secondary">
                        {Object.keys(invite.accountRoles).length} conta(s)
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatDate(invite.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {invite.status === "pending" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleCopyLink(invite)}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => handleRevoke(invite.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </AppLayout>
  );
}
