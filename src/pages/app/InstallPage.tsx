import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, Smartphone, Share, Plus, Check, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function InstallPage() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installStatus, setInstallStatus] = useState<"idle" | "installing" | "installed">("idle");

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
      return;
    }

    // Detect platform
    const userAgent = navigator.userAgent.toLowerCase();
    setIsIOS(/ipad|iphone|ipod/.test(userAgent));
    setIsAndroid(/android/.test(userAgent));

    // Listen for install prompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    setInstallStatus("installing");
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      setInstallStatus("installed");
      setIsInstalled(true);
    } else {
      setInstallStatus("idle");
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4 flex items-center gap-4">
          <Link to="/" className="text-foreground/70 hover:text-foreground transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex items-center gap-3">
            <img 
              src="/pwa-icon-512.png" 
              alt="Growth Commerce OS" 
              className="h-8 w-8 rounded-lg"
            />
            <span className="font-semibold">Growth Commerce OS</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 container mx-auto px-4 py-8 max-w-lg">
        {isInstalled ? (
          <Card className="border-success/20 bg-success/5">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
                <Check className="h-8 w-8 text-success" />
              </div>
              <CardTitle className="text-success">App Instalado!</CardTitle>
              <CardDescription>
                O Growth Commerce OS já está instalado no seu dispositivo. 
                Acesse pela sua tela inicial.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link to="/app/orgs">
                <Button className="w-full">Continuar para o App</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Hero */}
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20">
                <img 
                  src="/pwa-icon-512.png" 
                  alt="Growth Commerce OS" 
                  className="h-12 w-12"
                />
              </div>
              <h1 className="text-2xl font-bold mb-2">Instale o App</h1>
              <p className="text-foreground/70">
                Acesse o Growth Commerce OS direto da sua tela inicial, 
                como um app nativo.
              </p>
            </div>

            {/* Benefits */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Por que instalar?</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { icon: Smartphone, text: "Acesso rápido pela tela inicial" },
                  { icon: Download, text: "Funciona offline" },
                  { icon: Check, text: "Experiência de app nativo" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <item.icon className="h-4 w-4 text-primary" />
                    </div>
                    <span className="text-sm">{item.text}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Install Instructions */}
            {isIOS ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <span className="text-lg">🍎</span> Como instalar no iPhone/iPad
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      1
                    </div>
                    <div>
                      <p className="font-medium">Toque no botão Compartilhar</p>
                      <p className="text-sm text-foreground/60 flex items-center gap-1 mt-1">
                        <Share className="h-4 w-4" /> na barra do Safari
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      2
                    </div>
                    <div>
                      <p className="font-medium">Selecione "Adicionar à Tela de Início"</p>
                      <p className="text-sm text-foreground/60 flex items-center gap-1 mt-1">
                        <Plus className="h-4 w-4" /> role para baixo se necessário
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      3
                    </div>
                    <div>
                      <p className="font-medium">Toque em "Adicionar"</p>
                      <p className="text-sm text-foreground/60 mt-1">
                        O app aparecerá na sua tela inicial
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : deferredPrompt ? (
              <Card>
                <CardContent className="pt-6">
                  <Button
                    onClick={handleInstall}
                    className="w-full h-12 text-base"
                    disabled={installStatus === "installing"}
                  >
                    {installStatus === "installing" ? (
                      <>Instalando...</>
                    ) : (
                      <>
                        <Download className="h-5 w-5 mr-2" />
                        Instalar Agora
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            ) : isAndroid ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <span className="text-lg">🤖</span> Como instalar no Android
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      1
                    </div>
                    <div>
                      <p className="font-medium">Abra o menu do Chrome</p>
                      <p className="text-sm text-foreground/60 mt-1">
                        Toque nos três pontos ⋮ no canto superior
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      2
                    </div>
                    <div>
                      <p className="font-medium">Selecione "Instalar app"</p>
                      <p className="text-sm text-foreground/60 mt-1">
                        Ou "Adicionar à tela inicial"
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      3
                    </div>
                    <div>
                      <p className="font-medium">Confirme a instalação</p>
                      <p className="text-sm text-foreground/60 mt-1">
                        O app aparecerá na sua tela inicial
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="pt-6 text-center text-foreground/60">
                  <p>
                    A instalação de PWA está disponível em navegadores Chrome (Android) 
                    e Safari (iOS).
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Skip link */}
            <div className="text-center">
              <Link 
                to="/app/orgs" 
                className="text-sm text-foreground/60 hover:text-foreground transition-colors"
              >
                Continuar sem instalar →
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
