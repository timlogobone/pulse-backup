import React from "react";
import { Link } from "react-router-dom";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Store, Users, CreditCard, AlertCircle, ChevronRight } from "lucide-react";
import { useSuperAdminStats } from "@/hooks/useSuperAdminStats";
import { formatNumber, formatCurrency } from "@/lib/constants";

export default function SuperAdminDashboardPage() {
  const { data: stats, isLoading } = useSuperAdminStats();

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Visão geral do sistema</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Organizações</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{formatNumber(stats?.totalOrgs || 0)}</div>
                  <p className="text-xs text-muted-foreground">
                    {stats?.activeOrgs || 0} ativas • {stats?.pendingOrgs || 0} pendentes
                  </p>
                </>
              )}
            </CardContent>
          </Card>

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
                  <div className="text-2xl font-bold">{formatNumber(stats?.totalUsers || 0)}</div>
                  <p className="text-xs text-muted-foreground">Usuários registrados</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Assinaturas</CardTitle>
              <CreditCard className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{formatNumber(stats?.activeSubscriptions || 0)}</div>
                  <p className="text-xs text-muted-foreground">Assinaturas ativas</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Pending approvals alert */}
        {!isLoading && stats && stats.pendingOrgs > 0 && (
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-4">
                <AlertCircle className="h-6 w-6 text-amber-500" />
                <div>
                  <CardTitle className="text-lg">Organizações Pendentes</CardTitle>
                  <CardDescription>
                    {stats.pendingOrgs} {stats.pendingOrgs === 1 ? "organização aguardando" : "organizações aguardando"} aprovação
                  </CardDescription>
                </div>
              </div>
              <Button asChild variant="outline">
                <Link to="/superadmin/orgs">
                  Ver pendentes
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
          </Card>
        )}

        {/* Status breakdown */}
        {!isLoading && stats && (
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-green-500">Organizações Ativas</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.activeOrgs}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-amber-500">Aguardando Aprovação</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.pendingOrgs}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-red-500">Suspensas</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.suspendedOrgs}</div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}
