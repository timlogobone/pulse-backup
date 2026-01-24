// Week boundaries for pacing calculations (fixed weeks)
export const WEEK_BOUNDARIES = {
  W1: { start: 1, end: 7 },
  W2: { start: 8, end: 15 },
  W3: { start: 16, end: 23 },
  W4: { start: 24, end: 31 }, // ends on last day of month
} as const;

// Fixed weeks array format for iterations
export const FIXED_WEEKS = [
  { week: "W1", startDay: 1, endDay: 7 },
  { week: "W2", startDay: 8, endDay: 15 },
  { week: "W3", startDay: 16, endDay: 23 },
  { week: "W4", startDay: 24, endDay: 31 },
] as const;

// Default weekly share model (fallback when no data available)
export const DEFAULT_WEEKLY_SHARES = {
  w1_share: 0.20,
  w2_share: 0.25,
  w3_share: 0.27,
  w4_share: 0.28,
} as const;

// Period options for topbar selector
export const PERIOD_OPTIONS = [
  { value: "today", label: "Hoje" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "mtd", label: "Mês até hoje" },
  { value: "month", label: "Mês completo" },
  { value: "year", label: "Ano" },
] as const;

// Org roles with labels
export const ORG_ROLES = {
  org_owner: { label: "Proprietário", color: "primary" },
  org_admin: { label: "Administrador", color: "warning" },
  org_member: { label: "Membro", color: "secondary" },
  org_viewer: { label: "Visualizador", color: "muted" },
} as const;

// Account roles with labels
export const ACCOUNT_ROLES = {
  account_admin: { label: "Admin da Conta", color: "primary" },
  account_member: { label: "Membro", color: "secondary" },
  account_viewer: { label: "Visualizador", color: "muted" },
} as const;

// Legacy alias for backwards compatibility
export const USER_ROLES = ORG_ROLES;

// Access statuses with labels
export const ACCESS_STATUSES = {
  pending: { label: "Pendente", color: "warning" },
  approved: { label: "Aprovado", color: "success" },
  blocked: { label: "Bloqueado", color: "destructive" },
} as const;

// Insight severity levels
export const INSIGHT_SEVERITY = {
  1: { label: "Info", color: "primary" },
  2: { label: "Atenção", color: "warning" },
  3: { label: "Crítico", color: "destructive" },
} as const;

// Task statuses
export const TASK_STATUSES = {
  open: { label: "Aberta", color: "muted" },
  doing: { label: "Em andamento", color: "warning" },
  done: { label: "Concluída", color: "success" },
} as const;

// E-commerce platforms
export const ECOMMERCE_PLATFORMS = [
  { value: "shopify", label: "Shopify" },
  { value: "vtex", label: "VTEX" },
  { value: "woocommerce", label: "WooCommerce" },
  { value: "magento", label: "Magento" },
  { value: "nuvemshop", label: "Nuvemshop" },
  { value: "tray", label: "Tray" },
  { value: "loja_integrada", label: "Loja Integrada" },
  { value: "other", label: "Outro" },
] as const;

// Currency formats
export const formatCurrency = (value: number, currency = "BRL"): string => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

// Percentage format (value expected as decimal, e.g., 0.44 for 44%)
export const formatPercent = (value: number, decimals = 1): string => {
  return `${(value * 100).toFixed(decimals)}%`;
};

// Percentage format for values already in percent (e.g., 44 for 44%)
export const formatPercentRaw = (value: number, decimals = 1): string => {
  return `${value.toFixed(decimals)}%`;
};

// Number format
export const formatNumber = (value: number, decimals = 0): string => {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

// Date format
export const formatDate = (date: Date | string): string => {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
};

// Month names in Portuguese
export const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
] as const;

// Alias for MONTH_NAMES (used in some components)
export const MONTHS_PT = MONTH_NAMES;

// Get days in month
export const getDaysInMonth = (year: number, month: number): number => {
  return new Date(year, month, 0).getDate();
};

// Get current week number (fixed weeks)
export const getCurrentWeek = (day: number): 1 | 2 | 3 | 4 => {
  if (day >= 1 && day <= 7) return 1;
  if (day >= 8 && day <= 15) return 2;
  if (day >= 16 && day <= 23) return 3;
  return 4;
};
