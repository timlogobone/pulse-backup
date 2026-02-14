import React, { useState, useCallback, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, Sparkles, RefreshCw, ChevronDown, ChevronRight, Zap, Shield, TrendingUp, BarChart3, Target, CalendarClock, AlertTriangle, Database } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import type { AccountRanking, OrgConsolidated } from "@/hooks/useOrgAccountsRanking";

interface OrgInsightsData {
  markdown: string;
  summary?: string;
  opportunities?: any[];
  risks?: any[];
}

interface OrgCognitiveCardProps {
  accounts: AccountRanking[];
  consolidated: OrgConsolidated;
  orgName: string;
  isAgency: boolean;
}

const CACHE_KEY = "org-cognitive-insights";
const CACHE_TTL = 30 * 60 * 1000;

const SECTION_META: Record<string, { icon: React.ElementType; color: string; label: string }> = {
  "1": { icon: Zap, color: "text-primary", label: "Leitura Executiva" },
  "2": { icon: Shield, color: "text-blue-500", label: "Saúde do Portfólio" },
  "3": { icon: TrendingUp, color: "text-emerald-500", label: "Top Movers" },
  "4": { icon: BarChart3, color: "text-amber-500", label: "Diagnóstico por Loja" },
  "5": { icon: Target, color: "text-violet-500", label: "Oportunidades e Riscos" },
  "6": { icon: CalendarClock, color: "text-rose-500", label: "Plano de Ação (72h)" },
  "7": { icon: CalendarClock, color: "text-cyan-500", label: "Próxima Semana" },
  "8": { icon: Database, color: "text-muted-foreground", label: "Dados e Confiança" },
};

function parseSections(markdown: string) {
  // Split by [N] headers
  const sectionRegex = /\[(\d+)\]\s*([^\n]*)/g;
  const sections: { id: string; title: string; content: string }[] = [];
  const matches = [...markdown.matchAll(sectionRegex)];

  if (matches.length === 0) {
    return [{ id: "0", title: "Análise", content: markdown }];
  }

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const nextMatch = matches[i + 1];
    const start = (match.index ?? 0) + match[0].length;
    const end = nextMatch?.index ?? markdown.length;
    const content = markdown.slice(start, end).trim();
    sections.push({
      id: match[1],
      title: match[2].trim() || SECTION_META[match[1]]?.label || `Seção ${match[1]}`,
      content,
    });
  }

  return sections;
}

/** Highlight status keywords inline */
function highlightStatuses(text: string): string {
  return text
    .replace(/\b(critical|crítico|crítica)\b/gi, '<span class="inline-flex items-center rounded-md bg-destructive/15 px-1.5 py-0.5 text-[11px] font-semibold text-destructive uppercase tracking-wide">$1</span>')
    .replace(/\b(risk|risco)\b/gi, '<span class="inline-flex items-center rounded-md bg-orange-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-orange-600 dark:text-orange-400 uppercase tracking-wide">$1</span>')
    .replace(/\b(watch|atenção)\b/gi, '<span class="inline-flex items-center rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wide">$1</span>')
    .replace(/\b(healthy|saudável)\b/gi, '<span class="inline-flex items-center rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">$1</span>');
}

