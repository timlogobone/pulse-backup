import React from "react";
import { PublicLayout } from "@/components/layouts/PublicLayout";

export default function TermsPage() {
  return (
    <PublicLayout>
      <div className="section-container py-20">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Termos de Uso</h1>
          
          <div className="prose prose-invert max-w-none space-y-6 text-muted-foreground">
            <p>
              Última atualização: {new Date().toLocaleDateString("pt-BR")}
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">1. Aceitação dos Termos</h2>
            <p>
              Ao acessar e usar o Growth Commerce OS, você concorda em cumprir estes termos de uso. 
              Se você não concordar com qualquer parte destes termos, não poderá acessar o serviço.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">2. Uso do Serviço</h2>
            <p>
              O Growth Commerce OS é uma plataforma de gestão e análise para e-commerce. 
              Você é responsável por manter a confidencialidade de sua conta e senha.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">3. Propriedade Intelectual</h2>
            <p>
              Todo o conteúdo, funcionalidades e design do Growth Commerce OS são propriedade 
              exclusiva da empresa e protegidos por leis de direitos autorais.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">4. Limitação de Responsabilidade</h2>
            <p>
              O Growth Commerce OS é fornecido "como está". Não garantimos que o serviço será 
              ininterrupto ou livre de erros.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">5. Contato</h2>
            <p>
              Para dúvidas sobre estes termos, entre em contato pelo e-mail: 
              contato@growthcommerceos.com
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
