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

// Org types with labels
export const ORG_TYPES = {
  agency: { 
    label: "Agência", 
    description: "Gerencio múltiplos clientes/lojas",
    icon: "Building2",
    accountLabel: "Clientes",
    accountLabelSingular: "Cliente",
  },
  brand: { 
    label: "Marca", 
    description: "Gerencio minha(s) própria(s) loja(s)",
    icon: "Store",
    accountLabel: "Minhas Lojas",
    accountLabelSingular: "Minha Loja",
  },
} as const;

export type OrgType = keyof typeof ORG_TYPES;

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

// Channel options for GA4 UTM mapping
export const CHANNEL_OPTIONS = [
  { value: "facebook", label: "Facebook / Instagram Ads", icon: "📘", defaultCategory: "media" },
  { value: "google", label: "Google Ads", icon: "🔍", defaultCategory: "media" },
  { value: "tiktok", label: "TikTok Ads", icon: "🎵", defaultCategory: "media" },
  { value: "pinterest", label: "Pinterest Ads", icon: "📌", defaultCategory: "media" },
  { value: "linkedin", label: "LinkedIn Ads", icon: "💼", defaultCategory: "media" },
  { value: "ig_shopping", label: "IG Shopping", icon: "🛍️", defaultCategory: "media" },
  { value: "influencer", label: "Influenciadores", icon: "⭐", defaultCategory: "media" },
  { value: "email", label: "E-mail Marketing", icon: "📧", defaultCategory: "email" },
  { value: "vip_group", label: "Grupo VIP (WhatsApp/Telegram)", icon: "💬", defaultCategory: "whatsapp" },
  { value: "sms", label: "SMS", icon: "📱", defaultCategory: "owned" },
  { value: "push", label: "Push Notification", icon: "🔔", defaultCategory: "owned" },
  { value: "social", label: "Social (Orgânico)", icon: "📱", defaultCategory: "social" },
  { value: "organic", label: "Orgânico (SEO)", icon: "🌱", defaultCategory: "organic" },
  { value: "direct", label: "Direto", icon: "🏠", defaultCategory: "direct" },
  { value: "referral", label: "Referência (Linktree, Blogs)", icon: "🔗", defaultCategory: "referral" },
  { value: "affiliate", label: "Afiliados", icon: "🤝", defaultCategory: "referral" },
  { value: "other", label: "Outros", icon: "❓", defaultCategory: "other" },
] as const;

// Channel categories for aggregation
export const CHANNEL_CATEGORIES = [
  { value: "media", label: "Mídia Paga", description: "Sessões contam para métricas de mídia (CPS, ROAS)", color: "bg-blue-500" },
  { value: "organic", label: "Orgânico", description: "SEO e tráfego natural de buscadores", color: "bg-green-500" },
  { value: "direct", label: "Direto", description: "Acesso direto ao site", color: "bg-gray-500" },
  { value: "referral", label: "Referência", description: "Links de outros sites, Linktree, blogs", color: "bg-purple-500" },
  { value: "owned", label: "Próprio", description: "SMS, push e outras mídias próprias", color: "bg-orange-500" },
  { value: "email", label: "Email", description: "E-mail marketing e newsletters", color: "bg-pink-500" },
  { value: "social", label: "Social", description: "Redes sociais orgânicas (Instagram, TikTok, etc.)", color: "bg-indigo-500" },
  { value: "whatsapp", label: "WhatsApp", description: "WhatsApp, Telegram e grupos VIP", color: "bg-emerald-500" },
  { value: "other", label: "Outros", description: "Tráfego não classificado", color: "bg-slate-500" },
] as const;

export type ChannelCategory = typeof CHANNEL_CATEGORIES[number]["value"];
export type ChannelValue = typeof CHANNEL_OPTIONS[number]["value"];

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

// E-commerce segments
export const ECOMMERCE_SEGMENTS = [
  { value: "fashion", label: "Moda e Acessórios" },
  { value: "beauty", label: "Beleza e Cosméticos" },
  { value: "electronics", label: "Eletrônicos" },
  { value: "home", label: "Casa e Decoração" },
  { value: "food", label: "Alimentos e Bebidas" },
  { value: "health", label: "Saúde e Suplementos" },
  { value: "sports", label: "Esportes e Fitness" },
  { value: "kids", label: "Infantil e Bebê" },
  { value: "pet", label: "Pet Shop" },
  { value: "books", label: "Livros e Papelaria" },
  { value: "auto", label: "Automotivo" },
  { value: "other", label: "Outro" },
] as const;

