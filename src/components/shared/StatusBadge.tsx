import React from "react";
import { cn } from "@/lib/utils";
import { ACCESS_STATUSES, USER_ROLES } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";

interface StatusBadgeProps {
  status: keyof typeof ACCESS_STATUSES;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = ACCESS_STATUSES[status];
  return (
    <Badge
      variant="outline"
      className={cn(
        `badge-${config.color}`,
        className
      )}
    >
      {config.label}
    </Badge>
  );
}

interface RoleBadgeProps {
  role: keyof typeof USER_ROLES;
  className?: string;
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const config = USER_ROLES[role];
  return (
    <Badge
      variant="outline"
      className={cn(
        `badge-${config.color}`,
        className
      )}
    >
      {config.label}
    </Badge>
  );
}
