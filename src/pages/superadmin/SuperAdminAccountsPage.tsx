import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Loader2, ExternalLink, MoreHorizontal, Trash2, Search, Eye } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

interface Account {
  id: string;
  name: string;
  platform: string | null;
  timezone: string | null;
  currency: string | null;
  segment: string | null;
  is_active: boolean;
  created_at: string;
  org_id: string;
  org_name?: string;
}

interface OrgOption {
  id: string;
  name: string;
}

export default function SuperAdminAccountsPage() {
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState<string>("all");
  const [deleteAccount, setDeleteAccount] = useState<Account | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [accountsRes, orgsRes] = await Promise.all([
        supabase.from("ecommerce_accounts").select("*, organizations (name)").order("created_at", { ascending: false }),
        supabase.from("organizations").select("id, name").order("name"),
      ]);

      if (accountsRes.error) throw accountsRes.error;

      const enriched = (accountsRes.data || []).map((acc) => ({
        ...acc,
        org_name: (acc.organizations as any)?.name || "-",
      }));
      setAccounts(enriched);
      setOrgs(orgsRes.data || []);
    } catch (error) {
      console.error("Error fetching accounts:", error);
      toast.error("Erro ao carregar contas");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleDelete = async () => {
    if (!deleteAccount) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase.rpc("superadmin_delete_account", { _account_id: deleteAccount.id });
      if (error) throw error;
      toast.success("Conta deletada");
      setDeleteAccount(null);
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Erro ao deletar");
    } finally {
      setIsDeleting(false);
    }
  };

  const getPlatformBadge = (platform: string | null) => {
    if (!platform) return <Badge variant="outline">-</Badge>;
    const colors: Record<string, string> = {
      shopify: "bg-green-500/10 text-green-500 border-green-500/30",
      woocommerce: "bg-purple-500/10 text-purple-500 border-purple-500/30",
      nuvemshop: "bg-blue-500/10 text-blue-500 border-blue-500/30",
      wbuy: "bg-amber-500/10 text-amber-500 border-amber-500/30",
      vtex: "bg-pink-500/10 text-pink-500 border-pink-500/30",
    };
    return <Badge className={colors[platform.toLowerCase()] || ""}>{platform}</Badge>;
  };

  const filtered = accounts.filter((acc) => {
    const matchesSearch = !search || acc.name.toLowerCase().includes(search.toLowerCase()) || acc.org_name?.toLowerCase().includes(search.toLowerCase());
    const matchesOrg = orgFilter === "all" || acc.org_id === orgFilter;
    return matchesSearch && matchesOrg;
  });

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Contas</h1>
          <p className="text-muted-foreground">Todas as contas e-commerce ({accounts.length})</p>
        </div>

        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar por nome ou organização..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={orgFilter} onValueChange={setOrgFilter}>
            <SelectTrigger className="w-[220px]"><SelectValue placeholder="Organização" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas organizações</SelectItem>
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
                  <TableHead>Conta</TableHead>
                  <TableHead>Organização</TableHead>
                  <TableHead>Plataforma</TableHead>
                  <TableHead>Segmento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Criada em</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">Nenhuma conta encontrada</TableCell>
                  </TableRow>
                ) : (
                  filtered.map((acc) => (
                    <TableRow key={acc.id}>
                      <TableCell className="font-medium">{acc.name}</TableCell>
                      <TableCell className="text-sm">{acc.org_name}</TableCell>
                      <TableCell>{getPlatformBadge(acc.platform)}</TableCell>
                      <TableCell className="text-sm capitalize">{acc.segment || "-"}</TableCell>
                      <TableCell>
                        {acc.is_active ? (
                          <Badge className="bg-green-500/10 text-green-500 border-green-500/30">Ativa</Badge>
                        ) : (
                          <Badge className="bg-red-500/10 text-red-500 border-red-500/30">Inativa</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(acc.created_at), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => navigate(`/account/${acc.id}/overview`)}>
                              <Eye className="mr-2 h-4 w-4" /> Acessar Conta
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => setDeleteAccount(acc)} className="text-destructive">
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

      <AlertDialog open={!!deleteAccount} onOpenChange={(open) => !open && setDeleteAccount(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deletar conta?</AlertDialogTitle>
            <AlertDialogDescription>
              Todos os dados de <strong>{deleteAccount?.name}</strong> serão permanentemente removidos (pedidos, KPIs, integrações, etc).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isDeleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Deletar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SuperAdminLayout>
  );
}
