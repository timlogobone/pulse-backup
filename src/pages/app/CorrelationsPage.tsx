import React, { useState } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { CorrelationChart } from "@/components/correlations/CorrelationChart";
import { useCorrelationAnalysis, CORRELATION_PAIRS } from "@/hooks/useCorrelationAnalysis";
import { useAccount } from "@/contexts/AccountContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { GitCompare, TrendingUp, TrendingDown, Minus, Info, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

type CategoryFilter = "all" | "investimento" | "conversao" | "operacional";

export default function CorrelationsPage() {
  const { currentAccount } = useAccount();
  const [days, setDays] = useState(90);
  const [category, setCategory] = useState<CategoryFilter>("all");
  
  const { results, isLoading, hasData, dataPoints } = useCorrelationAnalysis(days);

  const filteredResults = category === "all" 
    ? results 
    : results.filter(r => r.pair.category === category);

  // Summary stats
  const strongCorrelations = results.filter(r => r.strength === "strong");
  const moderateCorrelations = results.filter(r => r.strength === "moderate");
  const topPositive = results.find(r => r.direction === "positive" && r.strength !== "weak");
  const topNegative = results.find(r => r.direction === "negative" && r.strength !== "weak");

  const breadcrumbs = [
    { label: "Visão Geral", href: `/account/${currentAccount?.id}/overview` },
    { label: "Correlações" },
  ];

  if (isLoading) {
    return (
      <AppLayout>
        <PageHeader 
          title="Correlações" 
          description="Relacione variáveis e descubra causas de performance"
          breadcrumbs={breadcrumbs}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="glass-card">
              <CardHeader>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-60" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-64 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </AppLayout>
    );
  }

  if (!hasData) {
    return (
      <AppLayout>
        <PageHeader 
          title="Correlações" 
          description="Relacione variáveis e descubra causas de performance"
          breadcrumbs={breadcrumbs}
        />
        <Card className="glass-card p-12 text-center">
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-muted">
              <AlertTriangle className="h-12 w-12 text-muted-foreground" />
            </div>
          </div>
          <h2 className="text-xl font-semibold text-foreground mb-2">Dados Insuficientes</h2>
          <p className="text-foreground/70 max-w-md mx-auto">
            São necessários pelo menos 7 dias de dados para calcular correlações. 
            Continue importando dados diários para visualizar as análises.
          </p>
        </Card>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <PageHeader 
        title="Correlações" 
        description="Relacione variáveis e descubra causas de performance"
        breadcrumbs={breadcrumbs}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Pontos de Dados</p>
                <p className="text-2xl font-bold tabular-nums">{dataPoints}</p>
              </div>
              <div className="p-2 rounded-lg bg-primary/10">
                <GitCompare className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Correlações Fortes</p>
                <p className="text-2xl font-bold tabular-nums">{strongCorrelations.length}</p>
              </div>
              <div className="p-2 rounded-lg bg-green-500/10">
                <TrendingUp className="h-5 w-5 text-green-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Moderadas</p>
                <p className="text-2xl font-bold tabular-nums">{moderateCorrelations.length}</p>
              </div>
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Minus className="h-5 w-5 text-amber-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Período</p>
                <p className="text-2xl font-bold tabular-nums">{days}d</p>
              </div>
              <div className="p-2 rounded-lg bg-muted">
                <Info className="h-5 w-5 text-muted-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Key Insights */}
      {(topPositive || topNegative) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {topPositive && (
            <Card className="glass-card border-green-500/30">
              <CardContent className="pt-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-green-500/10">
                    <TrendingUp className="h-5 w-5 text-green-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-green-500">Maior Correlação Positiva</p>
                    <p className="text-foreground font-semibold">{topPositive.pair.label}</p>
                    <p className="text-sm text-muted-foreground mt-1">{topPositive.interpretation}</p>
                    <Badge variant="outline" className="mt-2 bg-green-500/10 text-green-500 border-green-500/30">
                      r = {topPositive.correlation.toFixed(2)}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {topNegative && (
            <Card className="glass-card border-red-500/30">
              <CardContent className="pt-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-red-500/10">
                    <TrendingDown className="h-5 w-5 text-red-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-red-500">Maior Correlação Negativa</p>
                    <p className="text-foreground font-semibold">{topNegative.pair.label}</p>
                    <p className="text-sm text-muted-foreground mt-1">{topNegative.interpretation}</p>
                    <Badge variant="outline" className="mt-2 bg-red-500/10 text-red-500 border-red-500/30">
                      r = {topNegative.correlation.toFixed(2)}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <Select value={days.toString()} onValueChange={(v) => setDays(Number(v))}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="30">Últimos 30 dias</SelectItem>
            <SelectItem value="60">Últimos 60 dias</SelectItem>
            <SelectItem value="90">Últimos 90 dias</SelectItem>
            <SelectItem value="180">Últimos 180 dias</SelectItem>
            <SelectItem value="365">Último ano</SelectItem>
          </SelectContent>
        </Select>

        <Tabs value={category} onValueChange={(v) => setCategory(v as CategoryFilter)} className="w-full sm:w-auto">
          <TabsList>
            <TabsTrigger value="all">Todas</TabsTrigger>
            <TabsTrigger value="investimento">Investimento</TabsTrigger>
            <TabsTrigger value="conversao">Conversão</TabsTrigger>
            <TabsTrigger value="operacional">Operacional</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Correlation Charts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredResults.map((result) => (
          <CorrelationChart key={result.pair.id} result={result} />
        ))}
      </div>

      {filteredResults.length === 0 && (
        <Card className="glass-card p-8 text-center">
          <p className="text-muted-foreground">Nenhuma correlação encontrada para esta categoria.</p>
        </Card>
      )}

      {/* Educational Section */}
      <Card className="glass-card mt-8">
        <CardHeader>
          <CardTitle className="text-base">Como interpretar correlações?</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="font-medium text-foreground mb-1">Coeficiente (r)</p>
              <p className="text-muted-foreground">
                Varia de -1 a +1. Valores próximos de +1 indicam correlação positiva forte; 
                próximos de -1 indicam correlação negativa forte; próximos de 0 indicam ausência de correlação.
              </p>
            </div>
            <div>
              <p className="font-medium text-foreground mb-1">Correlação ≠ Causalidade</p>
              <p className="text-muted-foreground">
                Uma correlação indica que duas variáveis se movem juntas, mas não prova que uma causa a outra. 
                Use como indicador para investigação mais profunda.
              </p>
            </div>
            <div>
              <p className="font-medium text-foreground mb-1">Força da Correlação</p>
              <p className="text-muted-foreground">
                <span className="text-green-500">Forte:</span> |r| ≥ 0.7 | 
                <span className="text-amber-500"> Moderada:</span> 0.4 ≤ |r| &lt; 0.7 | 
                <span className="text-muted-foreground"> Fraca:</span> |r| &lt; 0.4
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </AppLayout>
  );
}
