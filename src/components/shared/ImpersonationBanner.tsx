import React from "react";
import { useNavigate } from "react-router-dom";
import { useImpersonation } from "@/contexts/ImpersonationContext";
import { ShieldAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ImpersonationBanner() {
  const { isImpersonating, impersonatedOrgName, stopImpersonation } = useImpersonation();
  const navigate = useNavigate();

  if (!isImpersonating) return null;

  const handleStop = () => {
    stopImpersonation();
    navigate("/superadmin");
  };

  return (
    <div className="fixed top-0 left-0 right-0 z-[100] bg-destructive text-destructive-foreground px-4 py-2 flex items-center justify-center gap-3 text-sm font-medium shadow-lg">
      <ShieldAlert className="h-4 w-4 shrink-0" />
      <span>
        Impersonando: <strong>{impersonatedOrgName}</strong>
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="h-6 px-2 text-destructive-foreground hover:bg-destructive-foreground/20"
        onClick={handleStop}
      >
        <X className="h-3 w-3 mr-1" />
        Sair
      </Button>
    </div>
  );
}
