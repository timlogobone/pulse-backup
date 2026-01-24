import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";

export default function DailyPage() {
  return (
    <AppLayout>
      <PageHeader title="Controle Diário" description="Registre receita, investimento e pedidos" />
      <div className="glass-card p-8 text-center text-muted-foreground">
        <p>Insira dados diários de receita, investimento, sessões e pedidos.</p>
        <p className="mt-2 text-sm">Funcionalidade em implementação.</p>
      </div>
    </AppLayout>
  );
}
