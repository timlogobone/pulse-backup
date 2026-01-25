import React from "react";
import { Link } from "react-router-dom";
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
              Coletamos informações que você nos fornece diretamente e dados obtidos através 
              de integrações autorizadas:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li><strong>Dados de Cadastro:</strong> Nome, e-mail, empresa</li>
              <li><strong>Dados de Integrações:</strong> Métricas de Google Analytics, Google Ads, Meta Ads e plataformas de e-commerce</li>
              <li><strong>Dados de Uso:</strong> Interações com a plataforma, preferências de configuração</li>
              <li><strong>Tokens de Acesso:</strong> Credenciais OAuth para integrações (armazenadas de forma criptografada)</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">2. Uso das Informações</h2>
            <p>
              Utilizamos suas informações para:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Fornecer, manter e melhorar nossos serviços de análise</li>
              <li>Gerar relatórios e insights de performance para seu e-commerce</li>
              <li>Sincronizar dados das plataformas integradas</li>
              <li>Enviar comunicações relevantes sobre o produto</li>
              <li>Garantir a segurança e prevenir fraudes</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">3. Integrações com Facebook/Meta</h2>
            <p>
              Quando você conecta sua conta do Meta Ads, coletamos:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>ID e nome das suas contas de anúncios</li>
              <li>Métricas de campanhas (investimento, alcance, conversões)</li>
              <li>Token de acesso para sincronização de dados</li>
            </ul>
            <p>
              Estes dados são utilizados exclusivamente para exibir relatórios de performance 
              na plataforma. Não compartilhamos esses dados com terceiros.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">4. Compartilhamento de Dados</h2>
            <p>
              Não vendemos ou compartilhamos suas informações pessoais com terceiros, 
              exceto quando:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Necessário para fornecer nossos serviços (provedores de infraestrutura)</li>
              <li>Exigido por lei ou ordem judicial</li>
              <li>Com seu consentimento explícito</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">5. Segurança</h2>
            <p>
              Implementamos medidas de segurança técnicas e organizacionais para proteger 
              suas informações:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Criptografia de dados em trânsito (HTTPS/TLS)</li>
              <li>Tokens OAuth armazenados de forma criptografada</li>
              <li>Controle de acesso baseado em funções (RBAC)</li>
              <li>Políticas de segurança em nível de linha (RLS)</li>
              <li>Auditorias regulares de segurança</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">6. Retenção de Dados</h2>
            <p>
              Mantemos seus dados enquanto sua conta estiver ativa. Após o encerramento 
              da conta ou solicitação de exclusão, os dados são removidos em até 30 dias, 
              exceto quando a retenção for exigida por lei.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">7. Seus Direitos</h2>
            <p>
              De acordo com a LGPD e regulamentações internacionais, você tem direito a:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li><strong>Acesso:</strong> Solicitar cópia dos seus dados pessoais</li>
              <li><strong>Correção:</strong> Atualizar informações incorretas</li>
              <li><strong>Exclusão:</strong> Solicitar remoção dos seus dados (veja nossa <Link to="/data-deletion" className="text-primary hover:underline">página de exclusão de dados</Link>)</li>
              <li><strong>Portabilidade:</strong> Receber seus dados em formato estruturado</li>
              <li><strong>Revogação:</strong> Revogar consentimentos a qualquer momento</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">8. Cookies e Tecnologias Similares</h2>
            <p>
              Utilizamos cookies essenciais para funcionamento da plataforma e cookies de 
              análise para melhorar a experiência do usuário. Você pode gerenciar preferências 
              de cookies nas configurações do seu navegador.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">9. Alterações nesta Política</h2>
            <p>
              Podemos atualizar esta política periodicamente. Notificaremos sobre mudanças 
              significativas por e-mail ou aviso na plataforma.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">10. Contato</h2>
            <p>
              Para questões sobre privacidade ou exercer seus direitos, entre em contato:
            </p>
            <ul className="list-none space-y-1 ml-4">
              <li><strong>E-mail:</strong> privacidade@growthcommerceos.com</li>
              <li><strong>Encarregado de Dados (DPO):</strong> dpo@growthcommerceos.com</li>
            </ul>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
