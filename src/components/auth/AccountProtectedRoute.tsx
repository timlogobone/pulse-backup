import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Navigate, useParams, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAccount } from "@/contexts/AccountContext";
import { useOrg } from "@/contexts/OrgContext";
import { getEffectivePermissions, isPathAllowed } from "@/lib/permissions";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

interface AccountProtectedRouteProps {
  children: React.ReactNode;
}

export function AccountProtectedRoute({ children }: AccountProtectedRouteProps) {
  const { user, isLoading: authLoading, isSuperadmin } = useAuth();
  const { accounts, currentAccount, currentAccountRole, currentPermissions, isLoading: accountLoading, setCurrentAccount, refreshAccounts } = useAccount();
  const { isOrgAdmin } = useOrg();
  const { accountId } = useParams();
  const location = useLocation();
  const [isFetchingAccount, setIsFetchingAccount] = useState(false);
  const [fetchAttempted, setFetchAttempted] = useState<string | null>(null);

  // Find target account from URL param
  const targetAccount = useMemo(() => {
    if (!accountId) return null;
    return accounts.find(a => a.id === accountId) || null;
  }, [accountId, accounts]);

  // If account not found in context, try refreshing accounts before giving up
  const tryRecoverAccount = useCallback(async () => {
    if (!accountId || targetAccount || isFetchingAccount || fetchAttempted === accountId) return;
    
    setIsFetchingAccount(true);
    setFetchAttempted(accountId);
    try {
      // First try refreshing the accounts list
      await refreshAccounts();
    } catch (e) {
      console.error("Error recovering account:", e);
    } finally {
      setIsFetchingAccount(false);
    }
  }, [accountId, targetAccount, isFetchingAccount, fetchAttempted, refreshAccounts]);

  useEffect(() => {
    if (!accountLoading && accountId && !targetAccount && fetchAttempted !== accountId) {
      tryRecoverAccount();
    }
  }, [accountLoading, accountId, targetAccount, fetchAttempted, tryRecoverAccount]);

  // Reset fetch state when accountId changes
  useEffect(() => {
    setFetchAttempted(null);
  }, [accountId]);

  // Sync current account with URL param
  useEffect(() => {
    if (!accountId || !targetAccount) return;
    if (currentAccount?.id !== accountId) {
      setCurrentAccount(targetAccount);
    }
  }, [accountId, targetAccount, currentAccount?.id, setCurrentAccount]);

  // Check feature permission for current route
  const isRouteAllowed = useMemo(() => {
    if (isSuperadmin === true || isOrgAdmin) return true;
    const pathSegments = location.pathname.split("/");
    const accountIdIndex = pathSegments.indexOf(accountId || "");
    if (accountIdIndex === -1) return true;
    const pagePath = pathSegments.slice(accountIdIndex + 1).join("/");
    if (!pagePath || pagePath === "overview") return true;
    const effectivePerms = getEffectivePermissions(
      currentAccountRole || "account_viewer",
      currentPermissions
    );
    return isPathAllowed(pagePath, effectivePerms);
  }, [location.pathname, accountId, currentAccountRole, currentPermissions, isSuperadmin, isOrgAdmin]);

  if (authLoading || accountLoading || isFetchingAccount) {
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

  // If accountId is in URL but user doesn't have access (after recovery attempt)
  if (accountId && !targetAccount) {
    return <Navigate to="/org" replace />;
  }

  if (!currentAccount && accounts.length === 0) {
    return <Navigate to="/org" replace />;
  }

  // Check route-level permissions (redirect to overview if not allowed)
  if (!isRouteAllowed && currentAccount) {
    return <Navigate to={`/account/${currentAccount.id}/overview`} replace />;
  }

  return <>{children}</>;
}