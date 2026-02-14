import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type OrgPeriod = "7d" | "30d" | "mtd" | "last_month";

interface OrgPeriodFilterProps {
  value: OrgPeriod;
  onChange: (period: OrgPeriod) => void;
}

const options: { value: OrgPeriod; label: string }[] = [
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
  { value: "mtd", label: "MTD" },
  { value: "last_month", label: "Mês passado" },
];

export function OrgPeriodFilter({ value, onChange }: OrgPeriodFilterProps) {
  return (
    <div className="flex items-center gap-1.5">
      {options.map((opt) => (
        <Badge
          key={opt.value}
          variant={value === opt.value ? "default" : "outline"}
          className={cn(
            "cursor-pointer text-xs px-2.5 py-1 transition-colors",
            value === opt.value
              ? ""
              : "hover:bg-muted/80"
          )}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </Badge>
      ))}
    </div>
  );
}
