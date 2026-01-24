import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { ShieldX, ArrowRight, Mail } from "lucide-react";

export default function BlockedPage() {
  const { user, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <div className="min-h-screen bg-background dark flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="flex justify-center">
          <div className="h-24 w-24 rounded-full bg-destructive/20 flex items-center justify-center">
            <ShieldX className="h-12 w-12 text-destructive" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Conta bloqueada</h1>
          <p className="text-muted-foreground">
            Sua conta foi bloqueada. Se você acredita que isso foi um erro,
            entre em contato com nosso suporte.
          </p>
        </div>

        <div className="glass-card p-6 text-left space-y-4">
          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-primary mt-0.5" />
            <div>
              <p className="font-medium">Precisa de ajuda?</p>
              <p className="text-sm text-muted-foreground">
                Entre em contato pelo e-mail{" "}
                <a
                  href="mailto:suporte@growthcommerceos.com"
                  className="text-primary hover:underline"
                >
                  suporte@growthcommerceos.com
                </a>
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
