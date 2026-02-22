import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { CalendarIcon, ExternalLink, Info } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { IntegrationProvider, useIntegrations } from "@/hooks/useIntegrations";
import { useApp } from "@/contexts/AppContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ConnectOAuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  provider: IntegrationProvider;
}

const providerConfig: Record<IntegrationProvider, {
  name: string;
  description: string;
  icon: string;
  instructions: string[];
  oauthNote: string;
}> = {
  ga4: {
    name: "Google Analytics 4",
    description: "Importe sessões, funil de conversão e receita atribuída por canal",
    icon: "📊",
    instructions: [
      "Você será redirecionado para fazer login com sua conta Google",
      "Autorize o acesso de leitura ao Google Analytics",
      "Selecione a propriedade GA4 da sua loja",
    ],
    oauthNote: "Utilizamos OAuth 2.0 para conexão segura. Nunca armazenamos sua senha.",
  },
  google_ads: {
    name: "Google Ads",
    description: "Importe dados de investimento (spend) das suas campanhas",
    icon: "🎯",
    instructions: [
      "Você será redirecionado para fazer login com sua conta Google",
      "Autorize o acesso de leitura ao Google Ads",
      "Confirme a conta de anúncios correta",
    ],
    oauthNote: "Utilizamos OAuth 2.0 para conexão segura. Apenas leitura de dados.",
  },
  meta_ads: {
    name: "Meta Ads",
    description: "Importe dados de investimento e conversões do Facebook/Instagram",
    icon: "📱",
    instructions: [
      "Você será redirecionado para fazer login no Facebook",
      "Autorize o acesso de leitura ao Gerenciador de Anúncios",
      "Selecione a conta de anúncios da sua loja",
    ],
    oauthNote: "Utilizamos Facebook Login para conexão segura. Apenas leitura de dados.",
  },
  wbuy: {
    name: "Wbuy",
    description: "Importe pedidos, receita e métricas de vendas da sua loja",
    icon: "🛒",
    instructions: [
      "Informe seu usuário e senha da API Wbuy",
      "Configure a data inicial de sincronização",
      "Escolha as métricas a serem importadas",
    ],
    oauthNote: "Suas credenciais são armazenadas de forma segura e criptografada.",
  },
  magazord: {
    name: "Magazord",
    description: "Importe pedidos, receita e métricas de vendas da sua loja Magazord",
    icon: "🏪",
    instructions: [
      "Informe seu usuário e senha da API Magazord",
      "Configure a URL da loja e a data inicial de sincronização",
      "Escolha as métricas a serem importadas",
    ],
    oauthNote: "Suas credenciais são armazenadas de forma segura e criptografada.",
  },
  bagy: {
    name: "Bagy",
    description: "Importe pedidos, receita e métricas de vendas da sua loja Bagy",
    icon: "🛍️",
    instructions: [
      "Informe seu token Bearer da API Bagy",
      "Configure a data inicial de sincronização",
      "Escolha as métricas a serem importadas",
    ],
    oauthNote: "Seu token é armazenado de forma segura e criptografada.",
  },
};

export function ConnectOAuthDialog({ 
  open, 
  onOpenChange, 
  provider 
}: ConnectOAuthDialogProps) {
  const { upsertIntegration } = useIntegrations();
  const { currentAccount } = useApp();
  const config = providerConfig[provider];
  const [syncFromDate, setSyncFromDate] = useState<Date | undefined>(
    new Date(new Date().setMonth(new Date().getMonth() - 3)) // Default: 3 months ago
  );
  const [isConnecting, setIsConnecting] = useState(false);

  const handleConnect = async () => {
    if (!currentAccount?.id) {
      toast.error("Nenhuma conta selecionada");
      return;
    }

    setIsConnecting(true);
    
    try {
      // Save initial integration record with pending status and sync_from_date
      await upsertIntegration.mutateAsync({
        provider,
        status: "pending",
        sync_from_date: syncFromDate?.toISOString().split("T")[0] || null,
      });

      // For Google providers, start Google OAuth flow
      if (provider === "ga4" || provider === "google_ads") {
        const { data, error } = await supabase.functions.invoke("google-oauth-start", {
          body: {
            account_id: currentAccount.id,
            provider,
            redirect_origin: window.location.origin,
          },
        });

        if (error) {
          throw new Error(error.message || "Erro ao iniciar OAuth");
        }

        if (data?.url) {
          // Redirect to Google OAuth
          window.location.href = data.url;
          return;
        }
      } else if (provider === "meta_ads") {
        // For Meta, start Facebook OAuth flow
        const { data, error } = await supabase.functions.invoke("meta-oauth-start", {
          body: {
            account_id: currentAccount.id,
            redirect_origin: window.location.origin,
          },
        });

        if (error) {
          throw new Error(error.message || "Erro ao iniciar OAuth do Facebook");
        }

        if (data?.url) {
          // Redirect to Facebook OAuth
          window.location.href = data.url;
          return;
        }
      }
    } catch (error) {
      console.error("Connect error:", error);
      toast.error("Erro ao conectar. Tente novamente.");
      setIsConnecting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-2xl">{config.icon}</span>
            Conectar {config.name}
          </DialogTitle>
          <DialogDescription>
            {config.description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="space-y-2">
            <h4 className="font-medium text-sm">Como funciona:</h4>
            <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
              {config.instructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="space-y-2">
            <Label>Puxar dados desde</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !syncFromDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {syncFromDate 
                    ? format(syncFromDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
                    : "Selecione uma data"
                  }
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={syncFromDate}
                  onSelect={setSyncFromDate}
                  disabled={(date) => date > new Date()}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <p className="text-xs text-muted-foreground">
              Os dados históricos serão importados a partir desta data
            </p>
          </div>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription className="text-xs">
              {config.oauthNote}
            </AlertDescription>
          </Alert>
        </div>

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleConnect} disabled={isConnecting}>
            {isConnecting ? "Conectando..." : (
              <>
                <ExternalLink className="h-4 w-4 mr-2" />
                Conectar com {provider === "meta_ads" ? "Facebook" : "Google"}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
