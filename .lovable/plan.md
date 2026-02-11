
Objetivo
- Adicionar uma nova integração de e-commerce “Magazord” como uma fonte alternativa à Wbuy, sem alterar a lógica/fluxo da integração Wbuy já existente.
- Reaproveitar a infraestrutura atual de integrações (tabela account_integrations, fila sync_queue, logs sync_logs e os “backend functions” de sync) para manter consistência e reduzir risco.

Contexto técnico relevante (do que eu já vi no projeto)
- A tela de integrações (IntegrationsPage) renderiza “cards” por provider e abre dialogs de configuração (WbuyConfigDialog) ou OAuth (ConnectOAuthDialog).
- O fluxo de “primeira sincronização” é via sync-cron-universal (modo backfill), que cria jobs na sync_queue. O process-sync-queue executa esses jobs chamando o sync de cada provider.
- A API do Magazord declara CORS restrito (same-origin), então não pode ser consumida diretamente do frontend. Precisamos obrigatoriamente chamar do backend (as functions do Lovable Cloud) e só retornar resultados agregados / salvar no banco.
- Você confirmou os endpoints que serão usados:  
  /v2/site/pedido  
  /v2/site/pedido/{codigo}  
  /v2/site/produto  
  /v2/site/categoria  
  /v2/site/pessoa  
  /v2/site/cupomDesconto  
  /v1/listEstoque  
  /v2/site/frontend/produto/{loja_id}  
  /v2/site/loja  
  /v2/site/frontend/produto/

Escopo pro “MVP” (primeira versão funcionando e útil)
1) Sincronizar Vendas/Pedidos (principal)
- Puxar pedidos por período usando /v2/site/pedido (paginado).
- Para cada pedido, salvar:
  - Um registro em ecommerce_orders (para auditoria e features de clientes/produtos, onde aplicável)
  - Agregações diárias em kpi_daily (para alimentar os dashboards de receita/pedidos com performance)
- Isso já coloca a Magazord em paridade funcional com o que a Wbuy oferece para o core do produto (receita, pedidos, histórico).

2) Demais endpoints (produtos/categorias/pessoas/cupom/estoque)
- Ficam como “Fase 2” após MVP, porque:
  - Nem todos os módulos do app dependem de catálogo completo, e muitos insights podem ser derivados dos próprios pedidos
  - Evita atrasar a entrega do “conectar + puxar vendas”
- Ainda assim, a arquitetura já vai ser montada para permitir adicionar esses pulls sem quebrar nada.

Plano de implementação (sem mexer na integração Wbuy)

A) Frontend: adicionar provider “magazord” sem quebrar o que existe
1) Tipos e hook de integrações
- Atualizar o union type IntegrationProvider em src/hooks/useIntegrations.ts para incluir "magazord".
- Estender IntegrationSettings para suportar as configs do Magazord sem conflitar com Wbuy:
  - store_url / base_url (ex: https://sualoja.magazord.com.br/api)
  - loja_id (opcional, se o endpoint de pedido exigir ou para uso em endpoints frontend/produto)
  - revenue_source (“total” | “products”) igual Wbuy (para manter consistência)
  - orders_source (“paid” | “invoiced”) ou equivalente baseado em “situações do pedido” do Magazord
- Reusar o mesmo upsertIntegration e startFirstSync; não será necessário criar um fluxo novo.

2) UI: novo card no IntegrationsPage
- Em src/pages/app/IntegrationsPage.tsx:
  - Adicionar um IntegrationCard “Magazord” (novo ícone e descrição).
  - Fluxo de conexão: igual Wbuy, não OAuth:
    - onConnect abre config dialog
    - onConfigure abre config dialog
    - onSync chama triggerSync.mutate({ provider: "magazord" })
    - onStartFirstSync chama startFirstSync.mutate("magazord")
    - onForceBackfill chama forceFullBackfill.mutate("magazord")
