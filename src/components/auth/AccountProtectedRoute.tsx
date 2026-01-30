import React from "react";
import { Navigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAccount } from "@/contexts/AccountContext";
import { Loader2 } from "lucide-react";

interface AccountProtectedRouteProps {
  children: React.ReactNode;
}

export function AccountProtectedRoute({ children }: AccountProtectedRouteProps) {
  const { user, isLoading: authLoading } = useAuth();
  const { accounts, currentAccount, isLoading: accountLoading, setCurrentAccount } = useAccount();
  const { accountId } = useParams();

  if (authLoading || accountLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando conta...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // If accountId is provided in URL, ensure it's the current account
  if (accountId) {
    const targetAccount = accounts.find(a => a.id === accountId);
    
    if (!targetAccount) {
      // User doesn't have access to this account
      return <Navigate to="/org" replace />;
    }

    // Set as current if different
    if (currentAccount?.id !== accountId) {
      setCurrentAccount(targetAccount);
    }
  }

  if (!currentAccount && accounts.length === 0) {
    return <Navigate to="/org" replace />;
  }

  return <>{children}</>;
}
