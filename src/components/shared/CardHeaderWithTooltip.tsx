import React from "react";
import { CardHeader, CardTitle } from "@/components/ui/card";
import { HelpCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

interface CardHeaderWithTooltipProps {
  title: string;
  tooltip: string;
  icon?: React.ReactNode;
  className?: string;
}

export function CardHeaderWithTooltip({ title, tooltip, icon, className }: CardHeaderWithTooltipProps) {
  return (
    <TooltipProvider>
      <CardHeader className={className || "pb-2"}>
        <CardTitle className="text-lg flex items-center gap-2">
          {icon}
          <span>{title}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <HelpCircle className="h-4 w-4 text-muted-foreground/50 hover:text-muted-foreground cursor-help" />
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs">
              <p className="text-sm">{tooltip}</p>
            </TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
    </TooltipProvider>
  );
}
