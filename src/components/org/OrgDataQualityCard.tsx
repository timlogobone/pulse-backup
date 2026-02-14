import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CheckCircle2, XCircle, Database, Info } from "lucide-react";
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
  explanation: string;
}

export function OrgDataQualityCard({ accounts, isAgency }: OrgDataQualityCardProps) {
  // "Sem pedidos" = contas que têm integração de e-commerce (wbuy, magazord) mas 0 pedidos pagos
  const noOrdersAccounts = accounts.filter((a) => {
    const hasEcomIntegration = a.integrations.some(
      (i) => i.provider === "wbuy" || i.provider === "magazord"
    );
    return hasEcomIntegration && a.orders === 0;
  });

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
      detail: noOrdersAccounts.length === 0
        ? "Todas as contas possuem pedidos"
        : `${noOrdersAccounts.length} ${isAgency ? "cliente(s)" : "conta(s)"} com integração mas sem pedidos pagos`,
      explanation: "Verifica se contas com integração de e-commerce (Wbuy/Magazord) estão recebendo pedidos pagos no período.",
    },
    {
      label: "Integração conectada",
      ok: noIntegrationAccounts.length === 0,
      detail: noIntegrationAccounts.length === 0
        ? "Todas as contas possuem integração"
        : `${noIntegrationAccounts.length} sem integração`,
      explanation: "Contas sem nenhuma integração configurada não receberão dados automaticamente.",
    },
    {
      label: "Ads conectados",
      ok: noAdsAccounts.length === 0,
      detail: noAdsAccounts.length === 0
        ? "Todas possuem Meta ou Google Ads"
        : `${noAdsAccounts.length} sem Ads`,
      explanation: "Contas sem Meta Ads ou Google Ads não terão dados de investimento, ROAS e CAC.",
    },
    {
      label: "Sem erros de sync",
      ok: withErrorAccounts.length === 0,
      detail: withErrorAccounts.length === 0
        ? "Nenhum erro recente"
        : `${withErrorAccounts.length} com erros`,
      explanation: "Verifica se alguma integração teve erro na última sincronização. Erros podem causar dados desatualizados.",
    },
  ];

  const score = checks.filter((c) => c.ok).length;
  const total = checks.length;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 pb-3">
        <Database className="h-5 w-5 text-primary" />
        <div className="flex-1">
          <CardTitle className="text-base flex items-center gap-1.5">
            Qualidade dos Dados
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">
                  Checklist automático que verifica a integridade dos dados. Itens vermelhos indicam problemas que podem afetar a precisão dos dashboards.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </CardTitle>
        </div>
        <span className="text-sm font-medium tabular-nums text-muted-foreground">
          {score}/{total}
        </span>
      </CardHeader>
      <CardContent className="space-y-2">
        <TooltipProvider>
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
              <Tooltip>
                <TooltipTrigger>
                  <Info className="h-3 w-3 text-muted-foreground" />
                </TooltipTrigger>
                <TooltipContent className="max-w-[250px] text-xs">
                  {check.explanation}
                </TooltipContent>
              </Tooltip>
              <span className="ml-auto text-xs text-muted-foreground truncate max-w-[180px]">
                {check.detail}
              </span>
            </div>
          ))}
        </TooltipProvider>
      </CardContent>
    </Card>
  );
}
