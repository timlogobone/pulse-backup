import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";

export default function MonthPage() {
  return (
    <AppLayout>
      <PageHeader title="Pacing Mensal" description="Acompanhe o ritmo por semana (W1-W4)" />
      <div className="glass-card p-8 text-center text-muted-foreground">
        <p>Visualize resumo MTD, metas, ritmo por semana fixa e projeções.</p>
        <p className="mt-2 text-sm">Funcionalidade em implementação.</p>
      </div>
    </AppLayout>
  );
}
