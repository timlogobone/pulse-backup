import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { OrgLayout } from "@/components/layouts/OrgLayout";
import { useOrg } from "@/contexts/OrgContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Store, ArrowRight, Loader2, MoreVertical, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CreateAccountDialog } from "@/components/org/CreateAccountDialog";
import { AccountLogoUpload } from "@/components/org/AccountLogoUpload";

interface Account {
  id: string;
  name: string;
  platform: string | null;
  segment: string | null;
  is_active: boolean;
  logo_url: string | null;
}

export default function OrgAccountsPage() {
  const { currentOrg, isOrgAdmin } = useOrg();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState<Account | null>(null);

  const fetchAccounts = async () => {
    if (!currentOrg) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("ecommerce_accounts")
        .select("id, name, platform, segment, is_active, logo_url")
        .eq("org_id", currentOrg.id)
        .order("name");
      if (error) throw error;
      setAccounts(data || []);
    } catch (error) {
      console.error("Error fetching accounts:", error);
      toast.error("Erro ao carregar contas");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, [currentOrg]);

  const handleAccountClick = (accountId: string) => {
    navigate(`/account/${accountId}/overview`);
  };

  const handleToggleActive = async (e: React.MouseEvent, account: Account) => {
    e.stopPropagation();
    try {
      const { error } = await supabase
        .from("ecommerce_accounts")
        .update({ is_active: !account.is_active })
        .eq("id", account.id);
      if (error) throw error;
      toast.success(account.is_active ? "Conta desativada" : "Conta ativada");
      fetchAccounts();
    } catch (error: any) {
      toast.error(error.message || "Erro ao alterar status");
    }
  };

  const handleDeleteAccount = async () => {
    if (!accountToDelete) return;
    try {
      const { data, error } = await supabase.rpc("delete_account", {
        _account_id: accountToDelete.id,
      });
      if (error) throw error;
      toast.success("Conta excluída com sucesso");
      setAccountToDelete(null);
      fetchAccounts();
    } catch (error: any) {
      toast.error(error.message || "Erro ao excluir conta");
    }
  };

  if (isLoading) {
    return (
      <OrgLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </OrgLayout>
    );
  }

  return (
    <OrgLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Contas</h1>
            <p className="text-muted-foreground">
              Gerencie as contas de e-commerce da organização
            </p>
          </div>
          {isOrgAdmin && (
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Nova Conta
            </Button>
          )}
        </div>

        <CreateAccountDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
          onSuccess={fetchAccounts}
        />

        {accounts.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Store className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Nenhuma conta encontrada</h3>
              <p className="text-muted-foreground text-center mb-4">
                {isOrgAdmin
                  ? "Crie sua primeira conta de e-commerce para começar"
                  : "Você ainda não tem acesso a nenhuma conta"}
              </p>
              {isOrgAdmin && (
                <Button onClick={() => setIsCreateDialogOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Criar primeira conta
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {accounts.map((account) => (
              <Card
                key={account.id}
                className="cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => handleAccountClick(account.id)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <AccountLogoUpload
                        accountId={account.id}
                        logoUrl={account.logo_url}
                        accountName={account.name}
                        size="sm"
                        editable={isOrgAdmin}
                        onUploaded={() => fetchAccounts()}
                      />
                      <div>
                        <CardTitle className="text-lg">{account.name}</CardTitle>
                        <CardDescription className="text-xs">
                          {account.platform || "Não definido"}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge variant={account.is_active ? "default" : "secondary"}>
                        {account.is_active ? "Ativa" : "Inativa"}
                      </Badge>
                      {isOrgAdmin && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => handleToggleActive(e, account)}>
                              <Power className="h-4 w-4 mr-2" />
                              {account.is_active ? "Desativar" : "Ativar"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAccountToDelete(account);
                              }}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>{account.segment || "Segmento não definido"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Delete Account Confirmation */}
      <AlertDialog open={!!accountToDelete} onOpenChange={(open) => !open && setAccountToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir conta?</AlertDialogTitle>
            <AlertDialogDescription>
              A conta <strong>{accountToDelete?.name}</strong> e todos os seus dados (pedidos, KPIs, integrações, membros) serão permanentemente excluídos. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir permanentemente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </OrgLayout>
  );
}