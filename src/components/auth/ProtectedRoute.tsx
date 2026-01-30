import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireSuperadmin?: boolean;
}

export function ProtectedRoute({
  children,
  requireSuperadmin = false,
}: ProtectedRouteProps) {
  const { user, isSuperadmin, isLoading, roleLoading } = useAuth();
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

    if (isSuperadmin === false) {
      return <Navigate to="/org" replace />;
    }
  }

  return <>{children}</>;
}
