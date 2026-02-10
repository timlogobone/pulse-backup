import React, { createContext, useContext, useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type AccessStatus = Database["public"]["Enums"]["access_status"];
type OrgStatus = "pending" | "active" | "suspended";

interface AuthUser {
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
}

interface AppUser {
  id: string;
  authUserId: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
}

interface PrimaryOrg {
  id: string;
  name: string;
  slug: string | null;
  status: OrgStatus;
}

interface AuthContextType {
  user: AuthUser | null;
  appUser: AppUser | null;
  session: Session | null;
  accessStatus: AccessStatus | null;
  isSuperadmin: boolean | null; // null = still checking
  isLoading: boolean; // auth session loading
  profileLoading: boolean; // app_users + user_access loading
  roleLoading: boolean; // user_roles loading
  orgLoading: boolean; // org membership loading
  // New org-related fields
  hasOrganization: boolean | null; // null = checking
  primaryOrg: PrimaryOrg | null;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, name?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshOrg: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [accessStatus, setAccessStatus] = useState<AccessStatus | null>(null);
  const [isSuperadmin, setIsSuperadmin] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [roleLoading, setRoleLoading] = useState(false);
  const [orgLoading, setOrgLoading] = useState(false);
  const [hasOrganization, setHasOrganization] = useState<boolean | null>(null);
  const [primaryOrg, setPrimaryOrg] = useState<PrimaryOrg | null>(null);

  const fetchAppUser = async (authUserId: string, retryCount = 0): Promise<string | null> => {
    setProfileLoading(true);
    try {
      const { data: appUserData, error } = await supabase
        .from("app_users")
        .select("*")
        .eq("auth_user_id", authUserId)
        .maybeSingle();

      if (error) {
        console.error("Error fetching app user:", error);
        if (retryCount < 1) {
          await new Promise(r => setTimeout(r, 2000));
          return fetchAppUser(authUserId, retryCount + 1);
        }
        return null;
      }

      if (appUserData) {
        setAppUser({
          id: appUserData.id,
          authUserId: appUserData.auth_user_id,
          name: appUserData.name,
          email: appUserData.email,
          avatarUrl: appUserData.avatar_url,
        });

        const { data: accessData } = await supabase
          .from("user_access")
          .select("status")
          .eq("auth_user_id", authUserId)
          .maybeSingle();

        if (accessData) {
          setAccessStatus(accessData.status as AccessStatus);
        }

        return appUserData.id;
      }
      return null;
    } catch (error) {
      console.error("Network error fetching app user:", error);
      if (retryCount < 1) {
        await new Promise(r => setTimeout(r, 2000));
        return fetchAppUser(authUserId, retryCount + 1);
      }
      return null;
    } finally {
      setProfileLoading(false);
    }
  };

  const fetchUserOrganization = async (appUserId: string, retryCount = 0): Promise<void> => {
    setOrgLoading(true);
    try {
      const { data: memberships, error } = await supabase
        .from("org_members")
        .select(`
          org_id,
          role,
          organizations!inner(id, name, slug, status)
        `)
        .eq("user_id", appUserId)
        .eq("is_active", true)
        .order("created_at", { ascending: true })
        .limit(1);

      if (error) {
        console.error("Error fetching org membership:", error);
        if (retryCount < 1) {
          await new Promise(r => setTimeout(r, 2000));
          return fetchUserOrganization(appUserId, retryCount + 1);
        }
        // On final failure, set null (indeterminate) instead of false
        setHasOrganization(null);
        setPrimaryOrg(null);
        return;
      }

      if (memberships && memberships.length > 0) {
        const org = memberships[0].organizations as unknown as {
          id: string;
          name: string;
          slug: string | null;
          status: string;
        };
        
        setHasOrganization(true);
        setPrimaryOrg({
          id: org.id,
          name: org.name,
          slug: org.slug,
          status: org.status as OrgStatus,
        });
      } else {
        setHasOrganization(false);
        setPrimaryOrg(null);
      }
    } catch (error) {
      console.error("Network error fetching organization:", error);
      if (retryCount < 1) {
        await new Promise(r => setTimeout(r, 2000));
        return fetchUserOrganization(appUserId, retryCount + 1);
      }
      setHasOrganization(null);
      setPrimaryOrg(null);
    } finally {
      setOrgLoading(false);
    }
  };

  const checkSuperadmin = async (userId: string, retryCount = 0): Promise<void> => {
    setRoleLoading(true);
    try {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "superadmin")
        .maybeSingle();

      if (error) {
        console.error("Error checking superadmin:", error);
        if (retryCount < 1) {
          await new Promise(r => setTimeout(r, 2000));
          return checkSuperadmin(userId, retryCount + 1);
        }
        setIsSuperadmin(false);
        return;
      }

      setIsSuperadmin(!!data);
    } catch (error) {
      console.error("Network error checking superadmin:", error);
      if (retryCount < 1) {
        await new Promise(r => setTimeout(r, 2000));
        return checkSuperadmin(userId, retryCount + 1);
      }
      setIsSuperadmin(false);
    } finally {
      setRoleLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    // NON-BLOCKING: Load user data in background
    const loadUserDataInBackground = async (authUserId: string) => {
      // Fetch app user first to get the app_user.id
      const appUserId = await fetchAppUser(authUserId);
      if (!isMounted) return;
      
      // Check superadmin using auth user id
      checkSuperadmin(authUserId);
      
      // Fetch organization using app user id
      if (appUserId) {
        fetchUserOrganization(appUserId);
      } else {
        setHasOrganization(false);
        setPrimaryOrg(null);
        setOrgLoading(false);
      }
    };

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, currentSession) => {
        if (!isMounted) return;
        
        // Update session/user immediately (sync, no await)
        setSession(currentSession);

        if (currentSession?.user) {
          setUser({
            id: currentSession.user.id,
            email: currentSession.user.email || "",
            name: currentSession.user.user_metadata?.name,
            avatarUrl: currentSession.user.user_metadata?.avatar_url,
          });
          // Load profile/roles/org in background - DO NOT AWAIT
          loadUserDataInBackground(currentSession.user.id);
        } else {
          setUser(null);
          setAppUser(null);
          setAccessStatus(null);
          setIsSuperadmin(null);
          setHasOrganization(null);
          setPrimaryOrg(null);
        }
        
        // Auth loading is done as soon as we know session state
        setIsLoading(false);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session: existingSession } }) => {
      if (!isMounted) return;
      
      setSession(existingSession);

      if (existingSession?.user) {
        setUser({
          id: existingSession.user.id,
          email: existingSession.user.email || "",
          name: existingSession.user.user_metadata?.name,
          avatarUrl: existingSession.user.user_metadata?.avatar_url,
        });
        loadUserDataInBackground(existingSession.user.id);
      }
      
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    // Reset states before sign in
    setIsSuperadmin(null);
    setAccessStatus(null);
    setHasOrganization(null);
    setPrimaryOrg(null);
    
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? new Error(error.message) : null };
  };

  const signUp = async (email: string, password: string, name?: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { name },
      },
    });
    return { error: error ? new Error(error.message) : null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setAppUser(null);
    setSession(null);
    setAccessStatus(null);
    setIsSuperadmin(null);
    setHasOrganization(null);
    setPrimaryOrg(null);
  };

  const refreshUser = async () => {
    if (user) {
      await fetchAppUser(user.id);
    }
  };

  const refreshOrg = async () => {
    if (appUser) {
      await fetchUserOrganization(appUser.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        appUser,
        session,
        accessStatus,
        isSuperadmin,
        isLoading,
        profileLoading,
        roleLoading,
        orgLoading,
        hasOrganization,
        primaryOrg,
        signIn,
        signUp,
        signOut,
        refreshUser,
        refreshOrg,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
