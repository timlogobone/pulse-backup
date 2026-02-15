import React from "react";

interface SalesSectionHeaderProps {
  title: string;
  description?: string;
}

export function SalesSectionHeader({ title, description }: SalesSectionHeaderProps) {
  return (
    <div className="pt-4 pb-1">
      <h3 className="text-sm font-semibold text-foreground tracking-wide uppercase">{title}</h3>
      {description && (
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      )}
    </div>
  );
}
