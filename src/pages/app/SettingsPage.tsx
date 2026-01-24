import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { useApp } from "@/contexts/AppContext";

export default function SettingsPage() {
  const { currentAccount } = useApp();

  return (
    <AppLayout>
      <PageHeader title="Configurações" description="Configure sua conta e-commerce" />
      <div className="glass-card p-6 space-y-4">
        <div>
          <p className="text-sm text-muted-foreground">Nome da conta</p>
          <p className="font-medium">{currentAccount?.name}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Plataforma</p>
          <p className="font-medium">{currentAccount?.platform || "Não configurada"}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Timezone</p>
          <p className="font-medium">{currentAccount?.timezone}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Moeda</p>
          <p className="font-medium">{currentAccount?.currency}</p>
        </div>
      </div>
    </AppLayout>
  );
}
