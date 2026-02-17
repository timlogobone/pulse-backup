import React, { useState, useMemo } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { DailyTableGrouped } from "@/components/daily/DailyTableGrouped";
import { DailyScenarioDashboard, RevenueMode } from "@/components/daily/DailyScenarioDashboard";
import { DailyTrendChart } from "@/components/daily/DailyTrendChart";
import { DailySalesChannels } from "@/components/daily/DailySalesChannels";
import { PlanningSection } from "@/components/daily/PlanningSection";
import { BudgetEvolutionChart } from "@/components/daily/BudgetEvolutionChart";
import { MorningBriefing } from "@/components/daily/MorningBriefing";
import { AnomalyAlerts } from "@/components/daily/AnomalyAlerts";
import { DailyLeverCard } from "@/components/daily/DailyLeverCard";
import { useDailyData } from "@/hooks/useDailyData";
import { useMonthDrivers, calculateMetricsFromDrivers } from "@/hooks/useMonthDrivers";
import { useChannelAllocation } from "@/hooks/useChannelAllocation";
import { useCampaignBudgets } from "@/hooks/useCampaignBudgets";
import { useAccount } from "@/contexts/AccountContext";
import { calculateProjection } from "@/lib/projections";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MONTHS_PT } from "@/lib/constants";
import { getDaysInMonth } from "date-fns";

