import React from "react";
import { Link } from "react-router-dom";
import { BarChart3 } from "lucide-react";

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex dark">
      {/* Left side - Form */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          <div className="mb-8">
            <Link to="/" className="flex items-center gap-2 mb-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
                <BarChart3 className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold">Growth Commerce OS</span>
            </Link>
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {subtitle && (
              <p className="mt-2 text-muted-foreground">{subtitle}</p>
            )}
          </div>
          {children}
        </div>
      </div>

      {/* Right side - Decorative */}
      <div className="hidden lg:flex flex-1 relative bg-gradient-to-br from-primary/20 via-background to-accent/10">
        <div className="absolute inset-0 bg-hero-pattern opacity-30" />
        <div className="relative z-10 flex flex-col items-center justify-center p-12 text-center">
          <div className="glass-card p-8 max-w-md animate-float">
            <div className="mb-6 flex justify-center">
              <div className="relative">
                <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                  <BarChart3 className="h-10 w-10 text-primary-foreground" />
                </div>
                <div className="absolute -inset-2 rounded-2xl bg-gradient-to-br from-primary to-accent opacity-20 blur-xl" />
              </div>
            </div>
            <h2 className="text-2xl font-bold mb-4">
              Controle total do seu e-commerce
            </h2>
            <p className="text-muted-foreground">
              Planejamento, pacing, forecast e insights inteligentes para 
              escalar suas vendas com previsibilidade.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-3 gap-4 text-center">
            <div className="glass-card p-4">
              <div className="text-2xl font-bold text-primary">+40%</div>
              <div className="text-xs text-muted-foreground">Previsibilidade</div>
            </div>
            <div className="glass-card p-4">
              <div className="text-2xl font-bold text-success">-25%</div>
              <div className="text-xs text-muted-foreground">Desperdício</div>
            </div>
            <div className="glass-card p-4">
              <div className="text-2xl font-bold text-accent">3x</div>
              <div className="text-xs text-muted-foreground">Mais insights</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
