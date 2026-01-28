import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { CalendarDays, Construction } from "lucide-react";

export default function ActionPlanningPage() {
  return (
    <AppLayout>
      <PageHeader 
        title="Planejamento de Ações" 
        description="Distribua ações e metas por semana fixa do mês" 
      />
      <div className="glass-card p-12 text-center">
        <div className="flex justify-center mb-4">
          <div className="p-4 rounded-full bg-primary/10">
            <CalendarDays className="h-12 w-12 text-primary" />
          </div>
        </div>
        <h2 className="text-xl font-semibold text-foreground mb-2">Em Desenvolvimento</h2>
        <p className="text-foreground/70 max-w-md mx-auto mb-4">
          Planeje o mês por semanas fixas (1–7 | 8–15 | 16–23 | 24–31), distribuindo peso de 
          faturamento e definindo as ações que vão "carregar" o mês.
        </p>
        <div className="inline-flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full">
          <Construction className="h-4 w-4" />
          Funcionalidade em implementação
        </div>
      </div>
    </AppLayout>
  );
}
