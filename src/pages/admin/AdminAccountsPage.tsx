import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/layouts/AdminLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { formatDate, ECOMMERCE_PLATFORMS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Store, Search, MoreHorizontal, Loader2, Users, Building2, Package, Pencil, Power } from "lucide-react";

interface Account {
  id: string;
  name: string;
  platform: string | null;
  isActive: boolean;
  createdAt: string;
  orgId: string;
  orgName: string;
  membersCount: number;
}

interface Organization {
  id: string;
  name: string;
}

export default function AdminAccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState<string>("all");

  // Edit state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [editName, setEditName] = useState("");
  const [editPlatform, setEditPlatform] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchOrganizations = async () => {
    const { data, error } = await supabase
      .from("organizations")
      .select("id, name")
      .eq("is_active", true)
      .order("name");

    if (!error && data) {
      setOrganizations(data);
    }
  };

  const fetchAccounts = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from("ecommerce_accounts")
        .select(`
          id,
          name,
          platform,
          is_active,
          created_at,
          org_id,
          organizations!inner (name),
          account_members (id)
        `)
        .order("created_at", { ascending: false });

      if (orgFilter !== "all") {
        query = query.eq("org_id", orgFilter);
      }

      const { data, error } = await query;

      if (error) throw error;

      const formattedAccounts: Account[] = (data || []).map((acc: any) => ({
        id: acc.id,
        name: acc.name,
        platform: acc.platform,
        isActive: acc.is_active,
        createdAt: acc.created_at,
        orgId: acc.org_id,
        orgName: acc.organizations?.name || "—",
        membersCount: acc.account_members?.length || 0,
      }));

      setAccounts(formattedAccounts);
    } catch (error: any) {
      console.error("Error fetching accounts:", error);
      toast.error("Erro ao carregar contas");
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditClick = (account: Account) => {
    setEditingAccount(account);
    setEditName(account.name);
    setEditPlatform(account.platform || "");
    setEditDialogOpen(true);
  };

  const handleEditAccount = async () => {
    if (!editingAccount || !editName.trim()) return;
    setIsSubmitting(true);

    try {
      const { error } = await supabase
        .from("ecommerce_accounts")
        .update({
          name: editName,
          platform: editPlatform || null,
        })
        .eq("id", editingAccount.id);

      if (error) throw error;

      toast.success("Conta atualizada!");
      setEditDialogOpen(false);
      setEditingAccount(null);
      fetchAccounts();
    } catch (error: any) {
      console.error("Error updating account:", error);
      toast.error(error.message || "Erro ao atualizar conta");
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleAccountStatus = async (account: Account) => {
    try {
      const { error } = await supabase
        .from("ecommerce_accounts")
        .update({ is_active: !account.isActive })
        .eq("id", account.id);

      if (error) throw error;

      toast.success(
        account.isActive ? "Conta desativada" : "Conta ativada"
      );
      fetchAccounts();
    } catch (error: any) {
      console.error("Error toggling account status:", error);
      toast.error(error.message || "Erro ao alterar status");
    }
  };

  useEffect(() => {
    fetchOrganizations();
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [orgFilter]);

  const filteredAccounts = accounts.filter(
    (acc) =>
      acc.name.toLowerCase().includes(search.toLowerCase()) ||
      acc.orgName.toLowerCase().includes(search.toLowerCase())
  );

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageHeader
        title="Contas E-commerce"
        description="Gerencie todas as contas e-commerce do sistema"
      />

      <div className="glass-card">
        {/* Filters */}
        <div className="p-4 border-b border-border/50 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome ou organização..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={orgFilter} onValueChange={setOrgFilter}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue placeholder="Filtrar por org" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas organizações</SelectItem>
              {organizations.map((org) => (
                <SelectItem key={org.id} value={org.id}>
                  {org.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        {filteredAccounts.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
              <Package className="h-8 w-8 text-foreground/60" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Nenhuma conta encontrada</h3>
            <p className="text-foreground/70 max-w-sm">Não há contas e-commerce cadastradas no sistema</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Organização</TableHead>
                <TableHead>Plataforma</TableHead>
                <TableHead>Membros</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Criada em</TableHead>
                <TableHead className="w-[70px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAccounts.map((account) => (
                <TableRow key={account.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">{account.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      {account.orgName}
                    </div>
                  </TableCell>
                  <TableCell>
                    {account.platform || "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      {account.membersCount}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={account.isActive ? "badge-success" : "badge-destructive"}>
                      {account.isActive ? "Ativa" : "Inativa"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatDate(account.createdAt)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEditClick(account)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => toggleAccountStatus(account)}>
                          <Power className="mr-2 h-4 w-4" />
                          {account.isActive ? "Desativar" : "Ativar"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Conta</DialogTitle>
            <DialogDescription>
              Altere as informações da conta e-commerce
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Nome</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Nome da conta"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Plataforma</label>
              <Select value={editPlatform} onValueChange={setEditPlatform}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a plataforma" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Nenhuma</SelectItem>
                  {ECOMMERCE_PLATFORMS.map((platform) => (
                    <SelectItem key={platform.value} value={platform.value}>
                      {platform.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
              onClick={handleEditAccount}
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
