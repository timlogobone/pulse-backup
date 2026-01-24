import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";

export default function ProjectionsPage() {
  return (
    <AppLayout>
      <PageHeader title="Projeções" description="Simule cenários alterando variáveis" />
      <div className="glass-card p-8 text-center text-muted-foreground">
        <p>Simule cenários alterando CPS, conversão, ticket e aprovação.</p>
        <p className="mt-2 text-sm">Funcionalidade em implementação.</p>
      </div>
    </AppLayout>
  );
}
