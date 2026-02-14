import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useOrg } from "@/contexts/OrgContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, LogOut, Mail, RefreshCw, UserPlus } from "lucide-react";
import { useEffect } from "react";

export default function CreateOrgPage() {
  const { user, isLoading: authLoading, hasOrganization, orgLoading, primaryOrg, signOut, refreshOrg } = useAuth();
  const { organizations, isLoading: orgContextLoading } = useOrg();
  const navigate = useNavigate();
  const [isChecking, setIsChecking] = React.useState(false);

  // Redirect if user already has an organization
  useEffect(() => {
    if (authLoading || orgLoading || orgContextLoading) return;
    
    if (hasOrganization === true || organizations.length > 0) {
      if (primaryOrg?.status === 'pending') {
        navigate("/onboarding/pending-approval", { replace: true });
      } else {
        navigate("/org", { replace: true });
      }
    }
  }, [authLoading, orgLoading, orgContextLoading, hasOrganization, organizations, primaryOrg, navigate]);

  const handleCheckStatus = async () => {
    setIsChecking(true);
    try {
      await refreshOrg();
    } finally {
      setIsChecking(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  if (authLoading || orgLoading || orgContextLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    navigate("/login");
    return null;
  }

  if (hasOrganization === true || organizations.length > 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background dark flex items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
            <UserPlus className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl">Aguardando Convite</CardTitle>
          <CardDescription>
            Você ainda não faz parte de nenhuma organização
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          <div className="p-4 bg-muted/50 rounded-lg text-sm text-muted-foreground space-y-3">
            <div className="flex items-center justify-center gap-2">
              <Mail className="h-4 w-4" />
              <span>Para acessar a plataforma, você precisa de um convite</span>
            </div>
            <p>
              Peça ao administrador da sua organização para enviar um convite para{" "}
              <strong>{user.email}</strong>. Quando receber o link, clique nele para aceitar e entrar automaticamente.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Button 
              variant="outline" 
              onClick={handleCheckStatus}
              disabled={isChecking}
            >
              {isChecking ? (
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Verificar novamente
            </Button>
            
            <Button 
              variant="ghost" 
              onClick={handleSignOut}
              className="text-muted-foreground"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sair da conta
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
