import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { OrgType } from "@/lib/constants";

type OrgRole = Database["public"]["Enums"]["org_role"];

interface Organization {
  id: string;
  name: string;
  slug: string | null;
  status: string;
  isActive: boolean;
  orgType: OrgType;
}

interface OrgMembership {
  orgId: string;
  role: OrgRole;
}

interface OrgContextType {
  organizations: Organization[];
  memberships: OrgMembership[];
  currentOrg: Organization | null;
  currentOrgRole: OrgRole | null;
  isLoading: boolean;
  setCurrentOrg: (org: Organization | null) => void;
  refreshOrganizations: () => Promise<void>;
  isOrgAdmin: boolean;
  isAgency: boolean;
}

const OrgContext = createContext<OrgContextType | undefined>(undefined);

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const { user, appUser, isLoading: authLoading } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [memberships, setMemberships] = useState<OrgMembership[]>([]);
  const [currentOrg, setCurrentOrg] = useState<Organization | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const currentOrgRole = currentOrg 
    ? memberships.find(m => m.orgId === currentOrg.id)?.role || null
    : null;

  const isOrgAdmin = currentOrgRole === 'org_owner' || currentOrgRole === 'org_admin';
  const isAgency = currentOrg?.orgType === 'agency';

  const refreshOrganizations = useCallback(async () => {
    if (!appUser?.id) {
      setOrganizations([]);
      setMemberships([]);
      setCurrentOrg(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      // Fetch organizations where user is a member
      const { data: orgMembersData, error: membersError } = await supabase
        .from("org_members")
        .select(`
          org_id,
          role,
          organizations (
            id,
            name,
            slug,
            status,
            is_active,
            org_type
          )
        `)
        .eq("user_id", appUser.id)
        .eq("is_active", true);

      if (membersError) {
        console.error("Error fetching org memberships:", membersError);
        return;
      }

      const orgs: Organization[] = [];
      const membs: OrgMembership[] = [];

      for (const m of orgMembersData || []) {
        const org = m.organizations as any;
        if (org) {
          orgs.push({
            id: org.id,
            name: org.name,
            slug: org.slug,
            status: org.status || 'active',
            isActive: org.is_active ?? true,
            orgType: (org.org_type as OrgType) || 'brand',
          });
          membs.push({
            orgId: org.id,
            role: m.role,
          });
        }
      }

      setOrganizations(orgs);
      setMemberships(membs);

      // Auto-select first org if none selected
      if (!currentOrg && orgs.length > 0) {
        // Prefer active orgs
        const activeOrg = orgs.find(o => o.status === 'active');
        setCurrentOrg(activeOrg || orgs[0]);
      } else if (currentOrg && !orgs.find(o => o.id === currentOrg.id)) {
        // Current org no longer accessible
        setCurrentOrg(orgs[0] || null);
      }
    } catch (error) {
      console.error("Error in refreshOrganizations:", error);
    } finally {
      setIsLoading(false);
    }
  }, [appUser?.id, currentOrg]);

  useEffect(() => {
    if (!authLoading && appUser) {
      refreshOrganizations();
    } else if (!authLoading && !appUser) {
      setOrganizations([]);
      setMemberships([]);
      setCurrentOrg(null);
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, appUser]);

  return (
    <OrgContext.Provider
      value={{
        organizations,
        memberships,
        currentOrg,
        currentOrgRole,
        isLoading,
        setCurrentOrg,
        refreshOrganizations,
        isOrgAdmin,
        isAgency,
      }}
    >
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg() {
  const context = useContext(OrgContext);
  if (context === undefined) {
    throw new Error("useOrg must be used within an OrgProvider");
  }
  return context;
}
