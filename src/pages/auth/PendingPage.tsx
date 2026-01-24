import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Clock, Mail, ArrowRight } from "lucide-react";
import { toast } from "sonner";

export default function PendingPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    toast.success("Você saiu da conta");
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background dark flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="flex justify-center">
          <div className="relative">
            <div className="h-24 w-24 rounded-full bg-warning/20 flex items-center justify-center animate-pulse">
              <Clock className="h-12 w-12 text-warning" />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Aguardando aprovação</h1>
          <p className="text-muted-foreground">
            Sua conta foi criada com sucesso! Estamos analisando seu cadastro
            e em breve você terá acesso ao Growth Commerce OS.
          </p>
        </div>

        <div className="glass-card p-6 text-left space-y-4">
          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-primary mt-0.5" />
            <div>
              <p className="font-medium">Fique de olho no seu e-mail</p>
              <p className="text-sm text-muted-foreground">
                Você receberá uma notificação em <strong>{user?.email}</strong> assim
                que sua conta for aprovada.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Link to="/">
            <Button variant="outline" className="w-full">
              <ArrowRight className="h-4 w-4 mr-2 rotate-180" />
              Voltar para o site
            </Button>
          </Link>
          <Button variant="ghost" onClick={handleSignOut} className="text-muted-foreground">
            Sair da conta
          </Button>
        </div>
      </div>
    </div>
  );
}
