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
import { Mail, Clock, CheckCircle, XCircle, Plus, Loader2, Trash2 } from "lucide-react";
import { ORG_ROLES } from "@/lib/constants";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type OrgRole = Database["public"]["Enums"]["org_role"];

interface Invitation {
  id: string;
  email: string;
  role: OrgRole;
  status: string;
  createdAt: string;
  expiresAt: string | null;
}

export default function OrgInvitesPage() {
  const { currentOrg, isOrgAdmin } = useOrg();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<OrgRole>("org_member");

  const { data: invites, isLoading } = useQuery({
    queryKey: ["org-invites", currentOrg?.id],
    queryFn: async (): Promise<Invitation[]> => {
      if (!currentOrg?.id) return [];

      const { data, error } = await supabase
        .from("invitations")
        .select("*")
        .eq("org_id", currentOrg.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []).map((inv) => ({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        status: inv.invite_status || "pending",
        createdAt: inv.created_at || "",
        expiresAt: inv.expires_at,
      }));
    },
    enabled: !!currentOrg?.id,
  });

  const createInvite = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: OrgRole }) => {
      if (!currentOrg?.id) throw new Error("Organização não selecionada");

      const { data: userData } = await supabase.auth.getUser();
      const invitedBy = userData?.user?.id || null;

      // Generate unique token
      const token = crypto.randomUUID();

      const { error } = await supabase.from("invitations").insert({
        org_id: currentOrg.id,
        email,
        role,
        token,
        invited_by: invitedBy,
        invite_status: "pending",
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      });

      if (error) throw error;
      return token;
    },
    onSuccess: (token) => {
      queryClient.invalidateQueries({ queryKey: ["org-invites", currentOrg?.id] });
      const inviteUrl = `${window.location.origin}/invite/${token}`;
      toast.success(
        <div className="space-y-2">
          <p>Convite criado com sucesso!</p>
          <p className="text-xs text-muted-foreground break-all">{inviteUrl}</p>
        </div>
      );
      setIsDialogOpen(false);
      setEmail("");
      setRole("org_member");
    },
    onError: (error: any) => {
      toast.error("Erro ao enviar convite: " + error.message);
    },
  });

  const deleteInvite = useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await supabase
        .from("invitations")
        .delete()
        .eq("id", inviteId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["org-invites", currentOrg?.id] });
      toast.success("Convite removido");
    },
    onError: (error: any) => {
      toast.error("Erro ao remover convite: " + error.message);
    },
  });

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
      default:
        return (
          <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
            <Clock className="h-3 w-3 mr-1" />
            Pendente
          </Badge>
        );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    createInvite.mutate({ email: email.trim(), role });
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
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Novo Convite
                </Button>
              </DialogTrigger>
              <DialogContent>
                <form onSubmit={handleSubmit}>
                  <DialogHeader>
                    <DialogTitle>Convidar Usuário</DialogTitle>
                    <DialogDescription>
                      Envie um convite para adicionar um novo membro à organização.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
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
                    <div className="space-y-2">
                      <Label htmlFor="role">Função</Label>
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
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => deleteInvite.mutate(invite.id)}
                              disabled={deleteInvite.isPending}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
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
