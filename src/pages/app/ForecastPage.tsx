import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";

export default function ForecastPage() {
  return (
    <AppLayout>
      <PageHeader title="Forecast" description="Modelo de distribuição semanal baseado no histórico" />
      <div className="glass-card p-8 text-center text-muted-foreground">
        <p>Cálculo automático de weekly_share_model baseado nos meses fechados do ano.</p>
        <p className="mt-2 text-sm">Funcionalidade em implementação.</p>
      </div>
    </AppLayout>
  );
}
