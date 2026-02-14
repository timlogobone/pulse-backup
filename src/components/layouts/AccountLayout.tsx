import React, { useState, useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAccount } from "@/contexts/AccountContext";
import { useOrg } from "@/contexts/OrgContext";
import { useUnreadInsights } from "@/hooks/useUnreadInsights";
import { isPathAllowed, getEffectivePermissions } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  BarChart3,
  Brain,
  Building2,
  Calendar,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Command,
  Download,
  GitCompare,
  Grid3X3,
  Home,
  Instagram,
  LayoutDashboard,
  LayoutGrid,
  LineChart,
  ListTodo,
  LogOut,
  MapPin,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeft,
  Plug,
  Radar,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Target,
  TrendingUp,
  Truck,
  Upload,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { PERIOD_OPTIONS, ACCOUNT_ROLES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CommandPalette } from "@/components/shared/CommandPalette";
import { AccountLogoUpload } from "@/components/org/AccountLogoUpload";

// Routes that have their own date selector
const ROUTES_WITH_LOCAL_DATE_SELECTOR = ["/daily", "/month", "/planning", "/year", "/action-planning"];

interface NavItem {
  path: string;
  label: string;
  icon?: LucideIcon;
  isNew?: boolean;
  hasBadge?: boolean; // For items that show dynamic badges like unread counts
}

interface NavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  items: NavItem[];
}

// Navigation organized by INTENT: Operar (daily) → Analisar (deep-dives) → Planejar (strategic)
const accountNavGroups: NavGroup[] = [
  {
    id: "operar",
    label: "Operar",
    icon: Calendar,
    items: [
      { path: "daily", label: "Diário", icon: Calendar },
      { path: "month", label: "Mês", icon: BarChart3 },
      { path: "year", label: "Ano", icon: CalendarRange },
      { path: "tasks", label: "Tarefas", icon: ListTodo },
    ],
  },
  {
    id: "analisar",
    label: "Analisar",
    icon: Users,
    items: [
      { path: "customers", label: "Clientes", icon: Users },
      { path: "creative-radar", label: "Ads / Criativos", icon: Radar },
      { path: "regional-ads", label: "Performance Regional", icon: MapPin },
      { path: "cohort", label: "Cohort", icon: Grid3X3 },
      { path: "retention", label: "Retenção", icon: RefreshCw },
    ],
  },
  {
    id: "planejar",
    label: "Planejar",
    icon: Target,
    items: [
      { path: "planning", label: "Planejamento Anual", icon: Target },
      { path: "forecast", label: "Forecast", icon: TrendingUp },
      { path: "projections", label: "Projeções", icon: LineChart },
    ],
  },
  {
    id: "insights",
    label: "Insights",
    icon: Brain,
    items: [
      { path: "insights", label: "Feed de IA", icon: Brain, hasBadge: true },
      { path: "correlations", label: "Correlações", icon: GitCompare },
    ],
  },
  {
    id: "social",
    label: "Social",
    icon: Instagram,
    items: [
      { path: "social-consulting", label: "Social Consulting", icon: Instagram },
    ],
  },
  {
    id: "operacoes",
    label: "Operações",
    icon: ShoppingBag,
    items: [
      { path: "orders", label: "Pedidos", icon: ShoppingBag },
      { path: "products", label: "Produtos", icon: Package },
      { path: "shipping", label: "Frete", icon: Truck },
      { path: "coupons", label: "Cupons", icon: Tag },
      { path: "operations/fees", label: "Taxas", icon: Receipt },
    ],
  },
  {
    id: "configuracoes",
    label: "Configurações",
    icon: Settings,
    items: [
      { path: "integrations", label: "Integrações", icon: Plug },
      { path: "import-data", label: "Importar Dados", icon: Upload },
      { path: "members", label: "Membros", icon: Users },
      { path: "settings", label: "Configurações", icon: Settings },
    ],
  },
];

const overviewItem: NavItem = { path: "overview", label: "Visão Geral", icon: LayoutDashboard };

interface AccountLayoutProps {
  children: React.ReactNode;
}

