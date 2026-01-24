import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";

export default function PlanningPage() {
  return (
    <AppLayout>
      <PageHeader title="Planejamento Anual" description="Configure drivers e metas mensais" />
      <div className="glass-card p-8 text-center text-muted-foreground">
        <p>Configure seus drivers de performance e metas mensais de faturamento e investimento.</p>
        <p className="mt-2 text-sm">Funcionalidade em implementação.</p>
      </div>
    </AppLayout>
  );
}
