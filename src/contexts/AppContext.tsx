/**
 * @deprecated Use useAccount and useOrg directly for new code
 * This context is maintained for backward compatibility with existing pages
 */
import React, { createContext, useContext } from "react";
import { useAuth } from "./AuthContext";
import { useOrg } from "./OrgContext";
import { useAccount } from "./AccountContext";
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

/**
 * @deprecated Use OrgProvider and AccountProvider directly
 */
export function AppProvider({ children }: { children: React.ReactNode }) {
  // This provider is now a no-op wrapper since we use OrgProvider and AccountProvider
  // It exists only for components that still import AppProvider
  return <>{children}</>;
}

/**
 * @deprecated Use useOrg and useAccount hooks instead
 */
export function useApp(): AppContextType {
  const { isSuperadmin } = useAuth();
  const { 
    organizations: orgList, 
    currentOrg: orgCurrentOrg, 
    memberships: orgMemberships, 
    setCurrentOrg: orgSetCurrentOrg,
    refreshOrganizations: orgRefresh,
    currentOrgRole,
    isLoading: orgLoading,
  } = useOrg();
  
  const { 
    accounts: accountList, 
    currentAccount: accCurrentAccount, 
    memberships: accMemberships,
    setCurrentAccount: accSetCurrentAccount,
    refreshAccounts: accRefresh,
    currentAccountRole,
    period,
    setPeriod,
    isLoading: accLoading,
  } = useAccount();

  // Convert to legacy format
  const organizations: OrgMembership[] = orgList.map(org => {
    const membership = orgMemberships.find(m => m.orgId === org.id);
    return {
      orgId: org.id,
      role: membership?.role || 'org_member',
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        status: org.status,
        is_active: org.isActive,
        created_at: null,
        owner_auth_user_id: null,
        plan_id: null,
        approved_at: null,
        approved_by: null,
      } as Organization,
    };
  });

  const currentOrg: Organization | null = orgCurrentOrg ? {
    id: orgCurrentOrg.id,
    name: orgCurrentOrg.name,
    slug: orgCurrentOrg.slug,
    status: orgCurrentOrg.status,
    is_active: orgCurrentOrg.isActive,
    created_at: null,
    owner_auth_user_id: null,
    plan_id: null,
    approved_at: null,
    approved_by: null,
  } as Organization : null;

  const accounts: EcommerceAccount[] = accountList.map(acc => ({
    id: acc.id,
    name: acc.name,
    org_id: acc.orgId,
    platform: acc.platform,
    currency: acc.currency,
    timezone: acc.timezone,
    segment: acc.segment,
    is_active: acc.isActive,
    created_at: null,
    logo_url: acc.logo_url ?? null,
  }));

  const currentAccount: EcommerceAccount | null = accCurrentAccount ? {
    id: accCurrentAccount.id,
    name: accCurrentAccount.name,
    org_id: accCurrentAccount.orgId,
    platform: accCurrentAccount.platform,
    currency: accCurrentAccount.currency,
    timezone: accCurrentAccount.timezone,
    segment: accCurrentAccount.segment,
    is_active: accCurrentAccount.isActive,
    created_at: null,
    logo_url: accCurrentAccount.logo_url ?? null,
  } : null;

  const accountMemberships: AccountMembership[] = accounts.map(acc => {
    const membership = accMemberships.find(m => m.accountId === acc.id);
    return {
      accountId: acc.id,
      role: membership?.role || (isSuperadmin ? 'account_admin' : 'account_viewer'),
      account: acc,
    };
  });

  const setCurrentOrg = (org: Organization | null) => {
    if (org) {
      orgSetCurrentOrg({
        id: org.id,
        name: org.name,
        slug: org.slug,
        status: org.status,
        isActive: org.is_active ?? true,
        orgType: (org as any).org_type || 'brand',
      });
    } else {
      orgSetCurrentOrg(null);
    }
  };

  const setCurrentAccount = (acc: EcommerceAccount | null) => {
    if (acc) {
      accSetCurrentAccount({
        id: acc.id,
        name: acc.name,
        orgId: acc.org_id,
        platform: acc.platform,
        currency: acc.currency,
        timezone: acc.timezone,
        segment: acc.segment,
        isActive: acc.is_active ?? true,
        logo_url: acc.logo_url ?? null,
      });
    } else {
      accSetCurrentAccount(null);
    }
  };

  const getCurrentOrgRole = (): OrgRole | null => currentOrgRole;
  const getCurrentAccountRole = (): AccountRole | null => currentAccountRole;

  return {
    organizations,
    currentOrg,
    currentAccount,
    accounts,
    accountMemberships,
    period,
    setCurrentOrg,
    setCurrentAccount,
    setPeriod,
    refreshOrganizations: orgRefresh,
    refreshAccounts: accRefresh,
    getCurrentOrgRole,
    getCurrentAccountRole,
    isLoading: orgLoading || accLoading,
  };
}
