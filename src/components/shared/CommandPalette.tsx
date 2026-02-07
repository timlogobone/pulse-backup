import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  BarChart3,
  Brain,
  Calendar,
  Grid3X3,
  Instagram,
  LayoutDashboard,
  LineChart,
  ListTodo,
  Package,
  Plug,
  Radar,
  RefreshCw,
  Settings,
  ShoppingBag,
  Tag,
  Target,
  TrendingUp,
  Truck,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAccount } from "@/contexts/AccountContext";

interface CommandItem {
  label: string;
  path: string;
  icon: LucideIcon;
  keywords?: string[];
  group: string;
}

const commandItems: CommandItem[] = [
  // Visão Geral
  { label: "Visão Geral", path: "overview", icon: LayoutDashboard, keywords: ["dashboard", "home", "início"], group: "Navegação" },
  
  // Operar
  { label: "Diário", path: "daily", icon: Calendar, keywords: ["dia", "hoje", "daily"], group: "Operar" },
  { label: "Mês", path: "month", icon: BarChart3, keywords: ["mensal", "month"], group: "Operar" },
  { label: "Tarefas", path: "tasks", icon: ListTodo, keywords: ["task", "todo", "kanban"], group: "Operar" },
  
  // Analisar
  { label: "Clientes", path: "customers", icon: Users, keywords: ["customer", "rfv", "cliente"], group: "Analisar" },
  { label: "Ads / Criativos", path: "creative-radar", icon: Radar, keywords: ["meta", "facebook", "creative", "ad"], group: "Analisar" },
  { label: "Cohort", path: "cohort", icon: Grid3X3, keywords: ["coorte", "retenção"], group: "Analisar" },
  { label: "Retenção", path: "retention", icon: RefreshCw, keywords: ["churn", "ltv"], group: "Analisar" },
  
  // Planejar
  { label: "Planejamento Anual", path: "planning", icon: Target, keywords: ["plan", "meta", "objetivo"], group: "Planejar" },
  { label: "Forecast", path: "forecast", icon: TrendingUp, keywords: ["previsão", "projeção"], group: "Planejar" },
  { label: "Projeções", path: "projections", icon: LineChart, keywords: ["simulação", "cenário"], group: "Planejar" },
  
  // Insights
  { label: "Feed de IA", path: "insights", icon: Brain, keywords: ["ai", "inteligência", "insight"], group: "Insights" },
  
  // Social
  { label: "Social Consulting", path: "social-consulting", icon: Instagram, keywords: ["instagram", "rede social"], group: "Social" },
  
  // Operações
  { label: "Pedidos", path: "orders", icon: ShoppingBag, keywords: ["order", "venda"], group: "Operações" },
  { label: "Produtos", path: "products", icon: Package, keywords: ["product", "sku", "abc"], group: "Operações" },
  { label: "Frete", path: "shipping", icon: Truck, keywords: ["shipping", "envio", "entrega"], group: "Operações" },
  { label: "Cupons", path: "coupons", icon: Tag, keywords: ["coupon", "desconto", "promoção"], group: "Operações" },
  
  // Configurações
  { label: "Integrações", path: "integrations", icon: Plug, keywords: ["integration", "api", "conexão"], group: "Configurações" },
  { label: "Importar Dados", path: "import-data", icon: Upload, keywords: ["import", "csv"], group: "Configurações" },
  { label: "Membros", path: "members", icon: Users, keywords: ["member", "equipe", "usuário"], group: "Configurações" },
  { label: "Configurações", path: "settings", icon: Settings, keywords: ["config", "preferência"], group: "Configurações" },
];

interface CommandPaletteProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CommandPalette({ open: controlledOpen, onOpenChange }: CommandPaletteProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const navigate = useNavigate();
  const { currentAccount } = useAccount();

  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  // Listen for keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(!open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, setOpen]);

  const handleSelect = useCallback((path: string) => {
    if (!currentAccount) return;

    let targetPath = `/account/${currentAccount.id}/${path}`;
    
    // Handle special paths
    if (path === "planning") {
      targetPath = `/account/${currentAccount.id}/planning/${new Date().getFullYear()}`;
    } else if (path === "month") {
      const now = new Date();
      const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      targetPath = `/account/${currentAccount.id}/month/${monthStr}`;
    }

    navigate(targetPath);
    setOpen(false);
  }, [currentAccount, navigate, setOpen]);

  // Group items by group
  const groupedItems = commandItems.reduce((acc, item) => {
    if (!acc[item.group]) {
      acc[item.group] = [];
    }
    acc[item.group].push(item);
    return acc;
  }, {} as Record<string, CommandItem[]>);

  const groupOrder = ["Navegação", "Operar", "Analisar", "Planejar", "Insights", "Social", "Operações", "Configurações"];

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Buscar página ou funcionalidade..." />
      <CommandList>
        <CommandEmpty>Nenhum resultado encontrado.</CommandEmpty>
        
        {groupOrder.map((groupName, index) => {
          const items = groupedItems[groupName];
          if (!items) return null;

          return (
            <React.Fragment key={groupName}>
              {index > 0 && <CommandSeparator />}
              <CommandGroup heading={groupName}>
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <CommandItem
                      key={item.path}
                      value={`${item.label} ${item.keywords?.join(" ") || ""}`}
                      onSelect={() => handleSelect(item.path)}
                    >
                      <Icon className="mr-2 h-4 w-4" />
                      <span>{item.label}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </React.Fragment>
          );
        })}
      </CommandList>
    </CommandDialog>
  );
}
