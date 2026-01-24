import React, { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layouts/AdminLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingState, EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Search,
  Plus,
  Building2,
  Users,
  Store,
  Loader2,
  MoreHorizontal,
  Pencil,
  Power,
} from "lucide-react";
import { formatDate } from "@/lib/constants";

interface Organization {
  id: string;
  name: string;
  slug: string | null;
  isActive: boolean;
  createdAt: string;
  membersCount: number;
  accountsCount: number;
}

export default function AdminOrgsPage() {
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [editName, setEditName] = useState("");

  useEffect(() => {
    fetchOrgs();
  }, []);

  const fetchOrgs = async () => {
    try {
      const { data, error } = await supabase
        .from("organizations")
        .select(`
          id,
          name,
          slug,
          is_active,
          created_at,
          org_members (count),
          ecommerce_accounts (count)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formattedOrgs: Organization[] = (data || []).map((org: any) => ({
        id: org.id,
        name: org.name,
        slug: org.slug,
        isActive: org.is_active,
        createdAt: org.created_at,
        membersCount: org.org_members?.[0]?.count || 0,
        accountsCount: org.ecommerce_accounts?.[0]?.count || 0,
      }));

      setOrgs(formattedOrgs);
    } catch (error) {
      console.error("Error fetching orgs:", error);
      toast.error("Erro ao carregar organizações");
    } finally {
      setIsLoading(false);
    }
  };

  const filteredOrgs = orgs.filter((org) =>
    org.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreateOrg = async () => {
    if (!newOrgName.trim()) return;
    setIsSubmitting(true);

    try {
      const slug = newOrgName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

      const { error } = await supabase.from("organizations").insert({
        name: newOrgName,
        slug: `${slug}-${Date.now()}`,
      });

      if (error) throw error;

      toast.success("Organização criada com sucesso!");
      setCreateDialogOpen(false);
      setNewOrgName("");
      fetchOrgs();
    } catch (error) {
      toast.error("Erro ao criar organização");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditClick = (org: Organization) => {
    setEditingOrg(org);
    setEditName(org.name);
    setEditDialogOpen(true);
  };

  const handleEditOrg = async () => {
    if (!editingOrg || !editName.trim()) return;
    setIsSubmitting(true);

    try {
      const { error } = await supabase
        .from("organizations")
        .update({ name: editName })
        .eq("id", editingOrg.id);

      if (error) throw error;

      toast.success("Organização atualizada!");
      setEditDialogOpen(false);
      setEditingOrg(null);
      fetchOrgs();
    } catch (error) {
      toast.error("Erro ao atualizar organização");
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleOrgStatus = async (org: Organization) => {
    try {
      const { error } = await supabase
        .from("organizations")
        .update({ is_active: !org.isActive })
        .eq("id", org.id);

      if (error) throw error;

      toast.success(
        org.isActive
          ? "Organização desativada"
          : "Organização ativada"
      );
      fetchOrgs();
    } catch (error) {
      toast.error("Erro ao atualizar organização");
    }
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <LoadingState message="Carregando organizações..." />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageHeader
        title="Organizações"
        description="Gerencie organizações e seus membros"
        actions={
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Nova Organização
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Criar Organização</DialogTitle>
                <DialogDescription>
                  Crie uma nova organização vazia. Você poderá adicionar membros depois.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Nome da Organização</label>
                  <Input
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                    placeholder="Ex: Minha Empresa"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setCreateDialogOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={handleCreateOrg}
                  disabled={isSubmitting || !newOrgName.trim()}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Criando...
                    </>
                  ) : (
                    "Criar"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="space-y-6">
        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar organização..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {filteredOrgs.length === 0 ? (
          <EmptyState
            icon="building"
            title="Nenhuma organização encontrada"
            description="Crie a primeira organização para começar."
            action={{
              label: "Criar Organização",
              onClick: () => setCreateDialogOpen(true),
            }}
          />
        ) : (
          <div className="glass-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organização</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Membros</TableHead>
                  <TableHead>Contas</TableHead>
                  <TableHead>Criada em</TableHead>
                  <TableHead className="w-[70px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrgs.map((org) => (
                  <TableRow key={org.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{org.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {org.slug}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          org.isActive
                            ? "badge-success"
                            : "badge-danger"
                        }
                      >
                        {org.isActive ? "Ativa" : "Inativa"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Users className="h-4 w-4" />
                        <span>{org.membersCount}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Store className="h-4 w-4" />
                        <span>{org.accountsCount}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(org.createdAt)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEditClick(org)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Editar nome
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggleOrgStatus(org)}>
                            <Power className="mr-2 h-4 w-4" />
                            {org.isActive ? "Desativar" : "Ativar"}
                          </DropdownMenuItem>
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

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Organização</DialogTitle>
            <DialogDescription>
              Altere o nome da organização
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Nome</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Nome da organização"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleEditOrg}
              disabled={isSubmitting || !editName.trim()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Salvar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
