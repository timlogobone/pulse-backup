import React from "react";
import { PublicLayout } from "@/components/layouts/PublicLayout";

export default function PrivacyPage() {
  return (
    <PublicLayout>
      <div className="section-container py-20">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Política de Privacidade</h1>
          
          <div className="prose prose-invert max-w-none space-y-6 text-muted-foreground">
            <p>
              Última atualização: {new Date().toLocaleDateString("pt-BR")}
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">1. Informações Coletadas</h2>
            <p>
              Coletamos informações que você nos fornece diretamente, como nome, e-mail e 
              dados do seu e-commerce para análise e relatórios.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">2. Uso das Informações</h2>
            <p>
              Utilizamos suas informações para fornecer, manter e melhorar nossos serviços, 
              além de enviar comunicações relevantes sobre o produto.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">3. Compartilhamento de Dados</h2>
            <p>
              Não vendemos ou compartilhamos suas informações pessoais com terceiros, 
              exceto quando necessário para fornecer nossos serviços ou quando exigido por lei.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">4. Segurança</h2>
            <p>
              Implementamos medidas de segurança técnicas e organizacionais para proteger 
              suas informações contra acesso não autorizado, alteração ou destruição.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">5. Seus Direitos</h2>
            <p>
              Você tem o direito de acessar, corrigir ou excluir suas informações pessoais. 
              Entre em contato conosco para exercer esses direitos.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">6. Contato</h2>
            <p>
              Para questões sobre privacidade, entre em contato pelo e-mail: 
              privacidade@growthcommerceos.com
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
