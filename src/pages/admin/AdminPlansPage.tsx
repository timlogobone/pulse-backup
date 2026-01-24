import React from "react";
import { AdminLayout } from "@/components/layouts/AdminLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { CreditCard } from "lucide-react";

export default function AdminPlansPage() {
  return (
    <AdminLayout>
      <PageHeader
        title="Planos"
        description="Configure planos e assinaturas"
      />

      <div className="glass-card p-12">
        <div className="flex flex-col items-center justify-center text-center">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <CreditCard className="h-8 w-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Gerenciamento de planos</h3>
          <p className="text-muted-foreground max-w-md mb-4">
            Em breve você poderá criar e gerenciar planos de assinatura com 
            diferentes limites e funcionalidades.
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-warning/10 border border-warning/20 text-warning text-sm font-medium">
            Fase 2 - Em desenvolvimento
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
