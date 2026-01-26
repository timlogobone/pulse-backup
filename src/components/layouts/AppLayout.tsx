import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useApp } from "@/contexts/AppContext";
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
import {
  BarChart3,
  Building2,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Home,
  LayoutDashboard,
  LineChart,
  ListTodo,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeft,
  Plug,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Target,
  TrendingUp,
  Upload,
  Users,
  Zap,
  X,
} from "lucide-react";
import { PERIOD_OPTIONS, ORG_ROLES, ACCOUNT_ROLES } from "@/lib/constants";
import { cn } from "@/lib/utils";

// Routes that have their own date selector - hide global period selector
const ROUTES_WITH_LOCAL_DATE_SELECTOR = ["/daily", "/month", "/planning"];

interface AppLayoutProps {
  children: React.ReactNode;
}

const accountNavItems = [
  { path: "overview", label: "Visão Geral", icon: LayoutDashboard },
  { path: "planning", label: "Planejamento", icon: Target },
  { path: "daily", label: "Diário", icon: Calendar },
  { path: "month", label: "Mês", icon: BarChart3 },
  { path: "forecast", label: "Forecast", icon: TrendingUp },
  { path: "projections", label: "Projeções", icon: LineChart },
  { path: "insights", label: "Insights", icon: Zap },
  { path: "tasks", label: "Tarefas", icon: ListTodo },
  { path: "orders", label: "Pedidos", icon: ShoppingBag },
  { path: "integrations", label: "Integrações", icon: Plug },
  { path: "import-data", label: "Importar Dados", icon: Upload },
  { path: "settings", label: "Configurações", icon: Settings },
];

const orgNavItems = [
  { path: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "accounts", label: "Contas", icon: Building2 },
  { path: "invites", label: "Convites", icon: Users },
  { path: "settings", label: "Configurações", icon: Settings },
];

