import React, { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { SuperAdminLayout } from "@/components/layouts/SuperAdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, ArrowLeft, ExternalLink, Store } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Account {
  id: string;
  name: string;
  platform: string | null;
  segment: string | null;
  is_active: boolean;
  created_at: string;
}

interface Organization {
  id: string;
  name: string;
  slug: string | null;
}

export default function SuperAdminOrgAccountsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const navigate = useNavigate();
  const [org, setOrg] = useState<Organization | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!orgId) return;

      setIsLoading(true);
      try {
        // Fetch organization
        const { data: orgData, error: orgError } = await supabase
          .from("organizations")
          .select("id, name, slug")
          .eq("id", orgId)
          .single();

        if (orgError) throw orgError;
        setOrg(orgData);

        // Fetch accounts
        const { data: accountsData, error: accountsError } = await supabase
          .from("ecommerce_accounts")
          .select("id, name, platform, segment, is_active, created_at")
          .eq("org_id", orgId)
          .order("name");

        if (accountsError) throw accountsError;
        setAccounts(accountsData || []);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [orgId]);

  const getPlatformBadge = (platform: string | null) => {
    if (!platform) return <Badge variant="outline">-</Badge>;
    
    const colors: Record<string, string> = {
      shopify: "bg-green-500/10 text-green-500 border-green-500/30",
      woocommerce: "bg-purple-500/10 text-purple-500 border-purple-500/30",
      nuvemshop: "bg-blue-500/10 text-blue-500 border-blue-500/30",
      wbuy: "bg-amber-500/10 text-amber-500 border-amber-500/30",
      vtex: "bg-pink-500/10 text-pink-500 border-pink-500/30",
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
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/superadmin/orgs">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold">
              {org?.name || "Carregando..."}
            </h1>
            <p className="text-muted-foreground">
              Contas de e-commerce desta organização
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : accounts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Store className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Nenhuma conta encontrada</h3>
            <p className="text-muted-foreground">
              Esta organização ainda não possui contas de e-commerce.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Conta</TableHead>
                  <TableHead>Plataforma</TableHead>
                  <TableHead>Segmento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Criada em</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((acc) => (
                  <TableRow 
                    key={acc.id} 
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleAccountClick(acc.id)}
                  >
                    <TableCell className="font-medium">{acc.name}</TableCell>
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
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
}