- Importante: não mudar nada nos cards existentes; só adicionar o novo.

3) UI: MagazordConfigDialog (novo, independente)
- Criar um novo componente: src/components/integrations/MagazordConfigDialog.tsx
- Campos do formulário:
  - URL da loja (base URL da API) — obrigatório
  - Usuário da API — obrigatório
  - Senha da API — obrigatório (com “mostrar/ocultar”)
  - “Sincronizar desde” (data inicial)
  - Preferências:
    - Fonte de Receita (Total vs Produtos)
    - Fonte de Pedidos (Pagos vs Faturados/Nota Fiscal emitida)
    - Dias do Sync incremental (1/3/5/7)
    - Frequência de atualização automática (15/30/60/0)
- Ao salvar:
  - upsertIntegration(provider:"magazord", status:"connected", credentials:{api_user, api_password}, settings:{store_url, loja_id, revenue_source, orders_source}, sync_from_date, incremental_sync_days, auto_sync_frequency)
  - Exibir toast e fechar dialog.

B) Backend: criar “sync-magazord” (novo, sem tocar sync-wbuy)
4) Nova backend function: supabase/functions/sync-magazord/index.ts
- Autenticação:
  - Manter o mesmo padrão já usado: aceitar chamadas internas (service role) e chamadas do usuário (JWT), validando o JWT quando não for service role.
- Fonte de credenciais:
  - Ler account_integrations onde provider="magazord" e account_id recebido.
  - Usar BasicAuth nas chamadas HTTP para o Magazord (Authorization: Basic base64(user:pass)).
- Normalização de base_url:
  - Aceitar store_url informado e normalizar para não duplicar “/api/” ou “/”.
- Fetch de pedidos:
  - GET /v2/site/pedido com paginação (page/limit) e filtros de período (date_from/date_to).
  - Como o OpenAPI que vimos não traz o detalhamento do /v2/site/pedido, vamos implementar de forma “tolerante”:
    - Parametrizar os filtros de data com nomes comuns (ex.: dateFrom/dateTo, dataInicio/dataFim, data_inicial/data_final, etc.)
    - Se o endpoint não aceitar filtro e retornar amplo, aplicar filtro no servidor (filtrar por data do pedido) e limitar a janela por segurança (para não puxar “tudo” por engano).
  - Implementar retry com backoff para 429/5xx (similar ao que já existe no sync-wbuy), e logs claros.

- Mapeamento de campos (mínimo necessário)
  - external_id: código do pedido (codigo / id / codigoPedido)
  - order_number: número do pedido (se existir)
  - order_date: data/hora do pedido (ISO)
  - status/status_raw: baseado na situação do pedido (código + descrição quando houver)
  - total/subtotal/shipping/discount: conforme payload
  - customer_name/customer_email: conforme payload
  - raw_data: salvar JSON bruto para auditoria (cuidado para não usar raw_data em agregações pesadas no app, como já é prática)

- Regra de “pedido pago” e “faturado”
  - Usar as “Situações do pedido” do Magazord:
    - “Pago” (orders_paid): incluir códigos “Aprovado”, “Aprovado e Integrado”, “Nota Fiscal Emitida”, “Transporte”, “Entregue” etc. (a lista exata será definida no código com base nos códigos do Magazord)
    - “Faturado” (orders_invoiced): pelo menos “Nota Fiscal Emitida” e posteriores
  - Expor uma configuração orders_source para escolher o que entra como “orders_paid” no KPI diário (igual ao padrão que já existe na Wbuy).

- Agregação diária (kpi_daily)
  - Para cada dia:
    - revenue (padrão do app): receita do conjunto “pago” (ou conforme orders_source)
    - revenue_products (se disponível no payload; se não, calcular como total - shipping quando possível)
    - shipping_cost, discount_amount
    - orders_paid, orders_invoiced
    - opcional MVP: products_count e orders_with_coupon se o payload do pedido trouxer itens e cupom de forma direta (se não trouxer, fica para fase 2)

