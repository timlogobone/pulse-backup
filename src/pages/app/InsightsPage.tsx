import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";

export default function InsightsPage() {
  return (
    <AppLayout>
      <PageHeader title="Insights" description="Diagnósticos e ações priorizadas por IA" />
      <div className="glass-card p-8 text-center text-foreground/70">
        <p>Feed de insights com diagnósticos, riscos e ações sugeridas (ICE).</p>
        <p className="mt-2 text-sm text-foreground/60">Funcionalidade em implementação.</p>
      </div>
    </AppLayout>
  );
}
