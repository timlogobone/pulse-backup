import React from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Truck, Construction } from "lucide-react";

export default function ShippingPage() {
  return (
    <AppLayout>
      <PageHeader 
        title="Frete" 
        description="Análise de custos de frete e impacto na conversão" 
      />
      <div className="glass-card p-12 text-center">
        <div className="flex justify-center mb-4">
          <div className="p-4 rounded-full bg-primary/10">
            <Truck className="h-12 w-12 text-primary" />
          </div>
        </div>
        <h2 className="text-xl font-semibold text-foreground mb-2">Em Desenvolvimento</h2>
        <p className="text-foreground/70 max-w-md mx-auto mb-4">
          Custos, média por UF, impacto no carrinho e simulações de incentivo. 
          Use frete como alavanca de conversão.
        </p>
        <div className="inline-flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full">
          <Construction className="h-4 w-4" />
          Funcionalidade em implementação
        </div>
      </div>
    </AppLayout>
  );
}
