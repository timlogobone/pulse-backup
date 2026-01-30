import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useOrg } from "@/contexts/OrgContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Building2, Check, X, AlertCircle, Store } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ORG_TYPES, type OrgType } from "@/lib/constants";

interface SlugCheckResult {
  available: boolean;
  slug: string;
  suggestions: string[];
}

export default function CreateOrgPage() {
  const { user, isLoading: authLoading, hasOrganization, orgLoading, primaryOrg } = useAuth();
  const { organizations, isLoading: orgContextLoading } = useOrg();
  const navigate = useNavigate();
  
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<OrgType>("brand");
  const [customSlug, setCustomSlug] = useState("");
  const [useCustomSlug, setUseCustomSlug] = useState(false);
  const [slugResult, setSlugResult] = useState<SlugCheckResult | null>(null);
  const [isCheckingSlug, setIsCheckingSlug] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Redirect if user already has an organization
  useEffect(() => {
    if (authLoading || orgLoading || orgContextLoading) return;
    
    // User already has organization - redirect them
    if (hasOrganization === true || organizations.length > 0) {
      if (primaryOrg?.status === 'pending') {
        navigate("/onboarding/pending-approval", { replace: true });
      } else {
        navigate("/org", { replace: true });
      }
    }
  }, [authLoading, orgLoading, orgContextLoading, hasOrganization, organizations, primaryOrg, navigate]);

  // Debounced slug check
  useEffect(() => {
    const slugToCheck = useCustomSlug ? customSlug : orgName;
    if (!slugToCheck || slugToCheck.length < 2) {
      setSlugResult(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsCheckingSlug(true);
      try {
        const { data, error } = await supabase.rpc("check_slug_availability", {
          desired_slug: slugToCheck,
        });
        
        if (error) throw error;
        setSlugResult(data as unknown as SlugCheckResult);
      } catch (err) {
        console.error("Error checking slug:", err);
      } finally {
        setIsCheckingSlug(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [orgName, customSlug, useCustomSlug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!orgName.trim()) {
      toast.error("Digite o nome da organização");
      return;
    }

    setIsCreating(true);
    try {
      const { data, error } = await supabase.rpc("create_organization", {
        org_name: orgName.trim(),
        custom_slug: useCustomSlug && customSlug ? customSlug : null,
        p_org_type: orgType,
      });

      if (error) throw error;

      const result = data as { success: boolean; org_id: string; slug: string; status: string };
      
      if (result.success) {
        toast.success("Organização criada com sucesso!");
        navigate("/onboarding/pending-approval");
      }
    } catch (err: any) {
      console.error("Error creating organization:", err);
      toast.error(err.message || "Erro ao criar organização");
    } finally {
      setIsCreating(false);
    }
  };

  const selectSuggestion = (slug: string) => {
    setUseCustomSlug(true);
    setCustomSlug(slug);
  };

  // Show loading while checking org status
  if (authLoading || orgLoading || orgContextLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    navigate("/login");
    return null;
  }

  // If user already has org, the useEffect will redirect them
  if (hasOrganization === true || organizations.length > 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background dark flex items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
            <Building2 className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl">Criar sua Organização</CardTitle>
          <CardDescription>
            Configure sua organização para começar a usar o PULSE
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Org Type Selector */}
            <div className="space-y-3">
              <Label>Tipo de organização</Label>
              <div className="grid grid-cols-2 gap-3">
                {(Object.entries(ORG_TYPES) as [OrgType, typeof ORG_TYPES[OrgType]][]).map(([type, config]) => {
                  const Icon = type === 'agency' ? Building2 : Store;
                  const isSelected = orgType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setOrgType(type)}
                      className={cn(
                        "flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all",
                        isSelected 
                          ? "border-primary bg-primary/10 text-primary" 
                          : "border-border hover:border-muted-foreground/50"
                      )}
                    >
                      <Icon className="h-6 w-6" />
                      <span className="font-medium">{config.label}</span>
                      <span className="text-xs text-muted-foreground text-center">
                        {config.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="orgName">Nome da Organização</Label>
              <Input
                id="orgName"
                type="text"
                placeholder={orgType === 'agency' ? "Ex: Minha Agência, XPTO Growth" : "Ex: Minha Marca, Loja XYZ"}
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                required
                className="input-glow"
              />
            </div>

            {/* Slug Preview */}
            {orgName.length >= 2 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm text-muted-foreground">URL da organização</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 text-xs"
                    onClick={() => setUseCustomSlug(!useCustomSlug)}
                  >
                    {useCustomSlug ? "Usar automático" : "Personalizar"}
                  </Button>
                </div>
                
                {useCustomSlug ? (
                  <div className="space-y-2">
                    <Input
                      type="text"
                      placeholder="minha-organizacao"
                      value={customSlug}
                      onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      className="font-mono text-sm"
                    />
                  </div>
                ) : null}

                <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                  <span className="text-sm text-muted-foreground">pulse.app/</span>
                  <span className="font-mono text-sm font-medium">
                    {isCheckingSlug ? "..." : slugResult?.slug || "..."}
                  </span>
                  
                  {isCheckingSlug ? (
                    <Loader2 className="h-4 w-4 animate-spin ml-auto" />
                  ) : slugResult ? (
                    slugResult.available ? (
                      <Badge variant="outline" className="ml-auto text-green-500 border-green-500/30">
                        <Check className="h-3 w-3 mr-1" />
                        Disponível
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="ml-auto text-red-500 border-red-500/30">
                        <X className="h-3 w-3 mr-1" />
                        Indisponível
                      </Badge>
                    )
                  ) : null}
                </div>

                {/* Suggestions */}
                {slugResult && !slugResult.available && slugResult.suggestions.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Sugestões disponíveis:</p>
                    <div className="flex flex-wrap gap-2">
                      {slugResult.suggestions.map((suggestion) => (
                        <Button
                          key={suggestion}
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs font-mono"
                          onClick={() => selectSuggestion(suggestion)}
                        >
                          {suggestion}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg">
              <AlertCircle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-amber-500">Aprovação pendente</p>
                <p className="text-muted-foreground mt-1">
                  Após criar a organização, ela ficará pendente até ser aprovada pela nossa equipe.
                  Você receberá um e-mail quando for liberada.
                </p>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isCreating || (slugResult && !slugResult.available)}
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Criando...
                </>
              ) : (
                "Criar Organização"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
