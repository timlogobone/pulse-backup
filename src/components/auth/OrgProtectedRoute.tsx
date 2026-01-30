import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useOrg } from "@/contexts/OrgContext";
import { Loader2 } from "lucide-react";

interface OrgProtectedRouteProps {
  children: React.ReactNode;
}

export function OrgProtectedRoute({ children }: OrgProtectedRouteProps) {
  const { user, isLoading: authLoading, isSuperadmin, orgLoading, hasOrganization, primaryOrg } = useAuth();
  const { organizations, currentOrg, isLoading: orgContextLoading } = useOrg();

  // Wait for all loading states
  if (authLoading || orgLoading || orgContextLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando organização...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Superadmins should use /superadmin
  if (isSuperadmin === true) {
    return <Navigate to="/superadmin" replace />;
  }

  // Still checking if user has org - wait for AuthContext to confirm
  if (hasOrganization === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Verificando organização...</p>
        </div>
      </div>
    );
  }

  // User has no organizations - only redirect when BOTH contexts confirm
  // hasOrganization comes from AuthContext (fast check)
  // organizations comes from OrgContext (may have additional orgs)
  const confirmedNoOrg = hasOrganization === false && organizations.length === 0;
  if (confirmedNoOrg) {
    return <Navigate to="/onboarding/create-org" replace />;
  }

  // Check if current org is pending
  if (currentOrg?.status === "pending" || primaryOrg?.status === "pending") {
    return <Navigate to="/onboarding/pending-approval" replace />;
  }

  return <>{children}</>;
}
