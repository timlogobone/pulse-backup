import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useOrg } from "@/contexts/OrgContext";
import { Loader2 } from "lucide-react";

interface OrgProtectedRouteProps {
  children: React.ReactNode;
}

export function OrgProtectedRoute({ children }: OrgProtectedRouteProps) {
  const { user, isLoading: authLoading } = useAuth();
  const { organizations, currentOrg, isLoading: orgLoading } = useOrg();

  if (authLoading || orgLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // User has no organizations - send to create one
  if (organizations.length === 0) {
    return <Navigate to="/onboarding/create-org" replace />;
  }

  // Check if current org is pending
  if (currentOrg?.status === "pending") {
    return <Navigate to="/onboarding/pending-approval" replace />;
  }

  return <>{children}</>;
}
