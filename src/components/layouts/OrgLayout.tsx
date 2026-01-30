import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useOrg } from "@/contexts/OrgContext";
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
import { Badge } from "@/components/ui/badge";
import {
  BarChart3,
  Building2,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldCheck,
  Store,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ORG_ROLES, ORG_TYPES } from "@/lib/constants";

interface OrgLayoutProps {
  children: React.ReactNode;
}

export function OrgLayout({ children }: OrgLayoutProps) {
  const { user, appUser, signOut, isSuperadmin } = useAuth();
  const { organizations, currentOrg, currentOrgRole, setCurrentOrg, isAgency } = useOrg();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Dynamic nav items based on org type
  const orgNavItems = [
    { path: "/org", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { path: "/org/accounts", label: isAgency ? "Clientes" : "Minhas Lojas", icon: Store },
    { path: "/org/users", label: isAgency ? "Equipe" : "Usuários", icon: Users },
    { path: "/org/invites", label: "Convites", icon: Mail },
    { path: "/org/settings", label: "Configurações", icon: Settings },
  ];
  const handleOrgChange = (orgId: string) => {
    const org = organizations.find((o) => o.id === orgId);
    if (org) {
      setCurrentOrg(org);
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

  const isActive = (path: string, exact?: boolean) => {
    if (exact) {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-background dark flex">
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
          "fixed inset-y-0 left-0 z-50 w-64 bg-sidebar border-r border-sidebar-border transform transition-transform duration-200 lg:relative lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center justify-between px-4 border-b border-sidebar-border">
            <Link to="/org" className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
                <BarChart3 className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="font-bold text-sidebar-foreground">PULSE</span>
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
          {organizations.length > 1 && (
            <div className="p-3 border-b border-sidebar-border">
              <Select value={currentOrg?.id || ""} onValueChange={handleOrgChange}>
                <SelectTrigger className="w-full bg-sidebar-accent border-sidebar-border text-sidebar-foreground h-9 text-sm">
                  <Building2 className="h-4 w-4 mr-2 flex-shrink-0" />
                  <span className="truncate flex-1 text-left">{currentOrg?.name || "Selecionar"}</span>
                </SelectTrigger>
                <SelectContent>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      <span className="truncate max-w-[160px]">{org.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Current org info */}
          {currentOrg && organizations.length <= 1 && (
            <div className="p-3 border-b border-sidebar-border">
              <div className="flex items-center gap-2 text-sidebar-foreground">
                {isAgency ? <Building2 className="h-4 w-4" /> : <Store className="h-4 w-4" />}
                <span className="font-medium truncate">{currentOrg.name}</span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                {currentOrgRole && (
                  <Badge variant="secondary" className="text-[10px]">
                    {ORG_ROLES[currentOrgRole]?.label || currentOrgRole}
                  </Badge>
                )}
                <Badge variant="outline" className="text-[10px]">
                  {ORG_TYPES[currentOrg.orgType]?.label || 'Marca'}
                </Badge>
              </div>
            </div>
          )}

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto p-4 space-y-1">
            {orgNavItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path, item.exact);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "nav-link text-sidebar-foreground",
                    active && "nav-link-active"
                  )}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Admin link */}
          {isSuperadmin && (
            <div className="p-4 border-t border-sidebar-border">
              <Link
                to="/superadmin"
                className="nav-link bg-warning/10 text-warning hover:bg-warning/20 border border-warning/30"
                onClick={() => setSidebarOpen(false)}
              >
                <ShieldCheck className="h-5 w-5 flex-shrink-0" />
                <span className="font-medium truncate">Super Admin</span>
              </Link>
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

          <div className="flex-1 flex items-center gap-2">
            {currentOrg && (
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">{currentOrg.name}</span>
                {currentOrgRole && (
                  <Badge variant="outline" className="text-[10px]">
                    {ORG_ROLES[currentOrgRole]?.label}
                  </Badge>
                )}
              </div>
            )}
          </div>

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
  );
}
