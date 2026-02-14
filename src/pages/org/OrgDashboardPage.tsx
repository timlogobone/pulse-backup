import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { OrgLayout } from "@/components/layouts/OrgLayout";
import { useOrg } from "@/contexts/OrgContext";
import { useAccount } from "@/contexts/AccountContext";
import { useOrgStats } from "@/hooks/useOrgStats";
import { useOrgAccountsRanking } from "@/hooks/useOrgAccountsRanking";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Store,
  Users,
  TrendingUp,
  BarChart3,
  Plus,
  ChevronRight,
  Building2,
  Wifi,
  WifiOff,
  Clock,
} from "lucide-react";
import { formatNumber, formatCurrency } from "@/lib/constants";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from "recharts";
import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function OrgDashboardPage() {
  const { currentOrg, isAgency } = useOrg();
  const { accounts } = useAccount();
  const { data: stats, isLoading } = useOrgStats();
  const { data: rankingData, isLoading: rankingLoading } = useOrgAccountsRanking();
  const navigate = useNavigate();

  const handleAccountClick = (accountId: string) => {
    navigate(`/account/${accountId}/overview`);
  };

  const accountLabel = isAgency ? "Clientes" : "Minhas Lojas";
  const newAccountLabel = isAgency ? "Novo Cliente" : "Nova Loja";

  return (
    <OrgLayout>
      <div className="space-y-6">
        {/* Header */}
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

        {/* KPI Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{accountLabel}</CardTitle>
              {isAgency ? (
                <Building2 className="h-4 w-4 text-muted-foreground" />
              ) : (
                <Store className="h-4 w-4 text-muted-foreground" />
              )}
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-2xl font-bold tabular-nums">
                    {formatNumber(stats?.totalAccounts || 0)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isAgency ? "Clientes ativos" : "E-commerces ativos"}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                {isAgency ? "Equipe" : "Usuários"}
              </CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-2xl font-bold tabular-nums">
                    {formatNumber(stats?.totalMembers || 0)}
                  </div>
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
                  <div className="text-2xl font-bold tabular-nums">
                    {formatCurrency(stats?.totalRevenue || 0)}
                  </div>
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
                  <div className="text-2xl font-bold tabular-nums">
                    {(stats?.avgRoas || 0).toFixed(1)}x
                  </div>
                  <p className="text-xs text-muted-foreground">Média das contas</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Trend Chart */}
        {(rankingData?.trend && rankingData.trend.length > 0) && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Receita Consolidada — Últimos 30 dias</CardTitle>
            </CardHeader>
            <CardContent>
              {rankingLoading ? (
                <Skeleton className="h-[220px] w-full" />
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={rankingData.trend}>
                    <defs>
                      <linearGradient id="orgRevGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      interval="preserveStartEnd"
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      tickFormatter={(v) =>
                        v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)
                      }
                      width={50}
                      tickLine={false}
                      axisLine={false}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "var(--radius)",
                        fontSize: 12,
                      }}
                      formatter={(value: number) => [formatCurrency(value), "Receita"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      fill="url(#orgRevGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        )}

        {/* Accounts Ranking Table */}
        {accounts.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Bem-vindo ao PULSE</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                {isAgency
                  ? `Acesse o menu "${accountLabel}" para adicionar seus clientes e começar a acompanhar as métricas.`
                  : `Acesse o menu "${accountLabel}" para configurar suas lojas e começar a acompanhar suas métricas.`}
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
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">
                Ranking — {isAgency ? "Clientes" : "Lojas"} (30 dias)
              </CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/org/accounts">
                  Ver {isAgency ? "todos" : "todas"}
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {rankingLoading ? (
                <div className="p-6 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="pl-6">{isAgency ? "Cliente" : "Loja"}</TableHead>
                        <TableHead className="text-right">Receita</TableHead>
                        <TableHead className="text-right">Investimento</TableHead>
                        <TableHead className="text-right">ROAS</TableHead>
                        <TableHead className="text-right">Pedidos</TableHead>
                        <TableHead className="text-right">Ticket</TableHead>
                        <TableHead className="text-center">Integração</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(rankingData?.accounts || []).map((acc) => (
                        <TableRow
                          key={acc.id}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => handleAccountClick(acc.id)}
                        >
                          <TableCell className="pl-6 font-medium">
                            <div className="flex flex-col">
                              <span className="truncate max-w-[200px]">{acc.name}</span>
                              {acc.platform && (
                                <span className="text-xs text-muted-foreground">
                                  {acc.platform}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatCurrency(acc.revenue)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatCurrency(acc.spend)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-medium">
                            {acc.roas.toFixed(1)}x
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatNumber(acc.orders)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatCurrency(acc.ticket)}
                          </TableCell>
                          <TableCell className="text-center">
                            {acc.hasIntegration ? (
                              <div className="flex items-center justify-center gap-1">
                                <Wifi className="h-3.5 w-3.5 text-success" />
                                {acc.lastSyncAt && (
                                  <span className="text-[10px] text-muted-foreground">
                                    {formatDistanceToNow(new Date(acc.lastSyncAt), {
                                      addSuffix: true,
                                      locale: ptBR,
                                    })}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <WifiOff className="h-3.5 w-3.5 text-muted-foreground mx-auto" />
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </OrgLayout>
  );
}
