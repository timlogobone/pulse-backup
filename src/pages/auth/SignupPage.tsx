import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { AuthLayout } from "@/components/layouts/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export default function SignupPage() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const redirectParam = searchParams.get("redirect");
  const emailParam = searchParams.get("email");

  const [name, setName] = useState("");
  const [email, setEmail] = useState(emailParam || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { signUp } = useAuth();
  const navigate = useNavigate();

  // Extract invite token from redirect param if it's an invite URL
  const extractInviteToken = (redirect: string | null): string | null => {
    if (!redirect) return null;
    const match = redirect.match(/\/invite\/[^/]+\/([^/?]+)/);
    return match ? match[1] : null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error("As senhas não coincidem");
      return;
    }

    if (password.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres");
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await signUp(email, password, name);
      if (error) {
        toast.error(error.message);
        return;
      }
      
      toast.success("Conta criada com sucesso!");

      // If redirect contains an invite link, try to accept it inline
      const inviteToken = extractInviteToken(redirectParam);
      if (inviteToken) {
        try {
          // Small delay to let auth session settle
          await new Promise(r => setTimeout(r, 1500));
          
          const { data: result, error: acceptError } = await supabase
            .rpc('accept_invitation', { invite_token: inviteToken });

          const resultObj = result as Record<string, unknown> | null;
          if (!acceptError && resultObj?.success) {
            toast.success(`Convite aceito! Bem-vindo à ${resultObj.org_name}`);
            navigate("/org", { replace: true });
            return;
          }
        } catch {
          // If inline accept fails, fall through to redirect
        }
      }

      // Fallback: redirect normally
      if (redirectParam) {
        navigate(redirectParam);
      } else {
        navigate("/login");
      }
    } catch (err) {
      toast.error("Erro ao criar conta. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  // Build login link preserving redirect
  const loginLink = redirectParam 
    ? `/login?redirect=${encodeURIComponent(redirectParam)}`
    : "/login";

  return (
    <AuthLayout
      title="Criar sua conta"
      subtitle="Comece a controlar seu e-commerce hoje"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Nome completo</Label>
          <Input
            id="name"
            type="text"
            placeholder="Seu nome"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="input-glow"
          />
        </div>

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
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            type="password"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="input-glow"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirmar senha</Label>
          <Input
            id="confirmPassword"
            type="password"
            placeholder="Repita a senha"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="input-glow"
          />
        </div>

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Criando conta...
            </>
          ) : (
            "Criar conta"
          )}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Já tem uma conta?{" "}
          <Link to={loginLink} className="text-primary hover:underline">
            Entrar
          </Link>
        </p>

        <p className="text-center text-xs text-muted-foreground">
          Ao criar uma conta, você concorda com nossos{" "}
          <Link to="/terms" className="text-primary hover:underline">
            Termos de Uso
          </Link>{" "}
          e{" "}
          <Link to="/privacy" className="text-primary hover:underline">
            Política de Privacidade
          </Link>
          .
        </p>
      </form>
    </AuthLayout>
  );
}
