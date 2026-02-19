import React from "react";
import { Link } from "react-router-dom";
import { PublicLayout } from "@/components/layouts/PublicLayout";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle,
  LineChart,
  Target,
  TrendingUp,
  Zap,
  ChevronRight,
  Play,
} from "lucide-react";

const features = [
  {
    icon: Target,
    title: "Planejamento Anual",
    description:
      "Defina metas mensais de faturamento e investimento com drivers de performance configuráveis.",
  },
  {
    icon: Calendar,
    title: "Controle Diário",
    description:
      "Acompanhe receita, investimento, sessões e pedidos dia a dia com métricas derivadas automaticamente.",
  },
  {
    icon: BarChart3,
    title: "Pacing Mensal",
    description:
      "Visualize o ritmo por semana fixa (W1-W4) com projeções e gaps em tempo real.",
  },
  {
    icon: TrendingUp,
    title: "Forecast Inteligente",
    description:
      "Modelo de distribuição semanal baseado no histórico real do seu e-commerce.",
  },
  {
    icon: LineChart,
    title: "Simulador de Projeções",
    description:
      "Simule cenários alterando CPS, conversão, ticket e aprovação para prever resultados.",
  },
  {
    icon: Zap,
    title: "Insights com IA",
    description:
      "Diagnósticos automáticos de risco, oportunidades e ações priorizadas por impacto (ICE).",
  },
];

const steps = [
  {
    number: "01",
    title: "Configure suas metas",
    description: "Defina drivers e metas mensais de faturamento e investimento.",
  },
  {
    number: "02",
    title: "Registre os dados diários",
    description: "Insira receita, investimento e pedidos manualmente ou via integração.",
  },
  {
    number: "03",
    title: "Acompanhe o pacing",
    description: "Visualize se está no ritmo certo para bater a meta do mês.",
  },
  {
    number: "04",
    title: "Tome decisões com IA",
    description: "Receba insights e ações priorizadas para otimizar resultados.",
  },
];

export default function LandingPage() {
  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center overflow-hidden">
        <div className="absolute inset-0 bg-hero-pattern opacity-20" />
        <div className="absolute inset-0 bg-gradient-to-b from-background via-background/90 to-background" />
        
        {/* Floating elements */}
        <div className="absolute top-1/4 right-1/4 w-64 h-64 bg-primary/20 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl animate-float" style={{ animationDelay: "2s" }} />

        <div className="section-container relative z-10 py-20">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium">
              <Zap className="h-4 w-4" />
              <span>Controle total do seu e-commerce</span>
            </div>

            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight text-white">
              <span className="text-gradient">Pulse OS</span> — Escale suas vendas com{" "}
              previsibilidade
            </h1>

            <p className="text-xl md:text-2xl text-foreground/70 max-w-2xl mx-auto">
              Planejamento, pacing mensal, forecast e insights inteligentes 
              em uma única plataforma para gestores de e-commerce.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Link to="/signup">
                <button className="btn-hero flex items-center gap-2 text-primary-foreground">
                  Começar gratuitamente
                  <ArrowRight className="h-5 w-5" />
                </button>
              </Link>
              <button className="btn-hero-outline flex items-center gap-2">
                <Play className="h-5 w-5" />
                Ver demonstração
              </button>
            </div>

            <div className="flex items-center justify-center gap-8 pt-8 text-sm text-foreground/70">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-success" />
                <span>Sem cartão de crédito</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-success" />
                <span>Setup em 5 minutos</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-success" />
                <span>Suporte incluso</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem Section */}
      <section className="py-20 border-t border-border/50">
        <div className="section-container">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <h2 className="text-3xl md:text-4xl font-bold">
              Você está voando às cegas?
            </h2>
            <p className="text-lg text-muted-foreground">
              A maioria dos gestores de e-commerce só descobre que não vai bater a meta 
              quando já é tarde demais. Planilhas desatualizadas, dados espalhados e 
              falta de visibilidade sobre o ritmo real de vendas custam caro.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 mt-12">
            <div className="glass-card-hover p-6 text-center">
              <div className="text-4xl font-bold text-destructive mb-2">67%</div>
              <p className="text-muted-foreground">
                dos e-commerces não batem a meta mensal por falta de acompanhamento
              </p>
            </div>
            <div className="glass-card-hover p-6 text-center">
              <div className="text-4xl font-bold text-warning mb-2">5h+</div>
              <p className="text-muted-foreground">
                por semana gastas atualizando planilhas e cruzando dados
              </p>
            </div>
            <div className="glass-card-hover p-6 text-center">
              <div className="text-4xl font-bold text-primary mb-2">23%</div>
              <p className="text-muted-foreground">
                do orçamento de mídia é desperdiçado sem pacing adequado
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="funcionalidades" className="py-20 bg-card/30">
        <div className="section-container">
          <div className="max-w-3xl mx-auto text-center space-y-4 mb-16">
            <h2 className="text-3xl md:text-4xl font-bold">
              Tudo que você precisa para{" "}
              <span className="text-gradient">controlar seu crescimento</span>
            </h2>
            <p className="text-lg text-muted-foreground">
              Módulos integrados que trabalham juntos para dar visibilidade total 
              sobre performance e próximos passos.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div
                  key={index}
                  className="glass-card-hover p-6 space-y-4"
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">{feature.title}</h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="como-funciona" className="py-20">
        <div className="section-container">
          <div className="max-w-3xl mx-auto text-center space-y-4 mb-16">
            <h2 className="text-3xl md:text-4xl font-bold">
              Como funciona
            </h2>
            <p className="text-lg text-muted-foreground">
              Em 4 passos simples você terá controle total do seu e-commerce.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((step, index) => (
              <div key={index} className="relative">
                <div className="space-y-4">
                  <div className="text-5xl font-bold text-primary/20">
                    {step.number}
                  </div>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="text-muted-foreground">{step.description}</p>
                </div>
                {index < steps.length - 1 && (
                  <div className="hidden lg:block absolute top-8 right-0 translate-x-1/2">
                    <ChevronRight className="h-6 w-6 text-muted-foreground/30" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing placeholder */}
      <section id="planos" className="py-20 bg-card/30">
        <div className="section-container">
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-warning/10 border border-warning/20 text-warning text-sm font-medium">
              <Zap className="h-4 w-4" />
              <span>Em breve</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">
              Planos para cada fase do seu negócio
            </h2>
            <p className="text-lg text-muted-foreground">
              Estamos preparando planos flexíveis para e-commerces de todos os tamanhos. 
              Cadastre-se agora para ter acesso antecipado e condições especiais.
            </p>
            <div className="pt-4">
              <Link to="/signup">
                <Button size="lg">
                  Garantir acesso antecipado
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="section-container">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/20 via-background to-accent/10 p-8 md:p-16 text-center">
            <div className="absolute inset-0 bg-hero-pattern opacity-10" />
            <div className="relative z-10 max-w-2xl mx-auto space-y-6">
              <h2 className="text-3xl md:text-4xl font-bold">
                Pronto para ter controle total?
              </h2>
              <p className="text-lg text-muted-foreground">
                Junte-se a gestores de e-commerce que estão escalando com previsibilidade.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link to="/signup">
                  <button className="btn-hero flex items-center gap-2 text-primary-foreground">
                    Criar conta gratuita
                    <ArrowRight className="h-5 w-5" />
                  </button>
                </Link>
                <Link to="/login">
                  <Button variant="outline" size="lg">
                    Já tenho conta
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
