import React, { createContext, useContext, useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type AccessStatus = Database["public"]["Enums"]["access_status"];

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

interface AuthContextType {
  user: AuthUser | null;
  appUser: AppUser | null;
  session: Session | null;
  accessStatus: AccessStatus | null;
  isSuperadmin: boolean | null; // null = still checking
  isLoading: boolean; // auth session loading
  profileLoading: boolean; // app_users + user_access loading
  roleLoading: boolean; // user_roles loading
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, name?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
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

  const fetchAppUser = async (authUserId: string): Promise<void> => {
    setProfileLoading(true);
    try {
      const { data: appUserData } = await supabase
        .from("app_users")
        .select("*")
        .eq("auth_user_id", authUserId)
        .maybeSingle();

      if (appUserData) {
        setAppUser({
          id: appUserData.id,
          authUserId: appUserData.auth_user_id,
          name: appUserData.name,
          email: appUserData.email,
          avatarUrl: appUserData.avatar_url,
        });
      }

      const { data: accessData } = await supabase
        .from("user_access")
        .select("status")
        .eq("auth_user_id", authUserId)
        .maybeSingle();

      if (accessData) {
        setAccessStatus(accessData.status as AccessStatus);
      }
    } catch (error) {
      console.error("Error fetching app user:", error);
    } finally {
      setProfileLoading(false);
    }
  };

  const checkSuperadmin = async (userId: string): Promise<void> => {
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
        setIsSuperadmin(false);
        return;
      }

      setIsSuperadmin(!!data);
    } catch {
      setIsSuperadmin(false);
    } finally {
      setRoleLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    // NON-BLOCKING: Load user data in background
    const loadUserDataInBackground = (userId: string) => {
      // Fire and forget - don't await
      fetchAppUser(userId);
      checkSuperadmin(userId);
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
          // Load profile/roles in background - DO NOT AWAIT
          loadUserDataInBackground(currentSession.user.id);
        } else {
          setUser(null);
          setAppUser(null);
          setAccessStatus(null);
          setIsSuperadmin(null);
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
  };

  const refreshUser = async () => {
    if (user) {
      await fetchAppUser(user.id);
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
        signIn,
        signUp,
        signOut,
        refreshUser,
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
