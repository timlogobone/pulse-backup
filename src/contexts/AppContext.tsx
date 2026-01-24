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

interface AppContextType {
  organizations: OrgMembership[];
  currentOrg: Organization | null;
  currentAccount: EcommerceAccount | null;
  accounts: EcommerceAccount[];
  period: string;
  setCurrentOrg: (org: Organization | null) => void;
  setCurrentAccount: (account: EcommerceAccount | null) => void;
  setPeriod: (period: string) => void;
  refreshOrganizations: () => Promise<void>;
  refreshAccounts: () => Promise<void>;
  getCurrentOrgRole: () => OrgRole | null;
  isLoading: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { appUser, accessStatus } = useAuth();
  const [organizations, setOrganizations] = useState<OrgMembership[]>([]);
  const [currentOrg, setCurrentOrg] = useState<Organization | null>(null);
  const [currentAccount, setCurrentAccount] = useState<EcommerceAccount | null>(null);
  const [accounts, setAccounts] = useState<EcommerceAccount[]>([]);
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
    if (!currentOrg) {
      setAccounts([]);
      setCurrentAccount(null);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("ecommerce_accounts")
        .select("*")
        .eq("org_id", currentOrg.id)
        .eq("is_active", true)
        .order("name");

      if (error) throw error;

      setAccounts(data || []);

      // Set first account as current if none selected
      if (!currentAccount && data && data.length > 0) {
        setCurrentAccount(data[0]);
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

  useEffect(() => {
    refreshOrganizations();
  }, [appUser, accessStatus]);

  useEffect(() => {
    refreshAccounts();
  }, [currentOrg]);

  return (
    <AppContext.Provider
      value={{
        organizations,
        currentOrg,
        currentAccount,
        accounts,
        period,
        setCurrentOrg,
        setCurrentAccount,
        setPeriod,
        refreshOrganizations,
        refreshAccounts,
        getCurrentOrgRole,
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
