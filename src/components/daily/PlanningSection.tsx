import React, { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ChannelInvestmentCard } from "./ChannelInvestmentCard";
import { CampaignBudgetCard } from "./CampaignBudgetCard";

interface PlanningSectionProps {
  plannedSpend: number;
  mtdSpendMeta: number;
  mtdSpendGoogle: number;
  mtdSpendTiktok: number;
  currentDay: number;
  daysInMonth: number;
  year: number;
  month: number;
  channelAllocations: {
    meta_pct: number;
    google_pct: number;
    tiktok_pct: number;
  };
}

export function PlanningSection({
  plannedSpend,
  mtdSpendMeta,
  mtdSpendGoogle,
  mtdSpendTiktok,
  currentDay,
  daysInMonth,
  year,
  month,
  channelAllocations,
}: PlanningSectionProps) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="border rounded-lg bg-card">
        <CollapsibleTrigger className="w-full">
          <div className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors rounded-t-lg">
            <div className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Planejamento</h2>
            </div>
            <ChevronDown
              className={cn(
                "h-5 w-5 text-muted-foreground transition-transform duration-200",
                isOpen && "rotate-180"
              )}
            />
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="p-4 pt-0 grid gap-6 lg:grid-cols-2">
            <ChannelInvestmentCard
              plannedSpend={plannedSpend}
              mtdSpendMeta={mtdSpendMeta}
              mtdSpendGoogle={mtdSpendGoogle}
              mtdSpendTiktok={mtdSpendTiktok}
              currentDay={currentDay}
              daysInMonth={daysInMonth}
              year={year}
              month={month}
            />
            <CampaignBudgetCard
              channelAllocations={channelAllocations}
              plannedSpend={plannedSpend}
              mtdSpendMeta={mtdSpendMeta}
              mtdSpendGoogle={mtdSpendGoogle}
              mtdSpendTiktok={mtdSpendTiktok}
              currentDay={currentDay}
              daysInMonth={daysInMonth}
              year={year}
              month={month}
            />
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}
