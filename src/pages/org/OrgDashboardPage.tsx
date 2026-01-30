import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { OrgLayout } from "@/components/layouts/OrgLayout";
import { useOrg } from "@/contexts/OrgContext";
import { useAccount } from "@/contexts/AccountContext";
import { useOrgStats } from "@/hooks/useOrgStats";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Store, Users, TrendingUp, BarChart3, Plus, ChevronRight } from "lucide-react";
import { formatNumber, formatCurrency } from "@/lib/constants";

export default function OrgDashboardPage() {
  const { currentOrg } = useOrg();
  const { accounts } = useAccount();
  const { data: stats, isLoading } = useOrgStats();
  const navigate = useNavigate();

  const handleAccountClick = (accountId: string) => {
    navigate(`/account/${accountId}/overview`);
  };

  return (
    <OrgLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">
              Visão geral da organização {currentOrg?.name}
            </p>
          </div>
          <Button asChild>
            <Link to="/org/accounts">
              <Plus className="mr-2 h-4 w-4" />
              Nova Conta
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Contas</CardTitle>
              <Store className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{formatNumber(stats?.totalAccounts || 0)}</div>
                  <p className="text-xs text-muted-foreground">E-commerces ativos</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Usuários</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{formatNumber(stats?.totalMembers || 0)}</div>
                  <p className="text-xs text-muted-foreground">Membros da organização</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Receita Total</CardTitle>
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
              <CardTitle>Bem-vindo ao PULSE</CardTitle>
              <CardDescription>
                Comece criando sua primeira conta de e-commerce
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                Acesse o menu "Contas" para adicionar seus e-commerces e começar a acompanhar suas métricas.
              </p>
              <Button asChild>
                <Link to="/org/accounts">
                  <Plus className="mr-2 h-4 w-4" />
                  Criar primeira conta
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Suas Contas</h2>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/org/accounts">
                  Ver todas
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
