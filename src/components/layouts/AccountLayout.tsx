import React, { useState, useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAccount } from "@/contexts/AccountContext";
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
  Menu,
  PanelLeftClose,
  PanelLeft,
  Plug,
  Radar,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingBag,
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

// Routes that have their own date selector
const ROUTES_WITH_LOCAL_DATE_SELECTOR = ["/daily", "/month", "/planning", "/year", "/action-planning"];

interface NavItem {
  path: string;
  label: string;
  icon?: LucideIcon;
  isNew?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  items: NavItem[];
}

const accountNavGroups: NavGroup[] = [
  {
    id: "planejamento",
    label: "Planejamento",
    icon: Target,
    items: [
      { path: "planning", label: "Planejamento Anual", icon: Target },
      { path: "action-planning", label: "Planejamento de Ações", icon: CalendarDays, isNew: true },
    ],
  },
  {
    id: "acompanhamento",
    label: "Acompanhamento",
    icon: TrendingUp,
    items: [
      { path: "daily", label: "Diário", icon: Calendar },
      { path: "month", label: "Mês", icon: BarChart3 },
      { path: "year", label: "Ano", icon: CalendarRange, isNew: true },
      { path: "forecast", label: "Forecast", icon: TrendingUp },
      { path: "correlations", label: "Correlações", icon: GitCompare, isNew: true },
      { path: "projections", label: "Projeções", icon: LineChart },
    ],
  },
  {
    id: "tarefas",
    label: "Tarefas",
    icon: ListTodo,
    items: [
      { path: "tasks", label: "Quadro de Tarefas", icon: ListTodo },
    ],
  },
  {
    id: "insights",
    label: "Insights",
    icon: Brain,
    items: [
      { path: "insights", label: "Insights (Cortex)", icon: Brain },
    ],
  },
  {
    id: "social",
    label: "Social",
    icon: Instagram,
    items: [
      { path: "social-consulting", label: "Social Consulting", icon: Instagram },
      { path: "social-content", label: "Conteúdo Social", icon: LayoutGrid, isNew: true },
      { path: "creative-radar", label: "Creative Radar", icon: Radar, isNew: true },
    ],
  },
  {
    id: "pedidos",
    label: "Pedidos",
    icon: ShoppingBag,
    items: [
      { path: "orders", label: "Listagem de Pedidos", icon: ShoppingBag },
      { path: "shipping", label: "Frete", icon: Truck, isNew: true },
      { path: "customers", label: "Clientes", icon: Users, isNew: true },
      { path: "cohort", label: "Análise Cohort", icon: Grid3X3, isNew: true },
      { path: "retention", label: "Retenção", icon: RefreshCw, isNew: true },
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
    accounts, 
    setCurrentAccount,
    period,
    setPeriod,
    orgName,
  } = useAccount();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
          return {};
        }
      }
    }
    return {};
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

    if (isCollapsed) {
      return (
        <Tooltip key={item.path}>
          <TooltipTrigger asChild>
            <Link
              to={getNavPath(item.path)}
              className={cn(
                "flex items-center justify-center h-10 w-full rounded-lg transition-colors",
                "text-sidebar-foreground hover:bg-muted/50",
                active && "bg-primary/10 text-primary"
              )}
              onClick={() => setSidebarOpen(false)}
            >
              {Icon && <Icon className="h-5 w-5" />}
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right">
            <div className="flex items-center gap-2">
              {item.label}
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
                    <Home className="h-4 w-4 mr-2 flex-shrink-0" />
                    <span className="truncate flex-1 text-left">{currentAccount?.name || "Selecionar"}</span>
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        <span className="truncate max-w-[160px]">{account.name}</span>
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
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-accent cursor-default">
                      <Home className="h-4 w-4 text-sidebar-foreground" />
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
              {accountNavGroups.map(group => renderNavGroup(group))}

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

            <Button variant="outline" size="sm" className="hidden sm:flex">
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
      </div>
    </TooltipProvider>
  );
}
