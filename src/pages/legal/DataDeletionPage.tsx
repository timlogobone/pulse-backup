import React from "react";
import { PublicLayout } from "@/components/layouts/PublicLayout";

export default function DataDeletionPage() {
  return (
    <PublicLayout>
      <div className="section-container py-20">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Exclusão de Dados do Usuário</h1>
          
          <div className="prose prose-invert max-w-none space-y-6 text-muted-foreground">
            <p>
              Última atualização: {new Date().toLocaleDateString("pt-BR")}
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">Seu Direito à Exclusão de Dados</h2>
            <p>
              De acordo com a Lei Geral de Proteção de Dados (LGPD) e outras regulamentações 
              internacionais de privacidade, você tem o direito de solicitar a exclusão completa 
              dos seus dados pessoais armazenados em nossa plataforma.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">Como Solicitar a Exclusão</h2>
            <p>
              Para solicitar a exclusão dos seus dados, você pode:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Enviar um e-mail para <strong>privacidade@growthcommerceos.com</strong> com o assunto "Solicitação de Exclusão de Dados"</li>
              <li>Incluir no e-mail: seu nome completo, e-mail cadastrado na plataforma e uma breve descrição do pedido</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">Dados que Serão Excluídos</h2>
            <p>
              Após a confirmação da sua solicitação, os seguintes dados serão permanentemente removidos:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Informações de perfil (nome, e-mail, avatar)</li>
              <li>Dados de integrações com plataformas terceiras (Google Analytics, Google Ads, Meta Ads)</li>
              <li>Métricas e dados de performance do seu e-commerce</li>
              <li>Histórico de sincronizações e logs</li>
              <li>Cenários de projeção e planejamentos salvos</li>
              <li>Tarefas e insights gerados pela plataforma</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">Prazo para Exclusão</h2>
            <p>
              Após recebermos sua solicitação, processaremos a exclusão em até <strong>30 dias úteis</strong>. 
              Você receberá uma confirmação por e-mail quando o processo for concluído.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">Dados Retidos por Obrigação Legal</h2>
            <p>
              Alguns dados podem ser retidos por períodos específicos devido a obrigações legais, 
              fiscais ou regulatórias. Nestes casos, os dados serão mantidos de forma segura e 
              acessíveis apenas para fins de compliance, sendo excluídos após o período legal exigido.
            </p>

            <h2 className="text-xl font-semibold text-foreground mt-8">Exclusão via Facebook/Meta</h2>
            <p>
              Se você conectou sua conta do Meta Ads (Facebook/Instagram), também pode solicitar 
              a remoção dos dados através das configurações de privacidade do Facebook:
            </p>
            <ol className="list-decimal list-inside space-y-2 ml-4">
              <li>Acesse as <a href="https://www.facebook.com/settings?tab=applications" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Configurações de Apps do Facebook</a></li>
              <li>Localize "Growth Commerce OS" na lista de aplicativos</li>
              <li>Clique em "Remover" para revogar o acesso e solicitar exclusão de dados</li>
            </ol>

            <h2 className="text-xl font-semibold text-foreground mt-8">Consequências da Exclusão</h2>
            <p>
              Após a exclusão dos seus dados:
            </p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Sua conta será desativada permanentemente</li>
              <li>Você não terá mais acesso aos dashboards e relatórios</li>
              <li>Todos os dados históricos serão irrecuperáveis</li>
              <li>Integrações com plataformas terceiras serão desconectadas</li>
            </ul>

            <h2 className="text-xl font-semibold text-foreground mt-8">Contato</h2>
            <p>
              Para dúvidas sobre exclusão de dados ou qualquer questão de privacidade, 
              entre em contato:
            </p>
            <ul className="list-none space-y-1 ml-4">
              <li><strong>E-mail:</strong> privacidade@growthcommerceos.com</li>
              <li><strong>Assunto:</strong> Solicitação de Exclusão de Dados</li>
            </ul>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
