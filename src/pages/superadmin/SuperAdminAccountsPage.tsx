import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Account {
  id: string;
  name: string;
  platform: string | null;
  timezone: string | null;
  currency: string | null;
  segment: string | null;
  is_active: boolean;
  created_at: string;
  org_name?: string;
}

export default function SuperAdminAccountsPage() {
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchAccounts = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("ecommerce_accounts")
        .select(`
          *,
          organizations (name)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const enrichedAccounts = (data || []).map((acc) => ({
        ...acc,
        org_name: (acc.organizations as any)?.name || "-",
      }));

      setAccounts(enrichedAccounts);
    } catch (error) {
      console.error("Error fetching accounts:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const getPlatformBadge = (platform: string | null) => {
    if (!platform) return <Badge variant="outline">-</Badge>;
    
    const colors: Record<string, string> = {
      shopify: "bg-green-500/10 text-green-500 border-green-500/30",
      woocommerce: "bg-purple-500/10 text-purple-500 border-purple-500/30",
      nuvemshop: "bg-blue-500/10 text-blue-500 border-blue-500/30",
      wbuy: "bg-amber-500/10 text-amber-500 border-amber-500/30",
    };

    return (
      <Badge className={colors[platform.toLowerCase()] || ""}>
        {platform}
      </Badge>
    );
  };

  const handleAccountClick = (accountId: string) => {
    navigate(`/account/${accountId}/overview`);
  };

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Contas</h1>
            <p className="text-muted-foreground">Todas as contas e-commerce do sistema</p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Conta</TableHead>
                  <TableHead>Organização</TableHead>
                  <TableHead>Plataforma</TableHead>
                  <TableHead>Segmento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Criada em</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      Nenhuma conta encontrada
                    </TableCell>
                  </TableRow>
                ) : (
                  accounts.map((acc) => (
                    <TableRow 
                      key={acc.id} 
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleAccountClick(acc.id)}
                    >
                      <TableCell className="font-medium">{acc.name}</TableCell>
                      <TableCell className="text-sm">{acc.org_name}</TableCell>
                      <TableCell>{getPlatformBadge(acc.platform)}</TableCell>
                      <TableCell className="text-sm capitalize">{acc.segment || "-"}</TableCell>
                      <TableCell>
                        {acc.is_active ? (
                          <Badge className="bg-green-500/10 text-green-500 border-green-500/30">Ativa</Badge>
                        ) : (
                          <Badge className="bg-red-500/10 text-red-500 border-red-500/30">Inativa</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(acc.created_at), "dd/MM/yyyy", { locale: ptBR })}
                      </TableCell>
                      <TableCell>
                        <ExternalLink className="h-4 w-4 text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}