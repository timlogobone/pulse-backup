import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { useApp } from "@/contexts/AppContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Store, Loader2 } from "lucide-react";
import { AccountLogoUpload } from "@/components/org/AccountLogoUpload";

export default function AccountsPage() {
  const { currentOrg, accounts, refreshAccounts, setCurrentAccount } = useApp();
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreate = async () => {
    if (!accountName.trim() || !currentOrg) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from("ecommerce_accounts").insert({
        org_id: currentOrg.id,
        name: accountName,
      });
      if (error) throw error;
      toast.success("Conta criada!");
      setDialogOpen(false);
      setAccountName("");
      refreshAccounts();
    } catch (e) {
      toast.error("Erro ao criar conta");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelect = (account: any) => {
    setCurrentAccount(account);
    navigate(`/app/org/${currentOrg?.id}/account/${account.id}/overview`);
  };

  return (
    <AppLayout>
      <PageHeader
        title="Contas E-commerce"
        description="Gerencie suas lojas virtuais"
        actions={
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> Nova Conta
          </Button>
        }
      />

      {accounts.length === 0 ? (
        <EmptyState
          icon="building"
          title="Nenhuma conta"
          description="Crie sua primeira conta e-commerce para começar."
          action={{ label: "Criar Conta", onClick: () => setDialogOpen(true) }}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {accounts.map((account) => (
            <button
              key={account.id}
              onClick={() => handleSelect(account)}
              className="glass-card-hover p-6 text-left"
            >
                <div className="flex items-center gap-4">
                  <AccountLogoUpload
                    accountId={account.id}
                    logoUrl={account.logo_url ?? null}
                    accountName={account.name}
                    size="md"
                    editable
                    onUploaded={() => refreshAccounts()}
                  />
                  <div>
                    <p className="font-semibold text-foreground">{account.name}</p>
                    <p className="text-sm text-foreground/70">{account.platform || "Sem plataforma"}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova Conta E-commerce</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Nome da loja"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
