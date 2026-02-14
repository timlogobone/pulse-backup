import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ORG_ROLES, ACCOUNT_ROLES } from "@/lib/constants";
import { Loader2, Mail, Link2, Store } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type OrgRole = Database["public"]["Enums"]["org_role"];
type AccountRole = Database["public"]["Enums"]["account_role"];
type EcommerceAccount = Database["public"]["Tables"]["ecommerce_accounts"]["Row"];

interface AccountAssignment {
  accountId: string;
  accountName: string;
  role: AccountRole;
  selected: boolean;
}

interface InviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: EcommerceAccount[];
  onSubmit: (data: {
    email: string | null;
    role: OrgRole;
    accountRoles: Record<string, AccountRole>;
    maxUses: number;
  }) => Promise<void>;
}

export function InviteDialog({ open, onOpenChange, accounts, onSubmit }: InviteDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("org_member");
  const [isReusable, setIsReusable] = useState(false);
  const [maxUses, setMaxUses] = useState(10);
  const [accountAssignments, setAccountAssignments] = useState<AccountAssignment[]>([]);

  useEffect(() => {
    setAccountAssignments(
      accounts.map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        role: "account_member" as AccountRole,
        selected: false,
      }))
    );
  }, [accounts]);

  const resetForm = () => {
    setInviteEmail("");
    setInviteRole("org_member");
    setIsReusable(false);
    setMaxUses(10);
    setAccountAssignments(
      accounts.map((acc) => ({
        accountId: acc.id,
        accountName: acc.name,
        role: "account_member" as AccountRole,
        selected: false,
      }))
    );
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const selectedAccounts = accountAssignments.filter((a) => a.selected);
      const accountRoles: Record<string, AccountRole> = {};
      selectedAccounts.forEach((a) => {
        accountRoles[a.accountId] = a.role;
      });

      await onSubmit({
        email: inviteEmail.trim() || null,
        role: inviteRole,
        accountRoles,
        maxUses: isReusable ? maxUses : 1,
      });

      onOpenChange(false);
      resetForm();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) resetForm(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo Convite</DialogTitle>
          <DialogDescription>
            Crie um convite para adicionar membros à organização
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Reusable link toggle */}
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-primary" />
              <div>
                <Label className="text-sm font-medium">Link reutilizável</Label>
                <p className="text-xs text-muted-foreground">
                  Permite múltiplas pessoas usarem o mesmo link
                </p>
              </div>
            </div>
            <Switch checked={isReusable} onCheckedChange={setIsReusable} />
          </div>

          {isReusable && (
            <div className="space-y-2">
              <Label>Máximo de usos</Label>
              <Input
                type="number"
                min={2}
                max={1000}
                value={maxUses}
                onChange={(e) => setMaxUses(parseInt(e.target.value) || 10)}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Email {isReusable ? "(opcional)" : "(opcional)"}</Label>
            <Input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder={isReusable ? "Deixe vazio para link aberto" : "email@exemplo.com (opcional)"}
            />
            {!inviteEmail.trim() && (
              <p className="text-xs text-muted-foreground">
                Sem email, qualquer pessoa com o link poderá aceitar o convite.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Role na organização</Label>
            <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as OrgRole)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(ORG_ROLES).map(([key, { label }]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {accounts.length > 0 && (
            <>
              <Separator />
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-primary" />
                  <Label>Acesso às contas (opcional)</Label>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {accountAssignments.map((assignment) => (
                    <div
                      key={assignment.accountId}
                      className={`flex items-center justify-between p-3 border rounded-lg transition-colors ${
                        assignment.selected ? "border-primary bg-primary/5" : "border-border"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Checkbox
                          checked={assignment.selected}
                          onCheckedChange={() =>
                            setAccountAssignments((prev) =>
                              prev.map((a) =>
                                a.accountId === assignment.accountId ? { ...a, selected: !a.selected } : a
                              )
                            )
                          }
                        />
                        <span className="font-medium text-sm">{assignment.accountName}</span>
                      </div>
                      {assignment.selected && (
                        <Select
                          value={assignment.role}
                          onValueChange={(v) =>
                            setAccountAssignments((prev) =>
                              prev.map((a) =>
                                a.accountId === assignment.accountId ? { ...a, role: v as AccountRole } : a
                              )
                            )
                          }
                        >
                          <SelectTrigger className="w-36 h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(ACCOUNT_ROLES).map(([key, { label }]) => (
                              <SelectItem key={key} value={key}>
                                {label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => { onOpenChange(false); resetForm(); }}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : isReusable ? (
              <Link2 className="h-4 w-4 mr-2" />
            ) : (
              <Mail className="h-4 w-4 mr-2" />
            )}
            {isReusable ? "Gerar Link" : "Criar Convite"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
