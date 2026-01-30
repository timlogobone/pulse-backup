import React from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/contexts/OrgContext";
import { OrgLayout } from "@/components/layouts/OrgLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, Mail, Shield, Loader2 } from "lucide-react";
import { ORG_ROLES } from "@/lib/constants";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface OrgMember {
  id: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    email: string | null;
    avatarUrl: string | null;
  };
}

export default function OrgUsersPage() {
  const { currentOrg, isOrgAdmin } = useOrg();

  const { data: members, isLoading } = useQuery({
    queryKey: ["org-members", currentOrg?.id],
    queryFn: async (): Promise<OrgMember[]> => {
      if (!currentOrg?.id) return [];

      const { data, error } = await supabase
        .from("org_members")
        .select(`
          id,
          role,
          is_active,
          created_at,
          app_users (
            id,
            name,
            email,
            avatar_url
          )
        `)
        .eq("org_id", currentOrg.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []).map((m: any) => ({
        id: m.id,
        role: m.role,
        isActive: m.is_active,
        createdAt: m.created_at,
        user: {
          id: m.app_users?.id || "",
          name: m.app_users?.name,
          email: m.app_users?.email,
          avatarUrl: m.app_users?.avatar_url,
        },
      }));
    },
    enabled: !!currentOrg?.id,
  });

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

  const getRoleBadge = (role: string) => {
    const roleInfo = ORG_ROLES[role as keyof typeof ORG_ROLES];
    return (
      <Badge variant={role === "org_owner" ? "default" : "secondary"}>
        {roleInfo?.label || role}
      </Badge>
    );
  };

  return (
    <OrgLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Usuários da Organização</h1>
            <p className="text-muted-foreground">
              Gerencie os membros de {currentOrg?.name}
            </p>
          </div>
          {isOrgAdmin && (
            <Button>
              <Mail className="h-4 w-4 mr-2" />
              Convidar Usuário
            </Button>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Membros ({members?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : members && members.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Função</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Membro desde</TableHead>
                    {isOrgAdmin && <TableHead className="text-right">Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                            <AvatarImage src={member.user.avatarUrl || undefined} />
                            <AvatarFallback>
                              {getInitials(member.user.name, member.user.email)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium">
                              {member.user.name || "Sem nome"}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {member.user.email}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{getRoleBadge(member.role)}</TableCell>
                      <TableCell>
                        <Badge variant={member.isActive ? "default" : "secondary"}>
                          {member.isActive ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(member.createdAt), "dd MMM yyyy", { locale: ptBR })}
                      </TableCell>
                      {isOrgAdmin && (
                        <TableCell className="text-right">
                          {member.role !== "org_owner" && (
                            <Button variant="ghost" size="sm">
                              Editar
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Nenhum membro encontrado</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </OrgLayout>
  );
}