function InsightSection({ id, title, content, defaultOpen }: { id: string; title: string; content: string; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const meta = SECTION_META[id] || { icon: AlertTriangle, color: "text-muted-foreground", label: title };
  const Icon = meta.icon;

  return (
    <div className={cn(
      "border rounded-lg overflow-hidden transition-shadow",
      open && "shadow-sm"
    )}>
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "w-full flex items-center gap-2.5 px-4 py-3 text-left transition-colors",
          open ? "bg-muted/40" : "hover:bg-muted/30"
        )}
      >
        <div className={cn("flex items-center justify-center h-6 w-6 rounded-md shrink-0", `${meta.color} bg-current/10`)}>
          <Icon className={cn("h-3.5 w-3.5", meta.color)} />
        </div>
        <span className="flex-1 text-sm font-semibold truncate">{title}</span>
        {open ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 transition-transform" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 transition-transform" />
        )}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-2 border-t bg-card">
          <div className="prose prose-sm dark:prose-invert max-w-none
            [&_h1]:text-sm [&_h1]:font-bold [&_h1]:mb-2 [&_h1]:mt-4 [&_h1]:text-foreground
            [&_h2]:text-sm [&_h2]:font-bold [&_h2]:mb-2 [&_h2]:mt-3 [&_h2]:text-foreground
            [&_h3]:text-xs [&_h3]:font-semibold [&_h3]:mb-1.5 [&_h3]:mt-3 [&_h3]:uppercase [&_h3]:tracking-wide [&_h3]:text-muted-foreground
            [&_p]:text-[13px] [&_p]:leading-relaxed [&_p]:text-foreground/80 [&_p]:mb-2
            [&_ul]:my-1.5 [&_ul]:space-y-1
            [&_ol]:my-1.5 [&_ol]:space-y-1
            [&_li]:text-[13px] [&_li]:leading-relaxed [&_li]:text-foreground/80
            [&_li_strong]:text-foreground [&_li_strong]:font-semibold
            [&_strong]:text-foreground [&_strong]:font-semibold
            [&_em]:text-primary/80 [&_em]:not-italic [&_em]:font-medium
            [&_hr]:my-3 [&_hr]:border-border
            [&_table]:text-xs [&_table]:w-full
            [&_th]:text-left [&_th]:font-semibold [&_th]:text-muted-foreground [&_th]:pb-1.5 [&_th]:border-b
            [&_td]:py-1.5 [&_td]:text-foreground/80 [&_td]:border-b [&_td]:border-border/50
          ">
            <ReactMarkdown
              components={{
                li: ({ children, ...props }) => (
                  <li {...props}>
                    <span dangerouslySetInnerHTML={{ __html: highlightStatuses(String(children)) }} />
                  </li>
                ),
                p: ({ children, ...props }) => (
                  <p {...props}>
                    <span dangerouslySetInnerHTML={{ __html: highlightStatuses(String(children)) }} />
                  </p>
                ),
              }}
            >{content}</ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}

export function OrgCognitiveCard({
  accounts,
  consolidated,
  orgName,
  isAgency,
}: OrgCognitiveCardProps) {
  const [insights, setInsights] = useState<OrgInsightsData | null>(() => {
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const { data, ts } = JSON.parse(cached);
        if (Date.now() - ts < CACHE_TTL) return data;
      }
    } catch {}
    return null;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sections = useMemo(() => {
    if (!insights?.markdown) return [];
    return parseSections(insights.markdown);
  }, [insights?.markdown]);

  const generate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke(
        "generate-org-insights",
        {
          body: {
            accounts: accounts.slice(0, 15).map((a) => ({
              name: a.name,
              revenue: a.revenue,
              spend: a.spend,
              roas: a.roas,
              orders: a.orders,
              ticket: a.ticket,
              revenueChange: a.revenueChange,
              riskStatus: a.riskStatus,
            })),
            consolidated,
            orgName,
            isAgency,
          },
        }
      );

      if (fnError) throw fnError;

      setInsights(data as OrgInsightsData);
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ data, ts: Date.now() })
      );
    } catch (err: any) {
      setError(err?.message || "Erro ao gerar análise");
    } finally {
      setLoading(false);
    }
  }, [accounts, consolidated, orgName, isAgency]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2 pb-3">
        <Brain className="h-5 w-5 text-primary" />
        <div className="flex-1">
          <CardTitle className="text-base">🧠 IA Cognitiva — Organização</CardTitle>
        </div>
        {insights && (
          <Button
            variant="ghost"
            size="sm"
            onClick={generate}
            disabled={loading}
            className="h-7 px-2"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {!insights && !loading && (
          <div className="text-center py-4">
            <p className="text-sm text-muted-foreground mb-3">
              Gere uma análise inteligente cross-account com recomendações estratégicas.
            </p>
            <Button onClick={generate} disabled={loading} className="gap-2">
              <Sparkles className="h-4 w-4" />
              Gerar Análise
            </Button>
          </div>
        )}

        {loading && (
          <div className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        )}

        {error && (
          <p className="text-sm text-destructive text-center py-2">{error}</p>
        )}

        {insights && !loading && sections.length > 0 && (
          <div className="space-y-2">
            {sections.map((section, i) => (
              <InsightSection
                key={section.id}
                id={section.id}
                title={section.title}
                content={section.content}
                defaultOpen={i === 0}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
