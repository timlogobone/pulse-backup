import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ORG_ROLES, formatDate } from "@/lib/constants";
import { Copy, Trash2, Link2, Users } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type OrgRole = Database["public"]["Enums"]["org_role"];
type AccountRole = Database["public"]["Enums"]["account_role"];
type InvitationStatus = Database["public"]["Enums"]["invitation_status"];

export interface Invitation {
  id: string;
  email: string | null;
  role: OrgRole;
  status: InvitationStatus;
  createdAt: string;
  expiresAt: string | null;
  accountRoles: Record<string, AccountRole>;
  token: string | null;
  maxUses: number;
  usesCount: number;
}

const STATUS_MAP: Record<InvitationStatus, { label: string; className: string }> = {
  pending: { label: "Pendente", className: "badge-warning" },
  accepted: { label: "Aceito", className: "badge-success" },
  expired: { label: "Expirado", className: "badge-danger" },
  revoked: { label: "Revogado", className: "badge-danger" },
};

interface InvitesTableProps {
  invitations: Invitation[];
  onCopyLink: (invite: Invitation) => void;
  onRevoke: (inviteId: string) => void;
}

export function InvitesTable({ invitations, onCopyLink, onRevoke }: InvitesTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Email / Tipo</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Usos</TableHead>
          <TableHead>Contas</TableHead>
          <TableHead>Criado em</TableHead>
          <TableHead className="w-[100px]"></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {invitations.map((invite) => {
          const isReusable = invite.maxUses > 1;
          const isPending = invite.status === "pending";
          
          return (
            <TableRow key={invite.id}>
              <TableCell>
                <div className="flex items-center gap-2">
                  {isReusable && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <Link2 className="h-4 w-4 text-primary shrink-0" />
                        </TooltipTrigger>
                        <TooltipContent>Link reutilizável</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  <span className="font-medium">
                    {invite.email || (
                      <span className="text-muted-foreground italic">Link aberto</span>
                    )}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <Badge variant="outline">
                  {ORG_ROLES[invite.role]?.label || invite.role}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant="outline" className={STATUS_MAP[invite.status]?.className}>
                  {STATUS_MAP[invite.status]?.label || invite.status}
                </Badge>
              </TableCell>
              <TableCell>
                {isReusable ? (
                  <div className="flex items-center gap-1 text-sm">
                    <Users className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{invite.usesCount}/{invite.maxUses}</span>
                  </div>
                ) : (
                  <span className="text-muted-foreground text-sm">
                    {invite.usesCount > 0 ? "1/1" : "0/1"}
                  </span>
                )}
              </TableCell>
              <TableCell>
                {Object.keys(invite.accountRoles).length > 0 ? (
                  <Badge variant="secondary">
                    {Object.keys(invite.accountRoles).length} conta(s)
                  </Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground text-sm">
                {formatDate(invite.createdAt)}
              </TableCell>
              <TableCell>
                <div className="flex gap-1">
                  {isPending && (
                    <>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => onCopyLink(invite)}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Copiar link</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() => onRevoke(invite.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Revogar convite</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </>
                  )}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
