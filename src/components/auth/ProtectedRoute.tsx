import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireApproved?: boolean;
  requireSuperadmin?: boolean;
}

export function ProtectedRoute({
  children,
  requireApproved = true,
  requireSuperadmin = false,
}: ProtectedRouteProps) {
  const { user, accessStatus, isSuperadmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  // Not logged in
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Superadmin check
  if (requireSuperadmin && !isSuperadmin) {
    return <Navigate to="/app/orgs" replace />;
  }

  // Approved check (unless superadmin)
  if (requireApproved && !isSuperadmin) {
    if (accessStatus === "blocked") {
      return <Navigate to="/blocked" replace />;
    }
    if (accessStatus === "pending" || accessStatus === null) {
      return <Navigate to="/pending" replace />;
    }
  }

  return <>{children}</>;
}
