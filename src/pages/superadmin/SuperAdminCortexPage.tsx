import React from "react";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { Brain } from "lucide-react";

export default function SuperAdminCortexPage() {
  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Cortex (IA)</h1>
          <p className="text-muted-foreground">Gerenciamento de modelos e configurações de IA</p>
        </div>

        <div className="glass-card p-12">
          <div className="flex flex-col items-center justify-center text-center">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Brain className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Central de IA — Cortex</h3>
            <p className="text-muted-foreground max-w-md mb-4">
              Em breve: gerenciamento de prompts, modelos, custos de IA e
              configurações avançadas de insights automáticos.
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium">
              Em desenvolvimento
            </div>
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
}
