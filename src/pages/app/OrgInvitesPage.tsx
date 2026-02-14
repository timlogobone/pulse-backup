import React, { useState, useEffect, useCallback } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { useApp } from "@/contexts/AppContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, Mail } from "lucide-react";
import { InviteDialog } from "@/components/invites/InviteDialog";
import { InvitesTable, type Invitation } from "@/components/invites/InvitesTable";
import type { Database } from "@/integrations/supabase/types";

type AccountRole = Database["public"]["Enums"]["account_role"];

export default function OrgInvitesPage() {
  const { currentOrg, getCurrentOrgRole, accounts } = useApp();
  const { isSuperadmin } = useAuth();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const currentRole = getCurrentOrgRole();
  const canManage = isSuperadmin || currentRole === "org_owner" || currentRole === "org_admin";

  const fetchInvitations = useCallback(async () => {
    if (!currentOrg) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("invitations")
        .select("*")
        .eq("org_id", currentOrg.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted: Invitation[] = (data || []).filter((inv) => inv.invite_status !== 'revoked').map((inv) => ({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        status: inv.invite_status || "pending",
        createdAt: inv.created_at || "",
        expiresAt: inv.expires_at,
        accountRoles: (inv.account_roles as Record<string, AccountRole>) || {},
        token: inv.token,
        maxUses: (inv as any).max_uses ?? 1,
        usesCount: (inv as any).uses_count ?? 0,
      }));

      setInvitations(formatted);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      toast.error("Erro ao carregar convites");
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg]);

  useEffect(() => {
    if (currentOrg) fetchInvitations();
  }, [currentOrg, fetchInvitations]);

  const handleCreateInvite = async (data: {
    email: string | null;
    role: Database["public"]["Enums"]["org_role"];
    accountRoles: Record<string, AccountRole>;
    maxUses: number;
  }) => {
    if (!currentOrg) return;

    const { data: result, error } = await supabase.rpc("create_org_invite", {
      _org_id: currentOrg.id,
      _role: data.role,
      _email: data.email,
      _account_roles: data.accountRoles,
      _max_uses: data.maxUses,
    });

    if (error) throw error;

    const res = result as any;
    if (res?.token) {
      const slug = currentOrg.slug || currentOrg.id;
      const link = `${window.location.origin}/invite/${slug}/${res.token}`;
      await navigator.clipboard.writeText(link);
      toast.success("Convite criado! Link copiado para a área de transferência.");
    } else {
      toast.success("Convite criado!");
    }

    fetchInvitations();
  };

  const handleCopyLink = (invite: Invitation) => {
    if (!invite.token) {
      toast.error("Token não disponível para este convite");
      return;
    }
    const slug = currentOrg?.slug || currentOrg?.id || "";
    const link = `${window.location.origin}/invite/${slug}/${invite.token}`;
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
    } catch {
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
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Novo Convite
          </Button>
        }
      />

      <InviteDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        accounts={accounts}
        onSubmit={handleCreateInvite}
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
          <InvitesTable
            invitations={invitations}
            onCopyLink={handleCopyLink}
            onRevoke={handleRevoke}
          />
        )}
      </div>
    </AppLayout>
  );
}
