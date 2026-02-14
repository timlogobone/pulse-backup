import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, XCircle, Database } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AccountRanking } from "@/hooks/useOrgAccountsRanking";

interface OrgDataQualityCardProps {
  accounts: AccountRanking[];
  isAgency: boolean;
}

interface QualityCheck {
  label: string;
  ok: boolean;
  detail: string;
}

export function OrgDataQualityCard({ accounts, isAgency }: OrgDataQualityCardProps) {
  const noOrdersAccounts = accounts.filter((a) => a.orders === 0);
  const noIntegrationAccounts = accounts.filter((a) => !a.hasIntegration);
  const noAdsAccounts = accounts.filter(
    (a) =>
      !a.integrations.some(
        (i) => i.provider === "meta_ads" || i.provider === "google_ads"
      )
  );
  const withErrorAccounts = accounts.filter((a) => a.lastError !== null);

  const checks: QualityCheck[] = [
    {
      label: "Pedidos sincronizados",
      ok: noOrdersAccounts.length === 0,
      detail:
        noOrdersAccounts.length === 0
          ? "Todas as contas possuem pedidos"
          : `${noOrdersAccounts.length} ${isAgency ? "cliente(s)" : "conta(s)"} sem pedidos`,
    },
    {
      label: "Integração conectada",
      ok: noIntegrationAccounts.length === 0,
      detail:
        noIntegrationAccounts.length === 0
          ? "Todas as contas possuem integração"
          : `${noIntegrationAccounts.length} sem integração`,
    },
    {
      label: "Ads conectados",
      ok: noAdsAccounts.length === 0,
      detail:
        noAdsAccounts.length === 0
          ? "Todas possuem Meta ou Google Ads"
          : `${noAdsAccounts.length} sem Ads`,
    },
    {
      label: "Sem erros de sync",
      ok: withErrorAccounts.length === 0,
      detail:
        withErrorAccounts.length === 0
          ? "Nenhum erro recente"
          : `${withErrorAccounts.length} com erros`,
    },
  ];

  const score = checks.filter((c) => c.ok).length;
  const total = checks.length;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 pb-3">
        <Database className="h-5 w-5 text-primary" />
        <div className="flex-1">
          <CardTitle className="text-base">Qualidade dos Dados</CardTitle>
        </div>
        <span className="text-sm font-medium tabular-nums text-muted-foreground">
          {score}/{total}
        </span>
      </CardHeader>
      <CardContent className="space-y-2">
        {checks.map((check) => (
          <div key={check.label} className="flex items-center gap-2 text-sm">
            {check.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 text-destructive shrink-0" />
            )}
            <span className={cn(!check.ok && "text-foreground font-medium")}>
              {check.label}
            </span>
            <span className="ml-auto text-xs text-muted-foreground truncate max-w-[180px]">
              {check.detail}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
