/**
 * Account-level feature permissions configuration.
 * Used for feature gating in the sidebar menu and route guards.
 */

export interface FeaturePermission {
  key: string;
  label: string;
  description: string;
  group: string;
  /** Menu paths this permission controls */
  paths: string[];
  /** Default value for each account role */
  defaults: {
    account_admin: boolean;
    account_member: boolean;
    account_viewer: boolean;
  };
}

export const FEATURE_PERMISSIONS: FeaturePermission[] = [
  // Operar
  {
    key: "view_daily",
    label: "Diário",
    description: "Acessar painel diário de KPIs",
    group: "Operar",
    paths: ["daily"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_month",
    label: "Mês",
    description: "Acessar resumo mensal",
    group: "Operar",
    paths: ["month"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_year",
    label: "Ano",
    description: "Acessar resumo anual",
    group: "Operar",
    paths: ["year"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "manage_tasks",
    label: "Tarefas",
    description: "Criar e gerenciar tarefas",
    group: "Operar",
    paths: ["tasks"],
    defaults: { account_admin: true, account_member: true, account_viewer: false },
  },

  // Analisar
  {
    key: "view_customers",
    label: "Clientes",
    description: "Acessar análise de clientes e RFV",
    group: "Analisar",
    paths: ["customers"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_creative_radar",
    label: "Ads / Criativos",
    description: "Acessar radar de criativos",
    group: "Analisar",
    paths: ["creative-radar"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_regional",
    label: "Performance Regional",
    description: "Acessar dados regionais de ads",
    group: "Analisar",
    paths: ["regional-ads"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_cohort",
    label: "Cohort",
    description: "Acessar análise de cohort",
    group: "Analisar",
    paths: ["cohort"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_retention",
    label: "Retenção",
    description: "Acessar análise de retenção",
    group: "Analisar",
    paths: ["retention"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },

  // Planejar
  {
    key: "view_planning",
    label: "Planejamento Anual",
    description: "Acessar e editar planejamento",
    group: "Planejar",
    paths: ["planning"],
    defaults: { account_admin: true, account_member: true, account_viewer: false },
  },
  {
    key: "view_forecast",
    label: "Forecast",
    description: "Acessar previsões",
    group: "Planejar",
    paths: ["forecast"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_projections",
    label: "Projeções",
    description: "Acessar simulador de projeções",
    group: "Planejar",
    paths: ["projections"],
    defaults: { account_admin: true, account_member: true, account_viewer: false },
  },

  // Insights
  {
    key: "view_insights",
    label: "Feed de IA",
    description: "Acessar insights gerados por IA",
    group: "Insights",
    paths: ["insights"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_correlations",
    label: "Correlações",
    description: "Acessar análise de correlações",
    group: "Insights",
    paths: ["correlations"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },

  // Social
  {
    key: "view_social",
    label: "Social Consulting",
    description: "Acessar consultoria de redes sociais",
    group: "Social",
    paths: ["social-consulting"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },

  // Operações
  {
    key: "view_orders",
    label: "Pedidos",
    description: "Acessar lista de pedidos",
    group: "Operações",
    paths: ["orders"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_products",
    label: "Produtos",
    description: "Acessar análise de produtos",
    group: "Operações",
    paths: ["products"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_shipping",
    label: "Frete",
    description: "Acessar análise de frete",
    group: "Operações",
    paths: ["shipping"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "view_coupons",
    label: "Cupons",
    description: "Acessar análise de cupons",
    group: "Operações",
    paths: ["coupons"],
    defaults: { account_admin: true, account_member: true, account_viewer: true },
  },
  {
    key: "manage_fees",
    label: "Taxas",
    description: "Acessar e configurar taxas de pagamento",
    group: "Operações",
    paths: ["operations/fees"],
    defaults: { account_admin: true, account_member: false, account_viewer: false },
  },

  // Configurações
  {
    key: "manage_integrations",
    label: "Integrações",
    description: "Configurar integrações com plataformas",
    group: "Configurações",
    paths: ["integrations"],
    defaults: { account_admin: true, account_member: false, account_viewer: false },
  },
  {
    key: "manage_import",
    label: "Importar Dados",
    description: "Importar dados via CSV",
    group: "Configurações",
    paths: ["import-data"],
    defaults: { account_admin: true, account_member: false, account_viewer: false },
  },
  {
    key: "manage_members",
    label: "Membros",
    description: "Gerenciar membros da conta",
    group: "Configurações",
    paths: ["members"],
    defaults: { account_admin: true, account_member: false, account_viewer: false },
  },
  {
    key: "manage_settings",
    label: "Configurações",
    description: "Alterar configurações da conta",
    group: "Configurações",
    paths: ["settings"],
    defaults: { account_admin: true, account_member: false, account_viewer: false },
  },
];

// Group permissions by group name
export const PERMISSION_GROUPS = Array.from(
  new Set(FEATURE_PERMISSIONS.map((p) => p.group))
);

/**
 * Get effective permissions for a user based on their role and custom overrides.
 * account_admin always gets everything regardless of overrides.
 */
export function getEffectivePermissions(
  role: string,
  customPermissions?: Record<string, boolean> | null,
  isOrgAdminOrSuper?: boolean
): Record<string, boolean> {
  const result: Record<string, boolean> = {};

  for (const perm of FEATURE_PERMISSIONS) {
    if (role === "account_admin" || isOrgAdminOrSuper) {
      // Admin / org admin / superadmin always has all permissions
      result[perm.key] = true;
    } else {
      // Check custom override first, then fall back to default
      const roleKey = role as keyof typeof perm.defaults;
      const defaultVal = perm.defaults[roleKey] ?? false;
      result[perm.key] = customPermissions?.[perm.key] ?? defaultVal;
    }
  }

  return result;
}

/**
 * Check if a specific menu path is allowed based on permissions.
 */
export function isPathAllowed(
  path: string,
  permissions: Record<string, boolean>
): boolean {
  const perm = FEATURE_PERMISSIONS.find((p) => p.paths.includes(path));
  if (!perm) return true; // Unknown paths are allowed by default (e.g., overview)
  return permissions[perm.key] ?? true;
}
