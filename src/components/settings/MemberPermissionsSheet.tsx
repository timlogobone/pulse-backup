import React, { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, Shield } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  FEATURE_PERMISSIONS,
  PERMISSION_GROUPS,
  getEffectivePermissions,
} from "@/lib/permissions";
import { ACCOUNT_ROLES } from "@/lib/constants";
import type { Database } from "@/integrations/supabase/types";

type AccountRole = Database["public"]["Enums"]["account_role"];

interface MemberPermissionsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memberId: string;
  memberName: string | null;
  memberEmail: string | null;
  memberRole: AccountRole;
  currentPermissions: Record<string, boolean> | null;
  onSaved: () => void;
}

export function MemberPermissionsSheet({
  open,
  onOpenChange,
  memberId,
  memberName,
  memberEmail,
  memberRole,
  currentPermissions,
  onSaved,
}: MemberPermissionsSheetProps) {
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const isAdmin = memberRole === "account_admin";

  // Initialize permissions from current overrides
  useEffect(() => {
    if (open) {
      const defaults = getEffectivePermissions(memberRole, null);
      const merged: Record<string, boolean> = {};
      for (const perm of FEATURE_PERMISSIONS) {
        // Show actual override if exists, otherwise the role default
        merged[perm.key] = currentPermissions?.[perm.key] ?? defaults[perm.key] ?? false;
      }
      setPermissions(merged);
    }
  }, [open, memberRole, currentPermissions]);

  const handleToggle = (key: string, checked: boolean) => {
    setPermissions((prev) => ({ ...prev, [key]: checked }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Only save overrides that differ from the role defaults
      const defaults = getEffectivePermissions(memberRole, null);
      const overrides: Record<string, boolean> = {};
      for (const perm of FEATURE_PERMISSIONS) {
        if (permissions[perm.key] !== defaults[perm.key]) {
          overrides[perm.key] = permissions[perm.key];
        }
      }

      const { error } = await supabase
        .from("account_members")
        .update({ permissions: overrides as any })
        .eq("id", memberId);

      if (error) throw error;

      toast.success("Permissões atualizadas!");
      onSaved();
      onOpenChange(false);
    } catch (err: any) {
      console.error("Error saving permissions:", err);
      toast.error(err.message || "Erro ao salvar permissões");
    } finally {
      setSaving(false);
    }
  };

  const roleDefault = getEffectivePermissions(memberRole, null);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Permissões
          </SheetTitle>
          <SheetDescription>
            <span className="font-medium text-foreground">{memberName || memberEmail}</span>
            <br />
            <Badge variant="outline" className="mt-1">
              {ACCOUNT_ROLES[memberRole]?.label || memberRole}
            </Badge>
          </SheetDescription>
        </SheetHeader>

        {isAdmin ? (
          <div className="py-8 text-center text-muted-foreground">
            <Shield className="h-10 w-10 mx-auto mb-3 text-primary/40" />
            <p className="font-medium">Administradores têm acesso total</p>
            <p className="text-sm mt-1">Não é possível restringir permissões de admins.</p>
          </div>
        ) : (
          <div className="space-y-6 py-4">
            {PERMISSION_GROUPS.map((group) => {
              const groupPerms = FEATURE_PERMISSIONS.filter((p) => p.group === group);
              return (
                <div key={group}>
                  <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    {group}
                  </h4>
                  <div className="space-y-3">
                    {groupPerms.map((perm) => {
                      const isOverridden = currentPermissions?.[perm.key] !== undefined &&
                        currentPermissions[perm.key] !== roleDefault[perm.key];
                      return (
                        <div
                          key={perm.key}
                          className="flex items-center justify-between gap-3"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium">{perm.label}</span>
                              {permissions[perm.key] !== roleDefault[perm.key] && (
                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                  customizado
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {perm.description}
                            </p>
                          </div>
                          <Switch
                            checked={permissions[perm.key] ?? false}
                            onCheckedChange={(checked) => handleToggle(perm.key, checked)}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <Separator className="mt-4" />
                </div>
              );
            })}

            <Button onClick={handleSave} disabled={saving} className="w-full">
              {saving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Salvar Permissões
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