export function AppLayout({ children }: AppLayoutProps) {
  const { user, appUser, signOut, isSuperadmin } = useAuth();
  const {
    organizations,
    currentOrg,
    currentAccount,
    accounts,
    period,
    setCurrentOrg,
    setCurrentAccount,
    setPeriod,
    getCurrentOrgRole,
    getCurrentAccountRole,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('sidebar-collapsed') === 'true';
    }
    return false;
  });

  const isInAccount = !!params.accountId;
  const currentPath = location.pathname;
  const currentOrgRole = getCurrentOrgRole();
  const currentAccountRole = getCurrentAccountRole();

  // Check if current route has its own date selector
  const hideGlobalPeriodSelector = ROUTES_WITH_LOCAL_DATE_SELECTOR.some(route => currentPath.includes(route));

  // Persist collapsed state
  useEffect(() => {
    localStorage.setItem('sidebar-collapsed', isCollapsed.toString());
  }, [isCollapsed]);

  const handleOrgChange = (orgId: string) => {
    const org = organizations.find((m) => m.organization.id === orgId)?.organization;
    if (org) {
      setCurrentOrg(org);
      setCurrentAccount(null);
      navigate(`/app/org/${org.id}/accounts`);
    }
  };

  const handleAccountChange = (accountId: string) => {
    const account = accounts.find((a) => a.id === accountId);
    if (account && currentOrg) {
      setCurrentAccount(account);
      navigate(`/app/org/${currentOrg.id}/account/${account.id}/overview`);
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

  const navItems = isInAccount ? accountNavItems : orgNavItems;

  const getNavPath = (itemPath: string) => {
    if (!currentOrg) return "/app/orgs";
    if (isInAccount && currentAccount) {
      if (itemPath === "planning") {
        return `/app/org/${currentOrg.id}/account/${currentAccount.id}/planning/${new Date().getFullYear()}`;
      }
      if (itemPath === "month") {
        const now = new Date();
        const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
        return `/app/org/${currentOrg.id}/account/${currentAccount.id}/month/${monthStr}`;
      }
      return `/app/org/${currentOrg.id}/account/${currentAccount.id}/${itemPath}`;
    }
    return `/app/org/${currentOrg.id}/${itemPath}`;
  };

  const isActive = (itemPath: string) => {
    return currentPath.includes(`/${itemPath}`);
  };

  return (
    <TooltipProvider delayDuration={100}>
      <div className="min-h-screen bg-background dark flex w-full">
        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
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
            {/* Logo */}
            <div className={cn(
              "flex h-16 items-center border-b border-sidebar-border",
              isCollapsed ? "justify-center px-2" : "justify-between px-4"
            )}>
              <Link to="/app/orgs" className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary flex-shrink-0">
                  <BarChart3 className="h-5 w-5 text-primary-foreground" />
                </div>
                {!isCollapsed && <span className="font-bold text-sidebar-foreground">GCOS</span>}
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

            {/* Org selector */}
            {!isCollapsed && (
              <div className="p-3 border-b border-sidebar-border">
                <Select value={currentOrg?.id || ""} onValueChange={handleOrgChange}>
                  <SelectTrigger className="w-full bg-sidebar-accent border-sidebar-border text-sidebar-foreground h-9 text-sm">
                    <Building2 className="h-4 w-4 mr-2 flex-shrink-0" />
                    <span className="truncate flex-1 text-left">{currentOrg?.name || "Selecionar"}</span>
                  </SelectTrigger>
                  <SelectContent>
                    {organizations.map((m) => (
                      <SelectItem key={m.organization.id} value={m.organization.id}>
                        <div className="flex items-center justify-between w-full gap-2">
                          <span className="truncate max-w-[140px]">{m.organization.name}</span>
                          <Badge variant="outline" className="text-[10px] ml-2 flex-shrink-0">
                            {ORG_ROLES[m.role]?.label || m.role}
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {isInAccount && accounts.length > 0 && (
                  <>
                    <Select
                      value={currentAccount?.id || ""}
                      onValueChange={handleAccountChange}
                    >
                      <SelectTrigger className="w-full mt-2 bg-sidebar-accent border-sidebar-border text-sidebar-foreground h-9 text-sm">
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
                    
                    {/* Show current account role */}
                    {currentAccountRole && (
                      <div className="mt-2 flex items-center gap-2">
                        <Badge variant="secondary" className="text-[10px]">
                          {ACCOUNT_ROLES[currentAccountRole]?.label || currentAccountRole}
                        </Badge>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Collapsed org indicator */}
            {isCollapsed && currentOrg && (
              <div className="p-2 border-b border-sidebar-border flex justify-center">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-accent cursor-default">
                      <Building2 className="h-4 w-4 text-sidebar-foreground" />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    <div className="text-sm font-medium">{currentOrg.name}</div>
                    {currentAccount && (
                      <div className="text-xs text-muted-foreground">{currentAccount.name}</div>
                    )}
                  </TooltipContent>
                </Tooltip>
              </div>
            )}

            {/* Navigation */}
            <nav className={cn(
              "flex-1 overflow-y-auto space-y-1",
              isCollapsed ? "p-2" : "p-3"
            )}>
              {navItems.map((item) => {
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
                          <Icon className="h-5 w-5" />
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  );
                }

                return (
                  <Link
                    key={item.path}
                    to={getNavPath(item.path)}
                    className={cn(
                      "nav-link text-sidebar-foreground",
                      active && "nav-link-active"
                    )}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Icon className="h-5 w-5 flex-shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}

              {isInAccount && (
                <>
                  <Separator className="my-3 bg-sidebar-border" />
                  {isCollapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Link
                          to={currentOrg ? `/app/org/${currentOrg.id}/accounts` : "/app/orgs"}
                          className="flex items-center justify-center h-10 w-full rounded-lg text-sidebar-foreground hover:bg-muted/50 transition-colors"
                          onClick={() => setSidebarOpen(false)}
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="right">Voltar para Contas</TooltipContent>
                    </Tooltip>
                  ) : (
                    <Link
                      to={currentOrg ? `/app/org/${currentOrg.id}/accounts` : "/app/orgs"}
                      className="nav-link text-sidebar-foreground"
                      onClick={() => setSidebarOpen(false)}
                    >
                      <ChevronLeft className="h-5 w-5 flex-shrink-0" />
                      <span className="truncate">Voltar para Contas</span>
                    </Link>
                  )}
                </>
              )}
            </nav>

            {/* Collapse toggle button - desktop only */}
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

            {/* Admin link */}
            {isSuperadmin && (
              <div className={cn(
                "border-t border-sidebar-border",
                isCollapsed ? "p-2" : "p-3"
              )}>
                {isCollapsed ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        to="/admin"
                        className="flex items-center justify-center h-10 w-full rounded-lg bg-warning/10 text-warning hover:bg-warning/20 border border-warning/30 transition-colors"
                        onClick={() => setSidebarOpen(false)}
                      >
                        <ShieldCheck className="h-5 w-5" />
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right">Admin Console</TooltipContent>
                  </Tooltip>
                ) : (
                  <Link
                    to="/admin"
                    className="nav-link bg-warning/10 text-warning hover:bg-warning/20 border border-warning/30"
                    onClick={() => setSidebarOpen(false)}
                  >
                    <ShieldCheck className="h-5 w-5 flex-shrink-0" />
                    <span className="font-medium truncate">Admin Console</span>
                    <span className="ml-auto text-[10px] bg-warning/20 px-1.5 py-0.5 rounded font-bold uppercase tracking-wide flex-shrink-0">
                      Admin
                    </span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-background/80 backdrop-blur-xl border-b border-border flex items-center px-4 gap-4">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="flex-1 flex items-center gap-4">
            {/* Breadcrumb */}
            <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground">
              {currentOrg && (
                <>
                  <span className="truncate max-w-[200px]">{currentOrg.name}</span>
                  {currentOrgRole && (
                    <Badge variant="outline" className="text-[10px] flex-shrink-0">
                      {ORG_ROLES[currentOrgRole]?.label}
                    </Badge>
                  )}
                  {currentAccount && (
                    <>
                      <ChevronRight className="h-4 w-4 flex-shrink-0" />
                      <span className="text-foreground font-medium truncate max-w-[150px]">
                        {currentAccount.name}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Period selector - only show when route doesn't have its own */}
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

          {/* Export button */}
          <Button variant="outline" size="sm" className="hidden sm:flex">
            <Download className="h-4 w-4 mr-2" />
            Exportar CSV
          </Button>

          {/* User menu */}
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

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
      </div>
    </TooltipProvider>
  );
}
