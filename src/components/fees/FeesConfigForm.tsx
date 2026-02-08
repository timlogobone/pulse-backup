import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Save, Loader2, AlertCircle, HelpCircle } from "lucide-react";
import { FeeRule, usePaymentFeeRules } from "@/hooks/usePaymentFees";
import { DEFAULT_FEE_RATES, PAYMENT_METHOD_LABELS, ABSORPTION_MODE_LABELS, GATEWAY_LABELS, PaymentMethod, AbsorptionMode } from "@/lib/feesConstants";
import { toast } from "sonner";

interface FeesConfigFormProps {
  onSaved?: () => void;
}

const KNOWN_GATEWAYS = ['PagHiper', 'PayPal V2', 'Appmax', 'Pagar.me V5', 'Mercado Pago'];

export function FeesConfigForm({ onSaved }: FeesConfigFormProps) {
  const { rules, isLoading, upsertRule } = usePaymentFeeRules();
  const [editingRules, setEditingRules] = useState<Record<string, Partial<FeeRule>>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const getDefaultValues = (method: PaymentMethod, gateway: string) => {
    const defaults = DEFAULT_FEE_RATES[method]?.[gateway] || DEFAULT_FEE_RATES[method]?.['default'];
    return {
      base_percent: defaults?.base || 0,
      installments_percent_json: defaults?.installments || {},
    };
  };

  const getExistingRule = (method: PaymentMethod, gateway: string): FeeRule | undefined => {
    return rules.find(r => r.payment_method === method && r.gateway === gateway);
  };

  const getEditingValue = (method: PaymentMethod, gateway: string, field: keyof FeeRule) => {
    const key = `${method}|${gateway}`;
    const editing = editingRules[key];
    if (editing && field in editing) {
      return editing[field];
    }
    const existing = getExistingRule(method, gateway);
    if (existing) {
      return existing[field];
    }
    const defaults = getDefaultValues(method, gateway);
    if (field === 'base_percent') return defaults.base_percent;
    if (field === 'installments_percent_json') return defaults.installments_percent_json;
    if (field === 'absorption_mode') return 'merchant_absorbs';
    if (field === 'hybrid_rule_json') return { merchant_until: 3 };
    if (field === 'customer_surcharge_percent') return 0;
    return null;
  };

  const setEditingValue = (method: PaymentMethod, gateway: string, field: keyof FeeRule, value: unknown) => {
    const key = `${method}|${gateway}`;
    setEditingRules(prev => ({
      ...prev,
      [key]: {
        ...prev[key],
        payment_method: method,
        gateway,
        [field]: value,
      },
    }));
  };

  const handleSave = async (method: PaymentMethod, gateway: string) => {
    const key = `${method}|${gateway}`;
    setSavingKey(key);
    
    try {
      const editing = editingRules[key] || {};
      const existing = getExistingRule(method, gateway);
      const defaults = getDefaultValues(method, gateway);

      await upsertRule.mutateAsync({
        payment_method: method,
        gateway,
        base_percent: (editing.base_percent ?? existing?.base_percent ?? defaults.base_percent) as number,
        installments_percent_json: (editing.installments_percent_json ?? existing?.installments_percent_json ?? defaults.installments_percent_json) as Record<string, number>,
        absorption_mode: (editing.absorption_mode ?? existing?.absorption_mode ?? 'merchant_absorbs') as AbsorptionMode,
        fixed_fee_cents: (editing.fixed_fee_cents ?? existing?.fixed_fee_cents ?? 0) as number,
        hybrid_rule_json: (editing.hybrid_rule_json ?? existing?.hybrid_rule_json ?? { merchant_until: 3 }) as Record<string, unknown>,
        customer_surcharge_percent: (editing.customer_surcharge_percent ?? existing?.customer_surcharge_percent ?? 0) as number,
      });

      toast.success(`Regra salva: ${PAYMENT_METHOD_LABELS[method]} - ${GATEWAY_LABELS[gateway] || gateway}`);
      
      // Clear editing state for this rule
      setEditingRules(prev => {
        const { [key]: _, ...rest } = prev;
        return rest;
      });
      
      onSaved?.();
    } catch (err) {
      console.error("Error saving rule:", err);
      toast.error("Erro ao salvar regra");
    } finally {
      setSavingKey(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full" />
        ))}
      </div>
    );
  }

  const methods: PaymentMethod[] = ['pix', 'credit_card', 'boleto'];

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
          <AlertCircle className="h-4 w-4" />
          <p>
            Configure as taxas do seu gateway para cálculos mais precisos. 
            Os valores padrão são estimativas do mercado.
          </p>
        </div>

        <Accordion type="multiple" className="space-y-2">
          {methods.map(method => {
            const methodGateways = method === 'credit_card' 
              ? KNOWN_GATEWAYS 
              : method === 'pix' 
                ? ['PagHiper', 'Appmax', 'Mercado Pago', 'Pagar.me V5']
                : ['default'];

            return (
              <AccordionItem key={method} value={method} className="border rounded-lg px-4">
                <AccordionTrigger className="py-4">
                  <div className="flex items-center gap-3">
                    <Badge variant={method === 'pix' ? 'default' : 'secondary'}>
                      {PAYMENT_METHOD_LABELS[method]}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {methodGateways.length} gateway(s)
                    </span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-4">
                  <div className="space-y-4">
                    {methodGateways.map(gateway => {
                      const key = `${method}|${gateway}`;
                      const basePercent = getEditingValue(method, gateway, 'base_percent') as number;
                      const absorptionMode = getEditingValue(method, gateway, 'absorption_mode') as AbsorptionMode;
                      const installmentsJson = getEditingValue(method, gateway, 'installments_percent_json') as Record<string, number>;
                      const hybridRuleJson = getEditingValue(method, gateway, 'hybrid_rule_json') as { merchant_until?: number };
                      const merchantUntil = hybridRuleJson?.merchant_until || 3;
                      const customerSurchargePercent = getEditingValue(method, gateway, 'customer_surcharge_percent') as number;
                      const isSaving = savingKey === key;
                      const hasEdits = key in editingRules;

                      return (
                        <Card key={gateway} className={hasEdits ? "ring-2 ring-primary" : ""}>
                          <CardHeader className="py-3 px-4">
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-sm">
                                {GATEWAY_LABELS[gateway] || gateway}
                              </CardTitle>
                              <Button 
                                size="sm" 
                                onClick={() => handleSave(method, gateway)}
                                disabled={isSaving}
                              >
                                {isSaving ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <Save className="h-4 w-4 mr-1" />
                                    Salvar
                                  </>
                                )}
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="py-3 px-4 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label className="text-xs">Taxa Base (%)</Label>
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={basePercent}
                                  onChange={(e) => setEditingValue(method, gateway, 'base_percent', parseFloat(e.target.value) || 0)}
                                  className="h-9"
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-1">
                                  <Label className="text-xs">Absorção</Label>
                                  <Tooltip>
                                    <TooltipTrigger>
                                      <HelpCircle className="h-3 w-3 text-muted-foreground" />
                                    </TooltipTrigger>
                                    <TooltipContent className="max-w-xs">
                                      <p className="text-xs">
                                        <strong>Lojista absorve:</strong> Você paga todas as taxas<br/>
                                        <strong>Cliente paga:</strong> Juros são repassados ao cliente<br/>
                                        <strong>Híbrido:</strong> Você absorve até Nx, cliente paga acima
                                      </p>
                                    </TooltipContent>
                                  </Tooltip>
                                </div>
                                <Select
                                  value={absorptionMode}
                                  onValueChange={(v) => setEditingValue(method, gateway, 'absorption_mode', v)}
                                >
                                  <SelectTrigger className="h-9">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {Object.entries(ABSORPTION_MODE_LABELS).map(([value, label]) => (
                                      <SelectItem key={value} value={value}>{label}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            {/* Customer surcharge configuration - shown for hybrid or customer_pays */}
                            {(absorptionMode === 'hybrid' || absorptionMode === 'customer_pays') && method === 'credit_card' && (
                              <div className="p-3 bg-warning/10 border border-warning/30 rounded-lg space-y-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Label className="text-xs font-medium">% Acréscimo ao Cliente</Label>
                                    <Tooltip>
                                      <TooltipTrigger>
                                        <HelpCircle className="h-3 w-3 text-muted-foreground" />
                                      </TooltipTrigger>
                                      <TooltipContent className="max-w-xs">
                                        <p className="text-xs">
                                          <strong>Taxa fixa de parcelamento</strong> que você cobra do cliente.
                                          <br /><br />
                                          Exemplo: Se você cobra 10%, um pedido de R$ 1.000 terá R$ 100 de acréscimo.
                                          <br /><br />
                                          A diferença entre este valor e a taxa do gateway é sua margem (positiva = lucro).
                                        </p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </div>
                                  <Badge variant={customerSurchargePercent > 0 ? "default" : "outline"} className="text-xs">
                                    {customerSurchargePercent > 0 ? `${customerSurchargePercent}%` : 'Não configurado'}
                                  </Badge>
                                </div>
                                
                                <div className="flex items-center gap-3">
                                  <Input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    max="25"
                                    value={customerSurchargePercent}
                                    onChange={(e) => setEditingValue(method, gateway, 'customer_surcharge_percent', parseFloat(e.target.value) || 0)}
                                    className="h-9 w-24"
                                  />
                                  <span className="text-sm text-muted-foreground">% do subtotal</span>
                                </div>
                                
                                {customerSurchargePercent > 0 && (
                                  <p className="text-xs text-muted-foreground">
                                    Ex: Pedido R$ 1.000 → Acréscimo <strong className="text-foreground">R$ {(1000 * customerSurchargePercent / 100).toFixed(2)}</strong>
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Hybrid rule configuration */}
                            {absorptionMode === 'hybrid' && method === 'credit_card' && (
                              <div className="p-3 bg-muted/50 rounded-lg space-y-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Label className="text-xs font-medium">Regra Híbrida</Label>
                                    <Tooltip>
                                      <TooltipTrigger>
                                        <HelpCircle className="h-3 w-3 text-muted-foreground" />
                                      </TooltipTrigger>
                                      <TooltipContent className="max-w-xs">
                                        <p className="text-xs">
                                          Defina até qual parcela o lojista absorve as taxas. 
                                          Acima desse valor, os juros são repassados ao cliente.
                                        </p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </div>
                                  <Badge variant="outline" className="text-xs">
                                    Lojista até {merchantUntil}x
                                  </Badge>
                                </div>
                                
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>1x</span>
                                    <span>Lojista absorve até: <strong className="text-foreground">{merchantUntil}x</strong></span>
                                    <span>12x</span>
                                  </div>
                                  <Slider
                                    value={[merchantUntil]}
                                    onValueChange={([val]) => setEditingValue(method, gateway, 'hybrid_rule_json', { merchant_until: val })}
                                    min={1}
                                    max={12}
                                    step={1}
                                    className="w-full"
                                  />
                                  <p className="text-xs text-muted-foreground mt-1">
                                    Cliente paga juros a partir de <strong>{merchantUntil + 1}x</strong>
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* Installments for credit card */}
                            {method === 'credit_card' && (
                              <div className="space-y-2">
                                <div className="flex items-center gap-1">
                                  <Label className="text-xs">Taxas por Parcela (%)</Label>
                                  <Tooltip>
                                    <TooltipTrigger>
                                      <HelpCircle className="h-3 w-3 text-muted-foreground" />
                                    </TooltipTrigger>
                                    <TooltipContent className="max-w-xs">
                                      <p className="text-xs">
                                        Configure a taxa MDR específica para cada número de parcelas.
                                        Valores maiores em parcelas longas são normais (10-15% em 12x).
                                      </p>
                                    </TooltipContent>
                                  </Tooltip>
                                </div>
                                <div className="grid grid-cols-4 gap-2">
                                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(inst => {
                                    const isAbsorbed = absorptionMode === 'hybrid' ? inst <= merchantUntil : absorptionMode === 'merchant_absorbs';
                                    return (
                                      <div key={inst} className="space-y-1">
                                        <div className="flex items-center gap-1">
                                          <Label className="text-[10px] text-muted-foreground">{inst}x</Label>
                                          {absorptionMode === 'hybrid' && (
                                            <span className={`text-[8px] ${isAbsorbed ? 'text-orange-500' : 'text-green-500'}`}>
                                              {isAbsorbed ? '(você)' : '(cliente)'}
                                            </span>
                                          )}
                                        </div>
                                        <Input
                                          type="number"
                                          step="0.01"
                                          value={installmentsJson[String(inst)] ?? basePercent + (inst - 1) * 1}
                                          onChange={(e) => {
                                            const newJson = { ...installmentsJson, [String(inst)]: parseFloat(e.target.value) || 0 };
                                            setEditingValue(method, gateway, 'installments_percent_json', newJson);
                                          }}
                                          className="h-8 text-xs tabular-nums"
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>
    </TooltipProvider>
  );
}
