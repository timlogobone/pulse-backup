import React, { useEffect, useMemo } from "react";
import { Navigate, useParams, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAccount } from "@/contexts/AccountContext";
import { useOrg } from "@/contexts/OrgContext";
import { getEffectivePermissions, isPathAllowed } from "@/lib/permissions";
import { Loader2 } from "lucide-react";

interface AccountProtectedRouteProps {
  children: React.ReactNode;
}

export function AccountProtectedRoute({ children }: AccountProtectedRouteProps) {
  const { user, isLoading: authLoading, isSuperadmin } = useAuth();
  const { accounts, currentAccount, currentAccountRole, currentPermissions, isAccountAdmin, isLoading: accountLoading, setCurrentAccount } = useAccount();
  const { isOrgAdmin } = useOrg();
  const { accountId } = useParams();
  const location = useLocation();

  // Find target account from URL param
  const targetAccount = useMemo(() => {
    if (!accountId) return null;
    return accounts.find(a => a.id === accountId) || null;
  }, [accountId, accounts]);

  // Sync current account with URL param
  useEffect(() => {
    if (!accountId || !targetAccount) return;
    if (currentAccount?.id !== accountId) {
      setCurrentAccount(targetAccount);
    }
  }, [accountId, targetAccount, currentAccount?.id, setCurrentAccount]);

  // Check feature permission for current route
  const isRouteAllowed = useMemo(() => {
    // Superadmins and org admins bypass permission checks
    if (isSuperadmin === true || isOrgAdmin) return true;
    
    // Extract the page path segment from the URL (e.g., /account/:id/settings → "settings")
    const pathSegments = location.pathname.split("/");
    // After /account/:accountId/ we get the page path
    const accountIdIndex = pathSegments.indexOf(accountId || "");
    if (accountIdIndex === -1) return true;
    
    const pagePath = pathSegments.slice(accountIdIndex + 1).join("/");
    if (!pagePath || pagePath === "overview") return true; // overview is always allowed

    const effectivePerms = getEffectivePermissions(
      currentAccountRole || "account_viewer",
      currentPermissions
    );

    return isPathAllowed(pagePath, effectivePerms);
  }, [location.pathname, accountId, currentAccountRole, currentPermissions, isSuperadmin, isOrgAdmin]);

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

  // Check route-level permissions (redirect to overview if not allowed)
  if (!isRouteAllowed && currentAccount) {
    return <Navigate to={`/account/${currentAccount.id}/overview`} replace />;
  }

  return <>{children}</>;
}