import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, CheckCircle, XCircle, Mail, Building2, User, Store } from "lucide-react";
import { toast } from "sonner";
import { ORG_ROLES, ACCOUNT_ROLES } from "@/lib/constants";

interface InviteInfo {
  valid: boolean;
  error?: string;
  email?: string;
  org_name?: string;
  org_id?: string;
  role?: string;
  inviter_name?: string;
  expires_at?: string;
  invite_scope?: string;
  target_account_name?: string;
}

export default function AcceptInvitePage() {
  const { token, slug } = useParams<{ token: string; slug?: string }>();
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAccepting, setIsAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [autoAcceptAttempted, setAutoAcceptAttempted] = useState(false);

  useEffect(() => {
    const fetchInviteInfo = async () => {
      if (!token) {
        setInviteInfo({ valid: false, error: "Token não fornecido" });
        setIsLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase.rpc("get_invitation_info", {
          invite_token: token,
        });

        if (error) throw error;
        setInviteInfo(data as unknown as InviteInfo);
      } catch (error) {
        console.error("Error fetching invite:", error);
        setInviteInfo({ valid: false, error: "Erro ao carregar convite" });
      } finally {
        setIsLoading(false);
      }
    };

    fetchInviteInfo();
  }, [token]);

  // Auto-accept when user is logged in and invite is valid
  useEffect(() => {
    if (
      !authLoading &&
      !isLoading &&
      user &&
      inviteInfo?.valid &&
      !accepted &&
      !isAccepting &&
      !autoAcceptAttempted &&
      token
    ) {
      setAutoAcceptAttempted(true);
      const doAccept = async () => {
        setIsAccepting(true);
        try {
          const { data, error } = await supabase.rpc("accept_invitation", { invite_token: token });
          if (error) throw error;
          const result = data as any;
          setAccepted(true);
          const successMessage = result.invite_scope === "account"
            ? `Você agora tem acesso à conta em ${inviteInfo?.org_name}!`
            : `Você agora faz parte de ${inviteInfo?.org_name}!`;
          toast.success(successMessage);
          setTimeout(() => navigate("/org"), 2000);
        } catch (error: any) {
          console.error("Error auto-accepting invite:", error);
          const msg = error.message || "";
          if (msg.includes("destinado a outro email") && inviteInfo?.email) {
            toast.error(
              `Este convite é exclusivo para ${inviteInfo.email}. Faça logout e entre com esse email para aceitar.`
            );
          } else if (msg.includes("já é membro")) {
            toast.info("Você já é membro desta organização.");
            setTimeout(() => navigate("/org"), 2000);
          } else {
            toast.error(msg || "Erro ao aceitar convite");
          }
        } finally {
          setIsAccepting(false);
        }
      };
      doAccept();
    }
  }, [authLoading, isLoading, user, inviteInfo, accepted, isAccepting, autoAcceptAttempted, token]);

  const handleAccept = async () => {
    if (!token) return;

    setIsAccepting(true);
    try {
      const { data, error } = await supabase.rpc("accept_invitation", {
        invite_token: token,
      });

      if (error) throw error;

      const result = data as any;
      setAccepted(true);
      
      const successMessage = result.invite_scope === "account" 
        ? `Você agora tem acesso à conta em ${inviteInfo?.org_name}!`
        : `Você agora faz parte de ${inviteInfo?.org_name}!`;
      
      toast.success(successMessage);
      
      // Redirect after a short delay
      setTimeout(() => {
        navigate("/org");
      }, 2000);
    } catch (error: any) {
      console.error("Error accepting invite:", error);
      const msg = error.message || "";
      if (msg.includes("destinado a outro email") && inviteInfo?.email) {
        toast.error(
          `Este convite é exclusivo para ${inviteInfo.email}. Faça logout e entre com esse email para aceitar.`
        );
      } else {
        toast.error(msg || "Erro ao aceitar convite");
      }
    } finally {
      setIsAccepting(false);
    }
  };

  if (isLoading || authLoading || (user && isAccepting && autoAcceptAttempted)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          {autoAcceptAttempted && <p className="text-sm text-muted-foreground">Aceitando convite...</p>}
        </div>
      </div>
    );
  }

  if (!inviteInfo?.valid) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <XCircle className="h-6 w-6 text-destructive" />
            </div>
            <CardTitle>Convite Inválido</CardTitle>
            <CardDescription>
              {inviteInfo?.error || "Este convite não é válido ou já foi utilizado."}
            </CardDescription>
          </CardHeader>
          <CardFooter className="justify-center">
            <Button asChild>
              <Link to="/login">Ir para Login</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (accepted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10">
              <CheckCircle className="h-6 w-6 text-green-500" />
            </div>
            <CardTitle>Convite Aceito!</CardTitle>
            <CardDescription>
              {inviteInfo.invite_scope === "account" 
                ? `Você agora tem acesso à conta. Redirecionando...`
                : `Você agora faz parte de ${inviteInfo.org_name}. Redirecionando...`
              }
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const isAccountInvite = inviteInfo.invite_scope === "account";
  const roleLabel = inviteInfo.role 
    ? isAccountInvite
      ? (ACCOUNT_ROLES as Record<string, { label: string }>)[inviteInfo.role]?.label || inviteInfo.role
      : (ORG_ROLES as Record<string, { label: string }>)[inviteInfo.role]?.label || inviteInfo.role
    : "Membro";

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            {isAccountInvite ? (
              <Store className="h-6 w-6 text-primary" />
            ) : (
              <Mail className="h-6 w-6 text-primary" />
            )}
          </div>
          <CardTitle>
            {isAccountInvite 
              ? `Convite para conta em ${inviteInfo.org_name}`
              : `Convite para ${inviteInfo.org_name}`
            }
          </CardTitle>
          <CardDescription>
            {inviteInfo.inviter_name 
              ? `${inviteInfo.inviter_name} convidou você para participar`
              : isAccountInvite 
                ? "Você foi convidado para acessar uma conta específica"
                : "Você foi convidado para participar desta organização"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border p-4 space-y-3">
            <div className="flex items-center gap-3">
              <Building2 className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Organização</p>
                <p className="font-medium">{inviteInfo.org_name}</p>
              </div>
            </div>
            
            {isAccountInvite && inviteInfo.target_account_name && (
              <div className="flex items-center gap-3">
                <Store className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Conta</p>
                  <p className="font-medium">{inviteInfo.target_account_name}</p>
                </div>
              </div>
            )}
            
            <div className="flex items-center gap-3">
              <User className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Sua função</p>
                <p className="font-medium">{roleLabel}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Email do convite</p>
                <p className="font-medium">{inviteInfo.email}</p>
              </div>
            </div>
          </div>

          {!user && (
            <div className="rounded-lg bg-muted p-4 text-center">
              <p className="text-sm text-muted-foreground mb-2">
                Você precisa estar logado para aceitar este convite.
              </p>
              <p className="text-xs text-muted-foreground">
                Use o email <strong>{inviteInfo.email}</strong> para entrar ou criar uma conta.
              </p>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          {user ? (
            <Button 
              onClick={handleAccept} 
              className="w-full" 
              disabled={isAccepting}
            >
              {isAccepting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Aceitando...
                </>
              ) : (
                "Aceitar Convite"
              )}
            </Button>
          ) : (
            <>
               <Button asChild className="w-full">
                <Link to={`/login?redirect=/invite/${slug ? `${slug}/` : ""}${token}`}>
                  Entrar para Aceitar
                </Link>
              </Button>
              <Button variant="outline" asChild className="w-full">
                <Link to={`/signup?redirect=/invite/${slug ? `${slug}/` : ""}${token}&email=${encodeURIComponent(inviteInfo.email || "")}`}>
                  Criar Conta
                </Link>
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
