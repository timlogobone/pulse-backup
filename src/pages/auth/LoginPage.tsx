import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useOrg } from "@/contexts/OrgContext";
import { useAccount } from "@/contexts/AccountContext";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [slowConnection, setSlowConnection] = useState(false);
  const { 
    signIn, 
    user, 
    isSuperadmin, 
    orgLoading, 
    hasOrganization, 
    primaryOrg,
    profileLoading,
    roleLoading
  } = useAuth();
  const { isLoading: orgContextLoading } = useOrg();
  const { accounts, isLoading: accountLoading } = useAccount();
  const navigate = useNavigate();
  const location = useLocation();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Support both state-based and query-param-based redirect
  const searchParams = new URLSearchParams(location.search);
  const redirectParam = searchParams.get("redirect");
  const from = redirectParam || (location.state as { from?: Location })?.from?.pathname;

  // Check localStorage availability (iframe issue detection)
  useEffect(() => {
    try {
      localStorage.setItem("__storage_test__", "1");
      localStorage.removeItem("__storage_test__");
    } catch {
      toast.error(
        "Seu navegador está bloqueando armazenamento. Abra o app em uma nova aba para fazer login.",
        { duration: 10000 }
      );
    }
  }, []);

  // Smart redirect when user is already logged in
  useEffect(() => {
    if (!user) return;
    
    // Wait for all loading states to resolve
    const stillLoading = profileLoading || roleLoading || orgLoading || orgContextLoading || accountLoading;
    if (stillLoading) return;
    
    // Wait for superadmin check to complete
    if (isSuperadmin === null) return;

    // Clear safety timeout since we're about to redirect
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    // 1. If redirecting to an invite page, always honor it (invite will add user to org)
    if (from && from.startsWith("/invite/")) {
      navigate(from, { replace: true });
      return;
    }

    // 2. Super Admin → /superadmin
    if (isSuperadmin === true) {
      navigate(from || "/superadmin", { replace: true });
      return;
    }

    // 3. No organization → create org
    if (hasOrganization === false) {
      navigate("/onboarding/create-org", { replace: true });
      return;
    }

    // 3. Organization pending → pending approval
    if (primaryOrg?.status === "pending") {
      navigate("/onboarding/pending-approval", { replace: true });
      return;
    }

    // 4. Single account → go directly to account
    if (accounts.length === 1) {
      navigate(from || `/account/${accounts[0].id}/overview`, { replace: true });
      return;
    }

    // 5. Multiple accounts or no accounts → org selector
    navigate(from || "/org", { replace: true });
  }, [
    user, 
    isSuperadmin, 
    hasOrganization, 
    primaryOrg, 
    accounts, 
    from, 
    navigate,
    profileLoading,
    roleLoading,
    orgLoading,
    orgContextLoading,
    accountLoading
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { error } = await signIn(email, password);

      if (error) {
        toast.error(error.message);
        setIsLoading(false);
        return;
      }

      toast.success("Login realizado com sucesso!");
      
      // Safety timeout - redirect chain (profile → org → accounts) can take time
      timeoutRef.current = setTimeout(() => {
        setIsLoading(false);
        // Force navigate if redirect useEffect hasn't fired yet
        navigate("/org", { replace: true });
      }, 15000);
    } catch (err) {
      toast.error("Erro ao fazer login. Tente novamente.");
      setIsLoading(false);
    }
  };

  // Show "slow connection" message after 5s
  useEffect(() => {
    if (!isLoading) {
      setSlowConnection(false);
      return;
    }
    const timer = setTimeout(() => setSlowConnection(true), 5000);
    return () => clearTimeout(timer);
  }, [isLoading]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <AuthLayout
      title="Bem-vindo de volta"
      subtitle="Entre com sua conta para continuar"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="input-glow"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Senha</Label>
            <Link
              to="/forgot-password"
              className="text-sm text-primary hover:underline"
            >
              Esqueceu a senha?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="input-glow"
          />
        </div>

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Entrando...
            </>
          ) : (
            "Entrar"
          )}
        </Button>

        {isLoading && slowConnection && (
          <p className="text-sm text-muted-foreground text-center">
            A conexão está lenta. Aguarde um momento...
          </p>
        )}

        <p className="text-center text-sm text-muted-foreground">
          Não tem uma conta?{" "}
          <Link to="/signup" className="text-primary hover:underline">
            Criar conta
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
