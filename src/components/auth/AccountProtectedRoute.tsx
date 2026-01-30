import React, { useEffect, useMemo } from "react";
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

  // Find target account from URL param
  const targetAccount = useMemo(() => {
    if (!accountId) return null;
    return accounts.find(a => a.id === accountId) || null;
  }, [accountId, accounts]);

  // Sync current account with URL param - MUST be in useEffect, not during render
  useEffect(() => {
    if (!accountId || !targetAccount) return;
    if (currentAccount?.id !== accountId) {
      setCurrentAccount(targetAccount);
    }
  }, [accountId, targetAccount, currentAccount?.id, setCurrentAccount]);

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

  // If accountId is in URL but user doesn't have access
  if (accountId && !targetAccount) {
    return <Navigate to="/org" replace />;
  }

  if (!currentAccount && accounts.length === 0) {
    return <Navigate to="/org" replace />;
  }

  return <>{children}</>;
}
