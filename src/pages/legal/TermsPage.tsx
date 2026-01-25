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

            <h2 className="text-xl font-semibold text-foreground mt-8">2. Descrição do Serviço</h2>
            <p>
              O Growth Commerce OS é uma plataforma SaaS de gestão e análise para e-commerce que 
              integra dados de múltiplas fontes (Google Analytics, Google Ads, Meta Ads, plataformas 
              de e-commerce) para fornecer insights de performance e planejamento estratégico.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">3. Cadastro e Conta</h2>
            <p>
              Para utilizar o serviço, você deve criar uma conta fornecendo informações precisas 
              e atualizadas. Você é responsável por:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Manter a confidencialidade de suas credenciais de acesso</li>
              <li>Todas as atividades realizadas em sua conta</li>
              <li>Notificar imediatamente sobre uso não autorizado</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">4. Integrações com Terceiros</h2>
            <p>
              O serviço permite integração com plataformas de terceiros (Google, Meta, etc.). 
              Ao conectar essas integrações, você autoriza o Growth Commerce OS a:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Acessar dados de leitura das plataformas conectadas</li>
              <li>Armazenar tokens de acesso de forma segura e criptografada</li>
              <li>Sincronizar dados periodicamente para análise</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">5. Uso Aceitável</h2>
            <p>
              Você concorda em não utilizar o serviço para:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Violar leis ou regulamentações aplicáveis</li>
              <li>Acessar dados de outros usuários sem autorização</li>
              <li>Tentar comprometer a segurança da plataforma</li>
              <li>Revender ou redistribuir o serviço sem autorização</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">6. Propriedade Intelectual</h2>
            <p>
              Todo o conteúdo, funcionalidades, design e código do Growth Commerce OS são 
              propriedade exclusiva da empresa e protegidos por leis de direitos autorais 
              e propriedade intelectual.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">7. Limitação de Responsabilidade</h2>
            <p>
              O Growth Commerce OS é fornecido "como está". Não garantimos que o serviço será 
              ininterrupto, livre de erros ou que atenderá a todas as suas expectativas. 
              A precisão dos dados depende das integrações configuradas.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">8. Modificações do Serviço</h2>
            <p>
              Reservamo-nos o direito de modificar ou descontinuar o serviço, temporária ou 
              permanentemente, com ou sem aviso prévio. Notificaremos sobre mudanças significativas.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">9. Rescisão</h2>
            <p>
              Podemos suspender ou encerrar sua conta se você violar estes termos. Você pode 
              cancelar sua conta a qualquer momento. Após o cancelamento, seus dados serão 
              tratados conforme nossa Política de Privacidade.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">10. Alterações nos Termos</h2>
            <p>
              Podemos atualizar estes termos periodicamente. Notificaremos sobre alterações 
              significativas por e-mail ou aviso na plataforma. O uso continuado após as 
              alterações constitui aceitação dos novos termos.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">11. Contato</h2>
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
