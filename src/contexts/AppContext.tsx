import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./AuthContext";
import type { Database } from "@/integrations/supabase/types";

type Organization = Database["public"]["Tables"]["organizations"]["Row"];
type EcommerceAccount = Database["public"]["Tables"]["ecommerce_accounts"]["Row"];
type OrgRole = Database["public"]["Enums"]["org_role"];
type AccountRole = Database["public"]["Enums"]["account_role"];

interface OrgMembership {
  orgId: string;
  role: OrgRole;
  organization: Organization;
}

interface AccountMembership {
  accountId: string;
  role: AccountRole;
  account: EcommerceAccount;
}

interface AppContextType {
  organizations: OrgMembership[];
  currentOrg: Organization | null;
  currentAccount: EcommerceAccount | null;
  accounts: EcommerceAccount[];
  accountMemberships: AccountMembership[];
  period: string;
  setCurrentOrg: (org: Organization | null) => void;
  setCurrentAccount: (account: EcommerceAccount | null) => void;
  setPeriod: (period: string) => void;
  refreshOrganizations: () => Promise<void>;
  refreshAccounts: () => Promise<void>;
  getCurrentOrgRole: () => OrgRole | null;
  getCurrentAccountRole: () => AccountRole | null;
  isLoading: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { appUser, accessStatus, isSuperadmin } = useAuth();
  const [organizations, setOrganizations] = useState<OrgMembership[]>([]);
  const [currentOrg, setCurrentOrg] = useState<Organization | null>(null);
  const [currentAccount, setCurrentAccount] = useState<EcommerceAccount | null>(null);
  const [accounts, setAccounts] = useState<EcommerceAccount[]>([]);
  const [accountMemberships, setAccountMemberships] = useState<AccountMembership[]>([]);
  const [period, setPeriod] = useState<string>("mtd");
  const [isLoading, setIsLoading] = useState(true);

  const refreshOrganizations = async () => {
    if (!appUser || accessStatus !== "approved") {
      setOrganizations([]);
      setCurrentOrg(null);
      setIsLoading(false);
      return;
    }

    try {
      // Superadmins see ALL organizations
      if (isSuperadmin) {
        const { data: allOrgs, error } = await supabase
          .from("organizations")
          .select("*")
          .order("name");

        if (error) throw error;

        // Create virtual memberships with org_owner role for superadmins
        const virtualMemberships: OrgMembership[] = (allOrgs || []).map((org) => ({
          orgId: org.id,
          role: "org_owner" as OrgRole,
          organization: org,
        }));

        setOrganizations(virtualMemberships);

        if (!currentOrg && virtualMemberships.length > 0) {
          setCurrentOrg(virtualMemberships[0].organization);
        }
        return;
      }

      // Regular users: fetch only orgs they're members of
      const { data, error } = await supabase
        .from("org_members")
        .select(`
          org_id,
          role,
          organizations (*)
        `)
        .eq("user_id", appUser.id)
        .eq("is_active", true);

      if (error) throw error;

      const memberships: OrgMembership[] = (data || [])
        .filter((m) => m.organizations)
        .map((m) => ({
          orgId: m.org_id,
          role: m.role,
          organization: m.organizations as Organization,
        }));

      setOrganizations(memberships);

      // Set first org as current if none selected
      if (!currentOrg && memberships.length > 0) {
        setCurrentOrg(memberships[0].organization);
      }
    } catch (error) {
      console.error("Error fetching organizations:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshAccounts = async () => {
    if (!currentOrg || !appUser) {
      setAccounts([]);
      setAccountMemberships([]);
      setCurrentAccount(null);
      return;
    }

    try {
      // Superadmins and org_owner/org_admin see all accounts
      const currentOrgRole = getCurrentOrgRole();
      const canViewAll = isSuperadmin || currentOrgRole === "org_owner" || currentOrgRole === "org_admin";

      if (canViewAll) {
        // Fetch all accounts in the org
        const { data, error } = await supabase
          .from("ecommerce_accounts")
          .select("*")
          .eq("org_id", currentOrg.id)
          .eq("is_active", true)
          .order("name");

        if (error) throw error;

        setAccounts(data || []);
        
        // Create synthetic memberships for display (as admin)
        setAccountMemberships((data || []).map((acc) => ({
          accountId: acc.id,
          role: "account_admin" as AccountRole,
          account: acc,
        })));
      } else {
        // Fetch only accounts where user is a member
        const { data: membershipData, error: membershipError } = await supabase
          .from("account_members")
          .select("account_id, role")
          .eq("user_id", appUser.id)
          .eq("is_active", true);

        if (membershipError) throw membershipError;

        if (!membershipData || membershipData.length === 0) {
          setAccountMemberships([]);
          setAccounts([]);
          return;
        }

        // Fetch account details for memberships
        const accountIds = membershipData.map((m) => m.account_id);
        const { data: accountsData, error: accountsError } = await supabase
          .from("ecommerce_accounts")
          .select("*")
          .in("id", accountIds)
          .eq("org_id", currentOrg.id)
          .eq("is_active", true);

        if (accountsError) throw accountsError;

        const memberships: AccountMembership[] = (accountsData || []).map((acc) => {
          const membership = membershipData.find((m) => m.account_id === acc.id);
          return {
            accountId: acc.id,
            role: membership?.role || "account_viewer",
            account: acc,
          };
        });

        setAccountMemberships(memberships);
        setAccounts(memberships.map((m) => m.account));
      }

      // Set first account as current if none selected
      if (!currentAccount && accounts.length > 0) {
        setCurrentAccount(accounts[0]);
      }
    } catch (error) {
      console.error("Error fetching accounts:", error);
    }
  };

  const getCurrentOrgRole = (): OrgRole | null => {
    if (!currentOrg) return null;
    const membership = organizations.find((m) => m.orgId === currentOrg.id);
    return membership?.role || null;
  };

  const getCurrentAccountRole = (): AccountRole | null => {
    if (!currentAccount) return null;
    
    // Superadmins and org_owner/org_admin have full access
    const currentOrgRole = getCurrentOrgRole();
    if (isSuperadmin || currentOrgRole === "org_owner" || currentOrgRole === "org_admin") {
      return "account_admin";
    }
    
    const membership = accountMemberships.find((m) => m.accountId === currentAccount.id);
    return membership?.role || null;
  };

  useEffect(() => {
    refreshOrganizations();
  }, [appUser, accessStatus]);

  useEffect(() => {
    refreshAccounts();
  }, [currentOrg, appUser, isSuperadmin]);

  // Update current account when accounts list changes
  useEffect(() => {
    if (!currentAccount && accounts.length > 0) {
      setCurrentAccount(accounts[0]);
    } else if (currentAccount && !accounts.find((a) => a.id === currentAccount.id)) {
      setCurrentAccount(accounts[0] || null);
    }
  }, [accounts]);

  return (
    <AppContext.Provider
      value={{
        organizations,
        currentOrg,
        currentAccount,
        accounts,
        accountMemberships,
        period,
        setCurrentOrg,
        setCurrentAccount,
        setPeriod,
        refreshOrganizations,
        refreshAccounts,
        getCurrentOrgRole,
        getCurrentAccountRole,
        isLoading,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
