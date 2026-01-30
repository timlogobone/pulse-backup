import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, LogOut, Mail, RefreshCw } from "lucide-react";

export default function PendingApprovalPage() {
  const { user, signOut, isLoading } = useAuth();
  const navigate = useNavigate();
  const [orgName, setOrgName] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const fetchPendingOrg = async () => {
      if (!user) return;

      const { data } = await supabase
        .from("organizations")
        .select("name, status")
        .eq("owner_auth_user_id", user.id)
        .eq("status", "pending")
        .maybeSingle();

      if (data) {
        setOrgName(data.name);
      }
    };

    fetchPendingOrg();
  }, [user]);

  const checkApproval = async () => {
    if (!user) return;
    
    setIsChecking(true);
    try {
      const { data } = await supabase
        .from("organizations")
        .select("status")
        .eq("owner_auth_user_id", user.id)
        .maybeSingle();

      if (data?.status === "active") {
        navigate("/org");
      }
    } finally {
      setIsChecking(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <RefreshCw className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background dark flex items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10">
            <Clock className="h-8 w-8 text-amber-500" />
          </div>
          <CardTitle className="text-2xl">Aguardando Aprovação</CardTitle>
          <CardDescription>
            {orgName ? (
              <>A organização <strong>{orgName}</strong> está em análise</>
            ) : (
              "Sua organização está em análise"
            )}
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          <div className="p-4 bg-muted/50 rounded-lg text-sm text-muted-foreground">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Mail className="h-4 w-4" />
              <span>Você receberá um e-mail quando aprovada</span>
            </div>
            <p>
              Nossa equipe está analisando sua solicitação. Isso geralmente leva até 24 horas.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Button 
              variant="outline" 
              onClick={checkApproval}
              disabled={isChecking}
            >
              {isChecking ? (
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Verificar status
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
