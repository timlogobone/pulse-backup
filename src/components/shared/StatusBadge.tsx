import React from "react";
import { cn } from "@/lib/utils";
import { ACCESS_STATUSES, ORG_ROLES, ACCOUNT_ROLES } from "@/lib/constants";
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

interface OrgRoleBadgeProps {
  role: keyof typeof ORG_ROLES;
  className?: string;
}

export function OrgRoleBadge({ role, className }: OrgRoleBadgeProps) {
  const config = ORG_ROLES[role];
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

interface AccountRoleBadgeProps {
  role: keyof typeof ACCOUNT_ROLES;
  className?: string;
}

export function AccountRoleBadge({ role, className }: AccountRoleBadgeProps) {
  const config = ACCOUNT_ROLES[role];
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

// Legacy alias - now uses OrgRoleBadge
export const RoleBadge = OrgRoleBadge;
