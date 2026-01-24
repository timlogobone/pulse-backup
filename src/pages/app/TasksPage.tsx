import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";

export default function TasksPage() {
  return (
    <AppLayout>
      <PageHeader title="Tarefas" description="Gerencie ações e próximos passos" />
      <div className="glass-card p-8 text-center text-foreground/70">
        <p>Lista de tarefas com status, ICE score e prazo.</p>
        <p className="mt-2 text-sm text-foreground/60">Funcionalidade em implementação.</p>
      </div>
    </AppLayout>
  );
}
