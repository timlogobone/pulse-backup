import React, { useState, useEffect, useMemo } from "react";
import { AppLayout } from "@/components/layouts/AppLayout";
import { useApp } from "@/contexts/AppContext";
import { 
  useSocialInstagram, 
  calculateFunnelRates, 
  findBottleneck,
  SocialInstagramData 
} from "@/hooks/useSocialInstagram";
import { useSocialInstagramDaily } from "@/hooks/useSocialInstagramDaily";
import { useSocialInsights } from "@/hooks/useSocialInsights";
import {
  SocialConsultingHeader,
  SocialAnnualOverview,
  SocialAIInsightCard,
  SocialFunnelAnalysis,
  SocialMonthlyEvolutionChart,
  SocialProfileAnalyzer,
  SocialQuickStats,
  SocialFollowersEvolutionChart,
  SocialInsightsCards,
  SocialConnectionCard,
} from "@/components/social";
import { Skeleton } from "@/components/ui/skeleton";

export default function SocialConsultingPage() {
  const { currentAccount } = useApp();
  const currentDate = new Date();
  
  const [month, setMonth] = useState(currentDate.getMonth() + 1);
  const [year, setYear] = useState(currentDate.getFullYear());
  
  // Form state for current month
  const [formData, setFormData] = useState<Partial<SocialInstagramData>>({
    reach: 0,
    profile_visits: 0,
    link_clicks: 0,
    new_followers: 0,
    lost_followers: 0,
    boost_spend: 0,
  });

  const { 
    yearData,
    rolling12Data,
    isLoading, 
    getMonthData, 
    annualTotals, 
    avgChurnRate,
    saveData,
    isSaving,
  } = useSocialInstagram(year);

  const {
    insights,
    isLoading: isGeneratingInsights,
    error: insightsError,
    generateInsights,
    clearInsights,
  } = useSocialInsights();

  // Fetch daily data for sparklines
  const { dailyData, isLoading: isDailyLoading } = useSocialInstagramDaily(year, month);

  // Load month data when month/year changes
  useEffect(() => {
    const monthData = getMonthData(month);
    if (monthData) {
      setFormData({
        reach: monthData.reach || 0,
        profile_visits: monthData.profile_visits || 0,
        link_clicks: monthData.link_clicks || 0,
        new_followers: monthData.new_followers || 0,
        lost_followers: monthData.lost_followers || 0,
        boost_spend: monthData.boost_spend || 0,
        ...monthData, // Include all fields like total_followers
      });
    } else {
      setFormData({
        reach: 0,
        profile_visits: 0,
        link_clicks: 0,
        new_followers: 0,
        lost_followers: 0,
        boost_spend: 0,
      });
    }
    clearInsights();
  }, [month, year, yearData]);

  const handleFieldChange = (field: keyof SocialInstagramData, value: number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleBoostSpendChange = (value: number) => {
    setFormData(prev => ({ ...prev, boost_spend: value }));
  };

  const handleSave = () => {
    if (!currentAccount?.id) return;
    
    saveData({
      account_id: currentAccount.id,
      year,
      month,
      reach: formData.reach || 0,
      profile_visits: formData.profile_visits || 0,
      link_clicks: formData.link_clicks || 0,
      new_followers: formData.new_followers || 0,
      lost_followers: formData.lost_followers || 0,
      boost_spend: formData.boost_spend || 0,
    });
  };

  // Check if we have meaningful data
  const hasData = (formData.reach || 0) > 0 || (formData.new_followers || 0) > 0;

  // Calculate funnel rates
  const funnelRates = useMemo(() => {
    return calculateFunnelRates({
      ...formData,
      account_id: currentAccount?.id || "",
      year,
      month,
    } as SocialInstagramData);
  }, [formData, currentAccount?.id, year, month]);

  // Find bottleneck
  const bottleneck = useMemo(() => findBottleneck(funnelRates), [funnelRates]);

  // Get previous month data for comparison
  const previousMonthData = useMemo(() => {
    const prevMonth = month === 1 ? 12 : month - 1;
    return yearData.find(d => d.month === prevMonth);
  }, [yearData, month]);

  const handleGenerateInsights = () => {
    generateInsights({
      year,
      month,
      data: formData as SocialInstagramData,
      funnelRates,
      bottleneck: bottleneck.step,
      previousMonth: previousMonthData,
    });
  };

  if (!currentAccount) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-foreground/60">Selecione uma conta para continuar</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-4">
        {/* Header */}
        <SocialConsultingHeader
          accountName={currentAccount.name}
          month={month}
          year={year}
          onMonthChange={setMonth}
          onYearChange={setYear}
          onSave={handleSave}
          isSaving={isSaving}
        />

        {/* Main 2-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Left column - Metrics */}
          <div className="lg:col-span-3 space-y-4">
            {/* Connection + Investment */}
            <SocialConnectionCard
              month={month}
              year={year}
              boostSpend={formData.boost_spend}
              onBoostSpendChange={handleBoostSpendChange}
            />

            {/* Instagram Insights Cards - 2x2 grid */}
            {isLoading || isDailyLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-36 rounded-xl" />
                ))}
              </div>
            ) : (
              <SocialInsightsCards
                currentData={formData}
                previousData={previousMonthData}
                dailyData={dailyData}
              />
            )}

            {/* Quick Stats */}
            {isLoading ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : (
              <SocialQuickStats
                data={formData}
                previousMonthData={previousMonthData}
              />
            )}
          </div>

          {/* Right column - Funnel (sticky) */}
          <div className="lg:col-span-2">
            <div className="lg:sticky lg:top-20">
              <SocialFunnelAnalysis
                hasData={hasData}
                funnelRates={funnelRates}
                bottleneck={bottleneck}
                boostSpend={formData.boost_spend}
                newFollowers={formData.new_followers}
                reach={formData.reach}
                profileVisits={formData.profile_visits}
                linkClicks={formData.link_clicks}
                lostFollowers={formData.lost_followers}
              />
            </div>
          </div>
        </div>

        {/* Followers Evolution Chart */}
        {isLoading ? (
          <Skeleton className="h-[300px] w-full rounded-lg" />
        ) : (
          <SocialFollowersEvolutionChart
            yearData={yearData}
            rolling12Data={rolling12Data}
            year={year}
            month={month}
          />
        )}

        {/* Annual Overview */}
        {isLoading ? (
          <Skeleton className="h-[350px] w-full rounded-lg" />
        ) : (
          <SocialAnnualOverview
            year={year}
            yearData={yearData}
            rolling12Data={rolling12Data}
            annualTotals={annualTotals}
            avgChurnRate={avgChurnRate}
          />
        )}

        {/* Weekly Evolution Chart */}
        <SocialMonthlyEvolutionChart
          month={month}
          year={year}
          data={getMonthData(month)}
        />

        {/* AI Tools - side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SocialAIInsightCard
            month={month}
            year={year}
            hasData={hasData}
            insights={insights}
            isLoading={isGeneratingInsights}
            error={insightsError}
            onGenerateInsights={handleGenerateInsights}
          />

          <SocialProfileAnalyzer />
        </div>
      </div>
    </AppLayout>
  );
}
