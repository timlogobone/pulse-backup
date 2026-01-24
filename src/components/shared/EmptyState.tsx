import React from "react";
import { cn } from "@/lib/utils";
import { Building2, FileBarChart, Loader2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  icon?: "building" | "chart" | "generic";
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export function EmptyState({
  icon = "generic",
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  const iconMap = {
    building: Building2,
    chart: FileBarChart,
    generic: PlusCircle,
  };
  const Icon = iconMap[icon];

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center py-16 px-4",
        className
      )}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
        <Icon className="h-8 w-8 text-foreground/60" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-foreground/70 max-w-sm mb-6">{description}</p>
      {action && (
        <Button onClick={action.onClick}>
          <PlusCircle className="h-4 w-4 mr-2" />
          {action.label}
        </Button>
      )}
    </div>
  );
}

interface LoadingStateProps {
  message?: string;
  className?: string;
}

export function LoadingState({ message = "Carregando...", className }: LoadingStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-16", className)}>
      <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
      <p className="text-foreground/70">{message}</p>
    </div>
  );
}
