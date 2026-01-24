import React from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { useApp } from "@/contexts/AppContext";
import { EmptyState, LoadingState } from "@/components/shared/EmptyState";
import { Building2 } from "lucide-react";

export default function OrgsPage() {
  const { organizations, setCurrentOrg, isLoading } = useApp();
  const navigate = useNavigate();

  const handleSelectOrg = (org: any) => {
    setCurrentOrg(org);
    navigate(`/app/org/${org.id}/accounts`);
  };

  if (isLoading) {
    return <LoadingState message="Carregando organizações..." />;
  }

  return (
    <div className="min-h-screen bg-background dark p-8">
      <div className="max-w-4xl mx-auto">
        <PageHeader title="Suas Organizações" description="Selecione uma organização para continuar" />

        {organizations.length === 0 ? (
          <EmptyState
            icon="building"
            title="Nenhuma organização"
            description="Você ainda não faz parte de nenhuma organização. Aguarde ser adicionado a uma."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {organizations.map((m) => (
              <button
                key={m.organization.id}
                onClick={() => handleSelectOrg(m.organization)}
                className="glass-card-hover p-6 text-left transition-all"
              >
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Building2 className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold">{m.organization.name}</p>
                    <p className="text-sm text-muted-foreground capitalize">{m.role}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
