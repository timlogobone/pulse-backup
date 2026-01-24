import React, { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layouts/AdminLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { supabase } from "@/integrations/supabase/client";
import { Users, Building2, CreditCard, Clock, CheckCircle, XCircle } from "lucide-react";
import { LoadingState } from "@/components/shared/EmptyState";

interface DashboardStats {
  totalUsers: number;
  pendingUsers: number;
  approvedUsers: number;
  blockedUsers: number;
  totalOrgs: number;
  activeOrgs: number;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      // Fetch user counts by status
      const { data: accessData } = await supabase
        .from("user_access")
        .select("status");

      const pendingUsers = accessData?.filter((u) => u.status === "pending").length || 0;
      const approvedUsers = accessData?.filter((u) => u.status === "approved").length || 0;
      const blockedUsers = accessData?.filter((u) => u.status === "blocked").length || 0;
      const totalUsers = accessData?.length || 0;

      // Fetch org counts
      const { data: orgsData } = await supabase
        .from("organizations")
        .select("is_active");

      const totalOrgs = orgsData?.length || 0;
      const activeOrgs = orgsData?.filter((o) => o.is_active).length || 0;

      setStats({
        totalUsers,
        pendingUsers,
        approvedUsers,
        blockedUsers,
        totalOrgs,
        activeOrgs,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <LoadingState message="Carregando estatísticas..." />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PageHeader
        title="Admin Console"
        description="Visão geral do sistema e gestão de usuários"
      />

      <div className="space-y-8">
        {/* Quick stats */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            title="Total de Usuários"
            value={stats?.totalUsers || 0}
            icon={<Users className="h-5 w-5" />}
          />
          <MetricCard
            title="Aguardando Aprovação"
            value={stats?.pendingUsers || 0}
            icon={<Clock className="h-5 w-5 text-warning" />}
            className={stats?.pendingUsers ? "border-warning/50" : ""}
          />
          <MetricCard
            title="Organizações Ativas"
            value={stats?.activeOrgs || 0}
            subtitle={`${stats?.totalOrgs || 0} total`}
            icon={<Building2 className="h-5 w-5" />}
          />
          <MetricCard
            title="Usuários Bloqueados"
            value={stats?.blockedUsers || 0}
            icon={<XCircle className="h-5 w-5 text-destructive" />}
          />
        </div>

        {/* Superadmin setup instructions */}
        <div className="glass-card p-6 space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            Configuração do Superadmin
          </h3>
          <p className="text-muted-foreground">
            Para definir um usuário como superadmin, execute o seguinte comando SQL no 
            Lovable Cloud (aba SQL Editor) substituindo o UUID pelo ID do usuário:
          </p>
          <pre className="bg-muted/50 p-4 rounded-lg overflow-x-auto text-sm">
            <code>{`-- Definir superadmin via app_metadata
UPDATE auth.users
SET raw_app_meta_data = 
  raw_app_meta_data || '{"app_role": "superadmin"}'::jsonb
WHERE email = 'seu-email@exemplo.com';`}</code>
          </pre>
          <p className="text-sm text-muted-foreground">
            Após executar, o usuário precisa fazer logout e login novamente para 
            aplicar a nova role.
          </p>
        </div>

        {/* Status breakdown */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-lg bg-warning/20 flex items-center justify-center">
                <Clock className="h-5 w-5 text-warning" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.pendingUsers || 0}</p>
                <p className="text-sm text-muted-foreground">Pendentes</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Usuários aguardando aprovação para acessar o sistema.
            </p>
          </div>

          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-lg bg-success/20 flex items-center justify-center">
                <CheckCircle className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.approvedUsers || 0}</p>
                <p className="text-sm text-muted-foreground">Aprovados</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Usuários com acesso ativo ao sistema.
            </p>
          </div>

          <div className="glass-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-lg bg-destructive/20 flex items-center justify-center">
                <XCircle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.blockedUsers || 0}</p>
                <p className="text-sm text-muted-foreground">Bloqueados</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Usuários com acesso bloqueado.
            </p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
