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
  isSuperadmin: boolean;
  isLoading: boolean;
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
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchAppUser = async (authUserId: string): Promise<void> => {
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
    }
  };

  const checkSuperadmin = async (userId: string): Promise<void> => {
    try {
      // Consulta segura via tabela user_roles (não depende de JWT claims)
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
    }
  };

  useEffect(() => {
    let isMounted = true;

    const loadUserData = async (userId: string) => {
      await Promise.all([
        fetchAppUser(userId),
        checkSuperadmin(userId)
      ]);
      if (isMounted) {
        setIsLoading(false);
      }
    };

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!isMounted) return;
        
        setSession(session);

        if (session?.user) {
          setUser({
            id: session.user.id,
            email: session.user.email || "",
            name: session.user.user_metadata?.name,
            avatarUrl: session.user.user_metadata?.avatar_url,
          });
          // Aguardar carregamento completo antes de liberar
          await loadUserData(session.user.id);
        } else {
          setUser(null);
          setAppUser(null);
          setAccessStatus(null);
          setIsSuperadmin(false);
          setIsLoading(false);
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!isMounted) return;
      
      setSession(session);

      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email || "",
          name: session.user.user_metadata?.name,
          avatarUrl: session.user.user_metadata?.avatar_url,
        });
        await loadUserData(session.user.id);
      } else {
        setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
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
    setIsSuperadmin(false);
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