- Persistência
  - Upsert em kpi_daily por (account_id, date).
  - Upsert em ecommerce_orders por (account_id, provider, external_id) com provider="magazord".

- Status/Progresso
  - Atualizar account_integrations.status para “syncing” durante a execução e “connected” ao final.
  - Preencher sync_progress para aparecer no IntegrationCard.
  - Inserir linha em sync_logs ao final (success/error), incluindo date_range e duration.

C) Infra de fila: habilitar Magazord na mesma arquitetura (mudanças pequenas e isoladas)
5) Atualizar o “roteamento de providers” no processador de fila
- Em supabase/functions/process-sync-queue/index.ts:
  - Adicionar provider "magazord" -> function "sync-magazord"
- Sem mexer nos demais providers.

6) Atualizar o sync-cron-universal para reconhecer Magazord
- Em supabase/functions/sync-cron-universal/index.ts:
  - getSyncFunctionUrl: adicionar "magazord": "sync-magazord"
  - getChunkSizeByProvider: definir chunk size padrão para Magazord (ex.: 30 dias para reduzir quantidade de jobs; ajustar depois se a API tiver limites menores)

D) Validação / Teste
7) Checklist de teste end-to-end (obrigatório)
- No app:
  - Abrir Integrações → configurar Magazord → salvar.
  - Clicar “Iniciar Primeira Sincronização”.
  - Acompanhar “Fila de Sync” e “Histórico”.
  - Verificar se KPIs (Overview/Daily/Orders) aparecem sem timeout.
- No backend (observabilidade):
  - Conferir logs do sync-magazord para:
    - paginação funcionando
    - filtros de período aplicados
    - status paid/invoiced coerentes
  - Confirmar que ecommerce_orders.provider = "magazord" e kpi_daily foi preenchida.

E) Fase 2 (após MVP estável)
8) Expandir para endpoints adicionais (sem alterar MVP)
- Produtos/Categorias:
  - Usar /v2/site/produto, /v2/site/categoria e /v2/site/frontend/produto/{loja_id} para enriquecer nomes/categorias e permitir análises mais completas.
- Pessoas:
  - /v2/site/pessoa para enriquecer cadastro e eventualmente melhorar matching de clientes.
- Cupom:
  - /v2/site/cupomDesconto para reconciliar “orders_with_coupon” com dados do catálogo de cupons (se necessário).
- Estoque:
  - /v1/listEstoque para módulos/insights futuros (estoque vs vendas).

Riscos e como vamos mitigar
- Parametrização de data no /v2/site/pedido: o OpenAPI que vimos não traz o detalhe do endpoint, então a primeira implementação será tolerante e observável (logs + fallback), e ajustaremos rapidamente com base na resposta real do endpoint no primeiro teste com credenciais reais.
- Performance: vamos manter a prática do projeto de não usar raw_data em agregações; as métricas virão de kpi_daily.
- Segurança: credenciais ficarão no backend e nunca serão chamadas do frontend direto (até porque o Magazord bloqueia via CORS). O app só chama nossas functions.

O que eu preciso de você (para fechar 100% antes de codar)
- A URL base correta da API do cliente (exemplo real): ela é “https://<dominio>/api” ou “https://<dominio>/api/”?
- O endpoint /v2/site/pedido aceita filtro por período? Se souber os nomes dos parâmetros (ex.: dataInicio/dataFim), melhor ainda. Se não souber, a gente descobre no teste.

Entregáveis (o que vai aparecer pronto no app)
- Um novo card “Magazord” em Integrações, com Configurar/Sync/Primeira Sincronização/Fila/Histórico, igual ao padrão do app.
- Importação automática do histórico via fila (sem travar UI), e incremental via cron/execução manual.
- Dados de vendas disponíveis nos dashboards sem tocar na integração Wbuy existente.
