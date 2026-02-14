import React from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Mail, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/contexts/OrgContext";

export function OrgAdminShortcuts() {
  const { currentOrg } = useOrg();

  const { data } = useQuery({
    queryKey: ["org-admin-shortcuts", currentOrg?.id],
    queryFn: async () => {
      if (!currentOrg) return { pendingInvites: 0, activeMembers: 0 };

      const [invitesRes, membersRes] = await Promise.all([
        supabase
          .from("invitations")
          .select("*", { count: "exact", head: true })
          .eq("org_id", currentOrg.id)
          .eq("invite_status", "pending"),
        supabase
          .from("org_members")
          .select("*", { count: "exact", head: true })
          .eq("org_id", currentOrg.id)
          .eq("is_active", true),
      ]);

      return {
        pendingInvites: invitesRes.count || 0,
        activeMembers: membersRes.count || 0,
      };
    },
    enabled: !!currentOrg,
    staleTime: 60000,
  });

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <Button variant="outline" size="sm" asChild>
        <Link to="/org/invites" className="gap-1.5">
          <Mail className="h-3.5 w-3.5" />
          Convites
          {(data?.pendingInvites ?? 0) > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px] tabular-nums">
              {data?.pendingInvites}
            </Badge>
          )}
        </Link>
      </Button>
      <Button variant="outline" size="sm" asChild>
        <Link to="/org/users" className="gap-1.5">
          <Users className="h-3.5 w-3.5" />
          Membros
          <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px] tabular-nums">
            {data?.activeMembers ?? 0}
          </Badge>
        </Link>
      </Button>
    </div>
  );
}
