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
  const { user, accessStatus, isSuperadmin, isLoading, profileLoading, roleLoading } = useAuth();
  const location = useLocation();

  // Auth session still loading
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

  // If superadmin check is required, wait for roleLoading to finish
  if (requireSuperadmin) {
    // Still checking role - show loader
    if (isSuperadmin === null || roleLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background dark">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-muted-foreground">Verificando permissão...</p>
          </div>
        </div>
      );
    }

    // Not superadmin - redirect to app
    if (isSuperadmin === false) {
      return <Navigate to="/app/orgs" replace />;
    }

    // Is superadmin - render children
    return <>{children}</>;
  }

  // For regular routes, superadmins bypass all access checks
  if (isSuperadmin === true) {
    return <>{children}</>;
  }

  // For non-superadmin routes with approval requirement
  if (requireApproved) {
    // Still loading access status - show loader (don't redirect yet)
    if (accessStatus === null || profileLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background dark">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-muted-foreground">Verificando acesso...</p>
          </div>
        </div>
      );
    }

    if (accessStatus === "blocked") {
      return <Navigate to="/blocked" replace />;
    }
    if (accessStatus === "pending") {
      return <Navigate to="/pending" replace />;
    }
  }

  return <>{children}</>;
}
