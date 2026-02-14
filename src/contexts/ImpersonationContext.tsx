import React, { createContext, useContext, useState, useCallback } from "react";

interface ImpersonationContextType {
  isImpersonating: boolean;
  impersonatedOrgId: string | null;
  impersonatedOrgName: string | null;
  startImpersonation: (orgId: string, orgName: string) => void;
  stopImpersonation: () => void;
}

const ImpersonationContext = createContext<ImpersonationContextType>({
  isImpersonating: false,
  impersonatedOrgId: null,
  impersonatedOrgName: null,
  startImpersonation: () => {},
  stopImpersonation: () => {},
});

export function ImpersonationProvider({ children }: { children: React.ReactNode }) {
  const [impersonatedOrgId, setImpersonatedOrgId] = useState<string | null>(() => {
    return sessionStorage.getItem("impersonate_org_id");
  });
  const [impersonatedOrgName, setImpersonatedOrgName] = useState<string | null>(() => {
    return sessionStorage.getItem("impersonate_org_name");
  });

  const startImpersonation = useCallback((orgId: string, orgName: string) => {
    sessionStorage.setItem("impersonate_org_id", orgId);
    sessionStorage.setItem("impersonate_org_name", orgName);
    setImpersonatedOrgId(orgId);
    setImpersonatedOrgName(orgName);
  }, []);

  const stopImpersonation = useCallback(() => {
    sessionStorage.removeItem("impersonate_org_id");
    sessionStorage.removeItem("impersonate_org_name");
    setImpersonatedOrgId(null);
    setImpersonatedOrgName(null);
  }, []);

  return (
    <ImpersonationContext.Provider
      value={{
        isImpersonating: !!impersonatedOrgId,
        impersonatedOrgId,
        impersonatedOrgName,
        startImpersonation,
        stopImpersonation,
      }}
    >
      {children}
    </ImpersonationContext.Provider>
  );
}

export function useImpersonation() {
  return useContext(ImpersonationContext);
}
