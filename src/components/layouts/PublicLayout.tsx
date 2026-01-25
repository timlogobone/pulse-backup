import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BarChart3 } from "lucide-react";

interface PublicLayoutProps {
  children: React.ReactNode;
  showNav?: boolean;
}

export function PublicLayout({ children, showNav = true }: PublicLayoutProps) {
  const location = useLocation();
  const isLandingPage = location.pathname === "/";

  return (
    <div className="min-h-screen bg-background dark">
      {showNav && (
        <header className="fixed top-0 left-0 right-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
          <nav className="section-container flex h-16 items-center justify-between">
            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
                <BarChart3 className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="text-lg font-bold">Growth Commerce OS</span>
            </Link>

            <div className="flex items-center gap-4">
              {isLandingPage && (
                <>
                  <a href="#funcionalidades" className="text-sm text-foreground/70 hover:text-foreground transition-colors">
                    Funcionalidades
                  </a>
                  <a href="#como-funciona" className="text-sm text-foreground/70 hover:text-foreground transition-colors">
                    Como funciona
                  </a>
                </>
              )}
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Entrar
                </Button>
              </Link>
              <Link to="/signup">
                <Button size="sm">Criar conta</Button>
              </Link>
            </div>
          </nav>
        </header>
      )}

      <main className={showNav ? "pt-16" : ""}>{children}</main>

      <footer className="border-t border-border/50 bg-card/50 py-12">
        <div className="section-container">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
                <BarChart3 className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-semibold">Growth Commerce OS</span>
            </div>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <Link to="/terms" className="hover:text-foreground transition-colors">
                Termos de Uso
              </Link>
              <Link to="/privacy" className="hover:text-foreground transition-colors">
                Privacidade
              </Link>
              <Link to="/data-deletion" className="hover:text-foreground transition-colors">
                Exclusão de Dados
              </Link>
            </div>
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} Growth Commerce OS. Todos os direitos reservados.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
