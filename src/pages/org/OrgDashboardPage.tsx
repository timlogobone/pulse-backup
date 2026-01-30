import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { OrgLayout } from "@/components/layouts/OrgLayout";
import { useOrg } from "@/contexts/OrgContext";
import { useAccount } from "@/contexts/AccountContext";
import { useOrgStats } from "@/hooks/useOrgStats";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Store, Users, TrendingUp, BarChart3, Plus, ChevronRight, Building2 } from "lucide-react";
import { formatNumber, formatCurrency, ORG_TYPES } from "@/lib/constants";

export default function OrgDashboardPage() {
  const { currentOrg, isAgency } = useOrg();
  const { accounts } = useAccount();
  const { data: stats, isLoading } = useOrgStats();
  const navigate = useNavigate();

  const handleAccountClick = (accountId: string) => {
    navigate(`/account/${accountId}/overview`);
  };

  // Get dynamic labels based on org type
  const accountLabel = isAgency ? "Clientes" : "Minhas Lojas";
  const accountLabelSingular = isAgency ? "cliente" : "loja";
  const newAccountLabel = isAgency ? "Novo Cliente" : "Nova Loja";
  const emptyStateTitle = isAgency ? "Bem-vindo ao PULSE" : "Bem-vindo ao PULSE";
  const emptyStateDescription = isAgency 
    ? "Comece adicionando seu primeiro cliente" 
    : "Comece configurando sua primeira loja";

  return (
    <OrgLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">
              Visão geral {isAgency ? "da agência" : "da"} {currentOrg?.name}
            </p>
          </div>
          <Button asChild>
            <Link to="/org/accounts">
              <Plus className="mr-2 h-4 w-4" />
              {newAccountLabel}
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{accountLabel}</CardTitle>
              {isAgency ? <Building2 className="h-4 w-4 text-muted-foreground" /> : <Store className="h-4 w-4 text-muted-foreground" />}
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{formatNumber(stats?.totalAccounts || 0)}</div>
                  <p className="text-xs text-muted-foreground">
                    {isAgency ? "Clientes ativos" : "E-commerces ativos"}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{isAgency ? "Equipe" : "Usuários"}</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{formatNumber(stats?.totalMembers || 0)}</div>
                  <p className="text-xs text-muted-foreground">
                    {isAgency ? "Membros da equipe" : "Membros da organização"}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                {isAgency ? "Receita Total (Clientes)" : "Receita Total"}
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{formatCurrency(stats?.totalRevenue || 0)}</div>
                  <p className="text-xs text-muted-foreground">Últimos 30 dias</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">ROAS Médio</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{(stats?.avgRoas || 0).toFixed(1)}x</div>
                  <p className="text-xs text-muted-foreground">Média das contas</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Accounts list */}
        {accounts.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>{emptyStateTitle}</CardTitle>
              <CardDescription>
                {emptyStateDescription}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                {isAgency 
                  ? `Acesse o menu "${accountLabel}" para adicionar seus clientes e começar a acompanhar as métricas.`
                  : `Acesse o menu "${accountLabel}" para configurar suas lojas e começar a acompanhar suas métricas.`
                }
              </p>
              <Button asChild>
                <Link to="/org/accounts">
                  <Plus className="mr-2 h-4 w-4" />
                  {isAgency ? "Adicionar primeiro cliente" : "Criar primeira loja"}
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {isAgency ? "Seus Clientes" : "Suas Lojas"}
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/org/accounts">
                  Ver {isAgency ? "todos" : "todas"}
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {accounts.slice(0, 6).map((account) => (
                <Card 
                  key={account.id} 
                  className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => handleAccountClick(account.id)}
                >
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center justify-between">
                      <span className="truncate">{account.name}</span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {account.platform || "E-commerce"}
                    </CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </OrgLayout>
  );
}