export function AccountLayout({ children }: AccountLayoutProps) {
  const { user, appUser, signOut, isSuperadmin } = useAuth();
  const { 
    currentAccount, 
    currentAccountRole, 
    currentPermissions,
    accounts, 
    setCurrentAccount,
    period,
    setPeriod,
    orgName,
  } = useAccount();
  const { isOrgAdmin } = useOrg();
  const { data: unreadCount = 0 } = useUnreadInsights();
  const location = useLocation();

  const { isAccountAdmin } = useAccount();

  // Only show "back to org" link for org admins, superadmins, or users with multiple accounts
  const showBackToOrg = isSuperadmin === true || isOrgAdmin || accounts.length > 1;

  // Compute effective permissions for the current user
  const effectivePermissions = useMemo(() => {
    return getEffectivePermissions(
      currentAccountRole || "account_viewer",
      currentPermissions,
      isAccountAdmin
    );
  }, [currentAccountRole, currentPermissions, isAccountAdmin]);

  // Filter nav groups based on permissions
  const filteredNavGroups = useMemo(() => {
    return accountNavGroups.map(group => ({
      ...group,
      items: group.items.filter(item => isPathAllowed(item.path, effectivePermissions)),
    })).filter(group => group.items.length > 0);
  }, [effectivePermissions]);
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('sidebar-collapsed') === 'true';
    }
    return false;
  });

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sidebar-expanded-groups');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          // Default: expand "operar" group for daily use
          return { operar: true };
        }
      }
    }
    // Default: expand "operar" group for daily use
    return { operar: true };
  });

  const currentPath = location.pathname;
  const hideGlobalPeriodSelector = ROUTES_WITH_LOCAL_DATE_SELECTOR.some(route => currentPath.includes(route));

  useEffect(() => {
    localStorage.setItem('sidebar-collapsed', isCollapsed.toString());
  }, [isCollapsed]);

  useEffect(() => {
    localStorage.setItem('sidebar-expanded-groups', JSON.stringify(expandedGroups));
  }, [expandedGroups]);

  const activeGroupId = useMemo(() => {
    for (const group of accountNavGroups) {
      if (group.items.some(item => currentPath.includes(`/${item.path}`))) {
        return group.id;
      }
    }
    return null;
  }, [currentPath]);

  useEffect(() => {
    if (activeGroupId && !expandedGroups[activeGroupId]) {
      setExpandedGroups(prev => ({ ...prev, [activeGroupId]: true }));
    }
  }, [activeGroupId]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleAccountChange = (accountId: string) => {
    const account = accounts.find((a) => a.id === accountId);
    if (account) {
      setCurrentAccount(account);
      navigate(`/account/${account.id}/overview`);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const getInitials = (name?: string | null, email?: string | null) => {
    if (name) {
      return name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    return email?.slice(0, 2).toUpperCase() || "U";
  };

  const getNavPath = (itemPath: string) => {
    if (!currentAccount) return "/org";
    if (itemPath === "planning") {
      return `/account/${currentAccount.id}/planning/${new Date().getFullYear()}`;
    }
    if (itemPath === "month") {
      const now = new Date();
      const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      return `/account/${currentAccount.id}/month/${monthStr}`;
    }
    return `/account/${currentAccount.id}/${itemPath}`;
  };

  const isActive = (itemPath: string) => {
    return currentPath.includes(`/${itemPath}`);
  };

  const renderNavItem = (item: NavItem, indented = false) => {
    const Icon = item.icon;
    const active = isActive(item.path);
    const showBadge = item.hasBadge && unreadCount > 0;

    if (isCollapsed) {
      return (
        <Tooltip key={item.path}>
          <TooltipTrigger asChild>
            <Link
              to={getNavPath(item.path)}
              className={cn(
                "flex items-center justify-center h-10 w-full rounded-lg transition-colors relative",
                "text-sidebar-foreground hover:bg-muted/50",
                active && "bg-primary/10 text-primary"
              )}
              onClick={() => setSidebarOpen(false)}
            >
              {Icon && <Icon className="h-5 w-5" />}
              {showBadge && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-primary" />
              )}
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right">
            <div className="flex items-center gap-2">
              {item.label}
              {showBadge && (
                <Badge className="text-[9px] px-1.5 py-0 bg-primary text-primary-foreground">
                  {unreadCount}
                </Badge>
              )}
              {item.isNew && (
                <Badge variant="secondary" className="text-[9px] px-1 py-0">
                  Em breve
                </Badge>
              )}
            </div>
          </TooltipContent>
        </Tooltip>
      );
    }

    return (
      <Link
        key={item.path}
        to={getNavPath(item.path)}
        className={cn(
          "nav-link text-sidebar-foreground",
          active && "nav-link-active",
          indented && "pl-9"
        )}
        onClick={() => setSidebarOpen(false)}
      >
        {Icon && <Icon className="h-4 w-4 flex-shrink-0" />}
        <span className="truncate flex-1">{item.label}</span>
        {showBadge && (
          <Badge className="text-[9px] px-1.5 py-0 ml-auto flex-shrink-0 bg-primary text-primary-foreground">
            {unreadCount}
          </Badge>
        )}
        {item.isNew && (
          <Badge variant="secondary" className="text-[9px] px-1.5 py-0 ml-auto flex-shrink-0">
            Em breve
          </Badge>
        )}
      </Link>
    );
  };

  const renderNavGroup = (group: NavGroup) => {
    const Icon = group.icon;
    const isExpanded = expandedGroups[group.id] ?? false;
    const hasActiveItem = group.items.some(item => isActive(item.path));

    if (isCollapsed) {
      return (
        <Popover key={group.id}>
          <PopoverTrigger asChild>
            <button
              className={cn(
                "flex items-center justify-center h-10 w-full rounded-lg transition-colors",
                "text-sidebar-foreground hover:bg-muted/50",
                hasActiveItem && "bg-primary/10 text-primary"
              )}
            >
              <Icon className="h-5 w-5" />
            </button>
          </PopoverTrigger>
          <PopoverContent side="right" align="start" className="w-56 p-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2">
              {group.label}
            </div>
            <div className="space-y-1">
              {group.items.map(item => {
                const ItemIcon = item.icon;
                const active = isActive(item.path);
                return (
                  <Link
                    key={item.path}
                    to={getNavPath(item.path)}
                    className={cn(
                      "flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition-colors",
                      "hover:bg-muted/50",
                      active && "bg-primary/10 text-primary font-medium"
                    )}
                    onClick={() => setSidebarOpen(false)}
                  >
                    {ItemIcon && <ItemIcon className="h-4 w-4" />}
                    <span className="truncate flex-1">{item.label}</span>
                    {item.isNew && (
                      <Badge variant="secondary" className="text-[9px] px-1 py-0">
                        Em breve
                      </Badge>
                    )}
                  </Link>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      );
    }

    return (
      <Collapsible
        key={group.id}
        open={isExpanded}
        onOpenChange={() => toggleGroup(group.id)}
      >
        <CollapsibleTrigger asChild>
          <button
            className={cn(
              "nav-link text-sidebar-foreground w-full justify-between",
              hasActiveItem && "text-primary"
            )}
          >
            <div className="flex items-center gap-3">
              <Icon className="h-5 w-5 flex-shrink-0" />
              <span className="truncate">{group.label}</span>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 transition-transform flex-shrink-0",
                isExpanded && "rotate-180"
              )}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-0.5 mt-0.5">
          {group.items.map(item => renderNavItem(item, true))}
        </CollapsibleContent>
      </Collapsible>
    );
  };

  return (
    <TooltipProvider delayDuration={100}>
      <div className="min-h-screen bg-background dark flex w-full">
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-50 bg-sidebar border-r border-sidebar-border",
            "transform transition-all duration-300 ease-in-out",
            "lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
            isCollapsed ? "w-16" : "w-64",
            sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          )}
        >
          <div className="flex h-full flex-col">
            <div className={cn(
              "flex h-16 items-center border-b border-sidebar-border",
              isCollapsed ? "justify-center px-2" : "justify-between px-4"
            )}>
              <Link to="/org" className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary flex-shrink-0">
                  <BarChart3 className="h-5 w-5 text-primary-foreground" />
                </div>
                {!isCollapsed && <span className="font-bold text-sidebar-foreground">PULSE</span>}
              </Link>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden text-sidebar-foreground"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Account selector */}
            {!isCollapsed && accounts.length > 0 && (
              <div className="p-3 border-b border-sidebar-border">
                <Select value={currentAccount?.id || ""} onValueChange={handleAccountChange}>
                  <SelectTrigger className="w-full bg-sidebar-accent border-sidebar-border text-sidebar-foreground h-9 text-sm">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <AccountLogoUpload
                        accountId={currentAccount?.id || ""}
                        logoUrl={currentAccount?.logo_url ?? null}
                        accountName={currentAccount?.name || ""}
                        size="xs"
                      />
                      <span className="truncate text-left">{currentAccount?.name || "Selecionar"}</span>
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        <div className="flex items-center gap-2">
                          <AccountLogoUpload
                            accountId={account.id}
                            logoUrl={account.logo_url ?? null}
                            accountName={account.name}
                            size="xs"
                          />
                          <span className="truncate max-w-[140px]">{account.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                {currentAccountRole && (
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant="secondary" className="text-[10px]">
                      {ACCOUNT_ROLES[currentAccountRole]?.label || currentAccountRole}
                    </Badge>
                  </div>
                )}
              </div>
            )}

            {isCollapsed && currentAccount && (
              <div className="p-2 border-b border-sidebar-border flex justify-center">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center justify-center cursor-default">
                      <AccountLogoUpload
                        accountId={currentAccount.id}
                        logoUrl={currentAccount.logo_url ?? null}
                        accountName={currentAccount.name}
                        size="sm"
                      />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    <div className="text-sm font-medium">{currentAccount.name}</div>
                  </TooltipContent>
                </Tooltip>
              </div>
            )}

            <nav className={cn(
              "flex-1 overflow-y-auto space-y-1",
              isCollapsed ? "p-2" : "p-3"
            )}>
              {renderNavItem(overviewItem)}
              {!isCollapsed && <Separator className="my-2 bg-sidebar-border" />}
              {filteredNavGroups.map(group => renderNavGroup(group))}

              {showBackToOrg && (
                <>
                  <Separator className="my-3 bg-sidebar-border" />
                  {isCollapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Link
                          to="/org"
                          className="flex items-center justify-center h-10 w-full rounded-lg text-sidebar-foreground hover:bg-muted/50 transition-colors"
                          onClick={() => setSidebarOpen(false)}
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="right">Voltar para Organização</TooltipContent>
                    </Tooltip>
                  ) : (
                    <Link
                      to="/org"
                      className="nav-link text-sidebar-foreground"
                      onClick={() => setSidebarOpen(false)}
                    >
                      <ChevronLeft className="h-5 w-5 flex-shrink-0" />
                      <span className="truncate">Voltar para Organização</span>
                    </Link>
                  )}
                </>
              )}
            </nav>

            <div className="hidden lg:flex p-2 border-t border-sidebar-border justify-center">
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-sidebar-foreground hover:bg-sidebar-accent"
                onClick={() => setIsCollapsed(!isCollapsed)}
              >
                {isCollapsed ? (
                  <PanelLeft className="h-5 w-5" />
                ) : (
                  <PanelLeftClose className="h-5 w-5" />
                )}
              </Button>
            </div>

            {isSuperadmin && (
              <div className={cn(
                "border-t border-sidebar-border",
                isCollapsed ? "p-2" : "p-3"
              )}>
                {isCollapsed ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        to="/superadmin"
                        className="flex items-center justify-center h-10 w-full rounded-lg bg-warning/10 text-warning hover:bg-warning/20 border border-warning/30 transition-colors"
                        onClick={() => setSidebarOpen(false)}
                      >
                        <ShieldCheck className="h-5 w-5" />
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right">Super Admin</TooltipContent>
                  </Tooltip>
                ) : (
                  <Link
                    to="/superadmin"
                    className="nav-link bg-warning/10 text-warning hover:bg-warning/20 border border-warning/30"
                    onClick={() => setSidebarOpen(false)}
                  >
                    <ShieldCheck className="h-5 w-5 flex-shrink-0" />
                    <span className="font-medium truncate">Super Admin</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 h-16 bg-background/80 backdrop-blur-xl border-b border-border flex items-center px-4 gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="flex-1 flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground">
                {orgName && (
                  <>
                    <span className="truncate max-w-[150px]">{orgName}</span>
                    <ChevronRight className="h-4 w-4 flex-shrink-0" />
                  </>
                )}
                {currentAccount && (
                  <span className="text-foreground font-medium truncate max-w-[150px]">
                    {currentAccount.name}
                  </span>
                )}
                {currentAccountRole && (
                  <Badge variant="outline" className="text-[10px]">
                    {ACCOUNT_ROLES[currentAccountRole]?.label}
                  </Badge>
                )}
              </div>
            </div>

            {/* Search button */}
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:flex gap-2 text-muted-foreground"
              onClick={() => setCommandOpen(true)}
            >
              <Search className="h-4 w-4" />
              <span className="text-xs">Buscar...</span>
              <kbd className="pointer-events-none hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
                <span className="text-xs">⌘</span>K
              </kbd>
            </Button>

            {!hideGlobalPeriodSelector && (
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERIOD_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Button variant="outline" size="sm" className="hidden md:flex">
              <Download className="h-4 w-4 mr-2" />
              Exportar CSV
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={appUser?.avatarUrl || undefined} />
                    <AvatarFallback>
                      {getInitials(appUser?.name, appUser?.email)}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium">{appUser?.name || "Usuário"}</p>
                    <p className="text-xs text-muted-foreground">{user?.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </header>

          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
            {children}
          </main>
        </div>

        {/* Command Palette */}
        <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
      </div>
    </TooltipProvider>
  );
}