export default function DailyPage() {
  const { currentAccount } = useAccount();
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);
  const [revenueMode, setRevenueMode] = useState<RevenueMode>("captured");

  const { allDays, mtdTotals, stats, weeklyMetrics, saveDay, isSaving, isLoading } = useDailyData(selectedYear, selectedMonth);
  const { data: monthDrivers } = useMonthDrivers(selectedYear);
  const { data: channelAllocation } = useChannelAllocation(selectedYear, selectedMonth);
  const { budgets } = useCampaignBudgets(selectedYear, selectedMonth);

  // Get planned data for current month based on revenue mode
  const plannedData = useMemo(() => {
    if (!monthDrivers || monthDrivers.length === 0) return null;
    
    const monthDriver = monthDrivers.find((d) => d.month === selectedMonth);
    if (!monthDriver) return null;
    
    const metrics = calculateMetricsFromDrivers(monthDriver);
    const isBilled = revenueMode === "billed";
    
    return {
      revenue: isBilled ? metrics.revenue_billed : metrics.revenue_captured,
      spend: metrics.spend_total,
      orders: Math.round(isBilled ? metrics.orders_billed : metrics.orders_captured),
      sessions: Math.round(metrics.sessions_total),
      sessions_media: Math.round(metrics.sessions_media),
      ticket: monthDriver.ticket || 0,
      conv_rate: monthDriver.conv_rate || 0,
      cps: metrics.cps_total,
      cps_media: monthDriver.cps_media || 0,
      roas: isBilled ? metrics.roas_billed : metrics.roas_captured,
    };
  }, [monthDrivers, selectedMonth, revenueMode]);

  // Calculate daily budgets for chart
  const daysRemaining = useMemo(() => {
    const day = today.getFullYear() === selectedYear && today.getMonth() + 1 === selectedMonth
      ? today.getDate()
      : getDaysInMonth(new Date(selectedYear, selectedMonth - 1));
    return Math.max(getDaysInMonth(new Date(selectedYear, selectedMonth - 1)) - day + 1, 1);
  }, [selectedYear, selectedMonth, today]);

  const dailyBudgets = useMemo(() => {
    const plannedSpend = plannedData?.spend ?? 0;
    const calculateDailyBudget = (platform: "meta" | "google" | "tiktok") => {
      const pctKey = `${platform}_pct` as "meta_pct" | "google_pct" | "tiktok_pct";
      const pct = channelAllocation[pctKey] ?? 0;
      const planned = (plannedSpend * Number(pct)) / 100;
      const mtdSpend = {
        meta: mtdTotals.spend_facebook ?? 0,
        google: mtdTotals.spend_google ?? 0,
        tiktok: 0,
      }[platform];
      const remaining = planned - mtdSpend;
      return remaining / daysRemaining;
    };
    return {
      meta: calculateDailyBudget("meta"),
      google: calculateDailyBudget("google"),
      tiktok: calculateDailyBudget("tiktok"),
    };
  }, [channelAllocation, plannedData?.spend, mtdTotals, daysRemaining]);

  // Calculate current day of month
  const currentDay = today.getFullYear() === selectedYear && today.getMonth() + 1 === selectedMonth
    ? today.getDate()
    : getDaysInMonth(new Date(selectedYear, selectedMonth - 1));

  const daysInMonth = getDaysInMonth(new Date(selectedYear, selectedMonth - 1));

  // Calculate projection for AI insights
  const aiProjection = useMemo(() => {
    const projDays = allDays.map(d => ({ date: d.date, revenue: d.revenue }));
    const p = calculateProjection(projDays, currentDay, daysInMonth);
    return p.daysWithData >= 3 ? { base: p.base, pessimistic: p.pessimistic, optimistic: p.optimistic, daysWithData: p.daysWithData } : null;
  }, [allDays, currentDay, daysInMonth]);
  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear(selectedYear - 1);
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear(selectedYear + 1);
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
  };

  // Select revenue field based on mode: "billed" = revenue (paid), "captured" = revenue_captured
  const isBilled = revenueMode === "billed";
  const modeRevenue = isBilled ? mtdTotals.revenue : (mtdTotals.revenue_captured ?? mtdTotals.revenue);

  // Prepare scenario dashboard data
  const scenarioData = {
    mtd: {
      revenue: modeRevenue,
      spend: mtdTotals.spend,
      orders_approved: mtdTotals.orders_approved,
      sessions: mtdTotals.sessions,
      sessions_media: mtdTotals.sessions_media ?? 0,
      roas: mtdTotals.spend > 0 ? modeRevenue / mtdTotals.spend : null,
      cps: mtdTotals.cps ?? null,
      cps_media: mtdTotals.cps_media ?? null,
      conv_rate: mtdTotals.conv_rate ?? null,
      ticket: mtdTotals.orders_approved > 0 ? modeRevenue / mtdTotals.orders_approved : null,
    },
    planned: plannedData,
    daysInMonth,
    currentDay,
    weeklyMetrics,
    allDays: allDays.map(d => ({
      date: d.date,
      revenue: isBilled ? d.revenue : (d.revenue_captured ?? d.revenue),
    })),
  };

  // Prepare channel breakdown data
  const channelData = {
    revenue: mtdTotals.revenue,
    spend: mtdTotals.spend,
    orders_approved: mtdTotals.orders_approved,
    spend_facebook: mtdTotals.spend_facebook,
    spend_google: mtdTotals.spend_google,
    sessions_facebook: mtdTotals.sessions_facebook,
    sessions_google: mtdTotals.sessions_google,
  };

  return (
    <AppLayout>
      <PageHeader title="Controle Diário" description="Registre os dados de performance diária">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={handlePrevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Select value={selectedMonth.toString()} onValueChange={(v) => setSelectedMonth(parseInt(v))}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS_PT.map((month, index) => (
                <SelectItem key={index} value={(index + 1).toString()}>{month}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[selectedYear - 1, selectedYear, selectedYear + 1].map((year) => (
                <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={handleNextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </PageHeader>

      <div className="space-y-6">
        {/* Scenario Dashboard */}
        <DailyScenarioDashboard data={scenarioData} revenueMode={revenueMode} onRevenueModeChange={setRevenueMode} />

        {/* Morning Briefing - Auto AI */}
        <MorningBriefing
          year={selectedYear}
          month={selectedMonth}
          currentDay={currentDay}
          daysInMonth={daysInMonth}
          accountName={currentAccount?.name}
          mtdTotals={{
            revenue: mtdTotals.revenue,
            spend: mtdTotals.spend,
            sessions: mtdTotals.sessions,
            orders_approved: mtdTotals.orders_approved,
            roas: mtdTotals.roas ?? null,
            cps: mtdTotals.cps ?? null,
            cps_media: mtdTotals.cps_media ?? null,
            conv_rate: mtdTotals.conv_rate ?? null,
            ticket: mtdTotals.ticket ?? null,
            sessions_media: mtdTotals.sessions_media ?? 0,
            spend_facebook: mtdTotals.spend_facebook,
            spend_google: mtdTotals.spend_google,
            sessions_facebook: mtdTotals.sessions_facebook,
            sessions_google: mtdTotals.sessions_google,
            sessions_organic: mtdTotals.sessions_organic,
          }}
          plannedData={plannedData}
          weeklyMetrics={weeklyMetrics.map(w => ({
            week: w.week,
            revenue: w.revenue,
            spend: w.spend,
            orders: w.orders,
            roas: w.roas ?? null,
          }))}
          projection={aiProjection}
          allDays={allDays}
          channelAllocation={{
            meta_pct: channelAllocation.meta_pct,
            google_pct: channelAllocation.google_pct,
            tiktok_pct: channelAllocation.tiktok_pct,
          }}
        />

        {/* Anomaly Alerts + Lever of the Day */}
        <div className="space-y-3">
          <AnomalyAlerts
            allDays={allDays}
            currentDay={currentDay}
            daysInMonth={daysInMonth}
            plannedSpend={plannedData?.spend}
            mtdSpend={mtdTotals.spend}
          />
          <DailyLeverCard
            mtd={{
              revenue: mtdTotals.revenue,
              spend: mtdTotals.spend,
              orders_approved: mtdTotals.orders_approved,
              sessions: mtdTotals.sessions,
              conv_rate: mtdTotals.conv_rate ?? null,
              ticket: mtdTotals.ticket ?? null,
              roas: mtdTotals.roas ?? null,
              cps: mtdTotals.cps ?? null,
            }}
            planned={plannedData ? {
              revenue: plannedData.revenue,
              spend: plannedData.spend,
              orders: plannedData.orders,
              sessions: plannedData.sessions,
              conv_rate: plannedData.conv_rate,
              ticket: plannedData.ticket,
              roas: plannedData.roas,
              cps: plannedData.cps,
            } : null}
            currentDay={currentDay}
            daysInMonth={daysInMonth}
          />
        </div>

        {/* Grouped Daily Table */}
        <DailyTableGrouped 
          days={allDays} 
          stats={stats}
          onSave={saveDay} 
          isSaving={isSaving} 
          isLoading={isLoading} 
        />

        {/* Collapsible Planning Section */}
        <PlanningSection
          plannedSpend={plannedData?.spend ?? 0}
          mtdSpendMeta={mtdTotals.spend_facebook ?? 0}
          mtdSpendGoogle={mtdTotals.spend_google ?? 0}
          mtdSpendTiktok={0}
          currentDay={currentDay}
          daysInMonth={daysInMonth}
          year={selectedYear}
          month={selectedMonth}
          channelAllocations={{
            meta_pct: channelAllocation.meta_pct,
            google_pct: channelAllocation.google_pct,
            tiktok_pct: channelAllocation.tiktok_pct,
          }}
        />

        {/* Budget Evolution Chart */}
        <BudgetEvolutionChart budgets={budgets} dailyBudgets={dailyBudgets} />

        {/* Charts Row - Moved to bottom */}
        <div className="grid gap-6 lg:grid-cols-2">
          <DailyTrendChart 
            days={allDays} 
            plannedRevenue={plannedData?.revenue} 
            daysInMonth={daysInMonth} 
          />
          <DailySalesChannels mtdTotals={channelData} />
        </div>
      </div>
    </AppLayout>
  );
}