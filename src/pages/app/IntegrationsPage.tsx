import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Plug } from "lucide-react";

export default function IntegrationsPage() {
  return (
    <AppLayout>
      <PageHeader title="Integrações" description="Conecte suas plataformas" />
      <div className="glass-card p-12 text-center">
        <div className="flex justify-center mb-4">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
            <Plug className="h-8 w-8 text-primary" />
          </div>
        </div>
        <h3 className="text-lg font-semibold mb-2">Integrações em breve</h3>
        <p className="text-muted-foreground max-w-md mx-auto">
          Conecte Shopify, VTEX, Meta Ads, Google Ads e mais para importar dados automaticamente.
        </p>
        <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-warning/10 text-warning text-sm font-medium">
          MVP: Entrada manual de dados
        </div>
      </div>
    </AppLayout>
  );
}