// Market benchmarks by segment (Brazilian e-commerce averages)
export const SEGMENT_BENCHMARKS = {
  fashion: {
    convRate: { low: 1.0, avg: 2.5, high: 4.0, unit: "%" },
    ticket: { low: 150, avg: 350, high: 600, unit: "R$" },
    roas: { low: 2.0, avg: 4.0, high: 8.0, unit: "x" },
    cps: { low: 0.5, avg: 1.5, high: 3.0, unit: "R$" },
    label: "Moda e Acessórios",
  },
  beauty: {
    convRate: { low: 1.5, avg: 3.0, high: 5.0, unit: "%" },
    ticket: { low: 80, avg: 180, high: 350, unit: "R$" },
    roas: { low: 2.5, avg: 5.0, high: 10.0, unit: "x" },
    cps: { low: 0.3, avg: 1.0, high: 2.0, unit: "R$" },
    label: "Beleza e Cosméticos",
  },
  electronics: {
    convRate: { low: 0.8, avg: 1.8, high: 3.0, unit: "%" },
    ticket: { low: 300, avg: 800, high: 2000, unit: "R$" },
    roas: { low: 1.5, avg: 3.0, high: 6.0, unit: "x" },
    cps: { low: 1.0, avg: 2.5, high: 5.0, unit: "R$" },
    label: "Eletrônicos",
  },
  home: {
    convRate: { low: 1.0, avg: 2.0, high: 3.5, unit: "%" },
    ticket: { low: 200, avg: 500, high: 1200, unit: "R$" },
    roas: { low: 2.0, avg: 4.0, high: 7.0, unit: "x" },
    cps: { low: 0.8, avg: 2.0, high: 4.0, unit: "R$" },
    label: "Casa e Decoração",
  },
  food: {
    convRate: { low: 2.0, avg: 4.0, high: 6.0, unit: "%" },
    ticket: { low: 60, avg: 120, high: 250, unit: "R$" },
    roas: { low: 3.0, avg: 6.0, high: 12.0, unit: "x" },
    cps: { low: 0.2, avg: 0.8, high: 1.5, unit: "R$" },
    label: "Alimentos e Bebidas",
  },
  health: {
    convRate: { low: 1.5, avg: 3.0, high: 5.0, unit: "%" },
    ticket: { low: 100, avg: 250, high: 500, unit: "R$" },
    roas: { low: 2.5, avg: 5.0, high: 10.0, unit: "x" },
    cps: { low: 0.4, avg: 1.2, high: 2.5, unit: "R$" },
    label: "Saúde e Suplementos",
  },
  sports: {
    convRate: { low: 1.2, avg: 2.5, high: 4.0, unit: "%" },
    ticket: { low: 150, avg: 350, high: 700, unit: "R$" },
    roas: { low: 2.0, avg: 4.5, high: 8.0, unit: "x" },
    cps: { low: 0.5, avg: 1.5, high: 3.0, unit: "R$" },
    label: "Esportes e Fitness",
  },
  kids: {
    convRate: { low: 1.5, avg: 3.0, high: 5.0, unit: "%" },
    ticket: { low: 100, avg: 250, high: 500, unit: "R$" },
    roas: { low: 2.5, avg: 5.0, high: 9.0, unit: "x" },
    cps: { low: 0.4, avg: 1.2, high: 2.5, unit: "R$" },
    label: "Infantil e Bebê",
  },
  pet: {
    convRate: { low: 2.0, avg: 4.0, high: 6.0, unit: "%" },
    ticket: { low: 80, avg: 180, high: 400, unit: "R$" },
    roas: { low: 3.0, avg: 6.0, high: 10.0, unit: "x" },
    cps: { low: 0.3, avg: 1.0, high: 2.0, unit: "R$" },
    label: "Pet Shop",
  },
  books: {
    convRate: { low: 1.5, avg: 3.0, high: 5.0, unit: "%" },
    ticket: { low: 50, avg: 120, high: 250, unit: "R$" },
    roas: { low: 2.0, avg: 4.0, high: 8.0, unit: "x" },
    cps: { low: 0.3, avg: 0.8, high: 1.5, unit: "R$" },
    label: "Livros e Papelaria",
  },
  auto: {
    convRate: { low: 0.8, avg: 1.5, high: 2.5, unit: "%" },
    ticket: { low: 200, avg: 600, high: 1500, unit: "R$" },
    roas: { low: 1.5, avg: 3.0, high: 6.0, unit: "x" },
    cps: { low: 1.0, avg: 2.5, high: 5.0, unit: "R$" },
    label: "Automotivo",
  },
  other: {
    convRate: { low: 1.0, avg: 2.5, high: 4.0, unit: "%" },
    ticket: { low: 150, avg: 350, high: 600, unit: "R$" },
    roas: { low: 2.0, avg: 4.0, high: 8.0, unit: "x" },
    cps: { low: 0.5, avg: 1.5, high: 3.0, unit: "R$" },
    label: "E-commerce Geral",
  },
} as const;

export type EcommerceSegment = keyof typeof SEGMENT_BENCHMARKS;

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
