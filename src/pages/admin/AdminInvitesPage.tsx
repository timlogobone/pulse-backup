import React from "react";
import { AdminLayout } from "@/components/layouts/AdminLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Mail } from "lucide-react";

export default function AdminInvitesPage() {
  return (
    <AdminLayout>
      <PageHeader
        title="Convites"
        description="Gerencie convites para novos usuários"
      />

      <div className="glass-card p-12">
        <div className="flex flex-col items-center justify-center text-center">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Mail className="h-8 w-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Sistema de convites</h3>
          <p className="text-muted-foreground max-w-md mb-4">
            Em breve você poderá criar convites personalizados para usuários 
            acessarem organizações específicas com roles pré-definidas.
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-warning/10 border border-warning/20 text-warning text-sm font-medium">
            Em desenvolvimento
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
