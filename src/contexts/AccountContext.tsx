import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useOrg } from "@/contexts/OrgContext";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import type { Database } from "@/integrations/supabase/types";

type AccountRole = Database["public"]["Enums"]["account_role"];

interface Account {
  id: string;
  name: string;
  orgId: string;
  platform: string | null;
  currency: string | null;
  timezone: string | null;
  segment: string | null;
  isActive: boolean;
  logo_url: string | null;
}

interface AccountMembership {
  accountId: string;
  role: AccountRole;
  permissions: Record<string, boolean> | null;
}

interface AccountContextType {
  accounts: Account[];
  memberships: AccountMembership[];
  currentAccount: Account | null;
  currentAccountRole: AccountRole | null;
  currentPermissions: Record<string, boolean> | null;
  orgName: string | null;
  isLoading: boolean;
  period: string;
  setPeriod: (period: string) => void;
  setCurrentAccount: (account: Account | null) => void;
  refreshAccounts: () => Promise<void>;
  isAccountAdmin: boolean;
}

const AccountContext = createContext<AccountContextType | undefined>(undefined);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const { appUser, isSuperadmin } = useAuth();
  const { currentOrg, isOrgAdmin } = useOrg();
  const queryClient = useQueryClient();
  
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [memberships, setMemberships] = useState<AccountMembership[]>([]);
  const [currentAccount, setCurrentAccountState] = useState<Account | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState("30d");
  
  // Ref to access currentAccount without creating dependency
  const currentAccountRef = useRef<Account | null>(null);
  const isLoadingRef = useRef(false);
  
  // Keep ref in sync with state
  useEffect(() => {
    currentAccountRef.current = currentAccount;
  }, [currentAccount]);

  const currentMembership = currentAccount 
    ? memberships.find(m => m.accountId === currentAccount.id) || null
    : null;
  const currentAccountRole = currentMembership?.role || null;
  const currentPermissions = currentMembership?.permissions || null;

  const isAccountAdmin = currentAccountRole === 'account_admin' || isOrgAdmin || isSuperadmin === true;

  const setCurrentAccount = useCallback((account: Account | null) => {
    if (currentAccount?.id !== account?.id) {
      // Clear query cache when switching accounts
      queryClient.clear();
    }
    setCurrentAccountState(account);
    
    // Store in localStorage for persistence
    if (account) {
      localStorage.setItem("currentAccountId", account.id);
    } else {
      localStorage.removeItem("currentAccountId");
    }
  }, [currentAccount?.id, queryClient]);

  const refreshAccounts = useCallback(async () => {
    if (!appUser?.id || !currentOrg) {
      setAccounts([]);
      setMemberships([]);
      setCurrentAccountState(null);
      setIsLoading(false);
      return;
    }

    // Guard against duplicate fetches
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;
    setIsLoading(true);
    
    try {
      // RLS handles filtering - just fetch accounts for this org
      const { data: accountsData, error: accountsError } = await supabase
        .from("ecommerce_accounts")
        .select("*")
        .eq("org_id", currentOrg.id)
        .eq("is_active", true)
        .order("name");

      if (accountsError) {
        console.error("Error fetching accounts:", accountsError);
        return;
      }

      // Fetch user's account memberships (including permissions)
      const { data: membershipData, error: membershipError } = await supabase
        .from("account_members")
        .select("account_id, role, permissions")
        .eq("user_id", appUser.id)
        .eq("is_active", true);

      if (membershipError) {
        console.error("Error fetching account memberships:", membershipError);
      }

      const accts: Account[] = (accountsData || []).map(a => ({
        id: a.id,
        name: a.name,
        orgId: a.org_id,
        platform: a.platform,
        currency: a.currency,
        timezone: a.timezone,
        segment: a.segment,
        isActive: a.is_active ?? true,
        logo_url: a.logo_url ?? null,
      }));

      const membs: AccountMembership[] = (membershipData || []).map(m => ({
        accountId: m.account_id,
        role: m.role,
        permissions: (m as any).permissions as Record<string, boolean> | null,
      }));

      setAccounts(accts);
      setMemberships(membs);

      // Use ref to access current value without dependency
      const current = currentAccountRef.current;
      
      // Restore or auto-select account
      const savedAccountId = localStorage.getItem("currentAccountId");
      const savedAccount = savedAccountId ? accts.find(a => a.id === savedAccountId) : null;
      
      if (savedAccount) {
        setCurrentAccountState(savedAccount);
      } else if (!current && accts.length > 0) {
        setCurrentAccountState(accts[0]);
      } else if (current && !accts.find(a => a.id === current.id)) {
        setCurrentAccountState(accts[0] || null);
      }
    } catch (error) {
      console.error("Error in refreshAccounts:", error);
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
    }
  }, [appUser?.id, currentOrg]);

  useEffect(() => {
    if (currentOrg) {
      refreshAccounts();
    } else {
      setAccounts([]);
      setMemberships([]);
      setCurrentAccountState(null);
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentOrg]);

  return (
    <AccountContext.Provider
      value={{
        accounts,
        memberships,
        currentAccount,
        currentAccountRole,
        currentPermissions,
        orgName: currentOrg?.name || null,
        isLoading,
        period,
        setPeriod,
        setCurrentAccount,
        refreshAccounts,
        isAccountAdmin,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  const context = useContext(AccountContext);
  if (context === undefined) {
    throw new Error("useAccount must be used within an AccountProvider");
  }
  return context;
}
