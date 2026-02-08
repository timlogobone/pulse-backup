import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Settings, Truck, CreditCard, Calculator, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface CostSettings {
  enableFreight: boolean;
  enableCardFees: boolean;
  cardFeePercent: number;
}

interface RegionalCostsAccordionProps {
  settings: CostSettings;
  onSettingsChange: (settings: CostSettings) => void;
}

export function RegionalCostsAccordion({
  settings,
  onSettingsChange,
}: RegionalCostsAccordionProps) {
  const handleChange = (key: keyof CostSettings, value: boolean | number) => {
    onSettingsChange({ ...settings, [key]: value });
  };

  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="costs" className="border rounded-lg bg-card/50">
        <AccordionTrigger className="px-4 py-3 hover:no-underline">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Settings className="h-4 w-4" />
            <span>Custos e Margem Real</span>
            {(settings.enableFreight || settings.enableCardFees) && (
              <span className="text-xs text-muted-foreground ml-2">
                ({settings.enableFreight ? "Frete" : ""}{settings.enableFreight && settings.enableCardFees ? " + " : ""}{settings.enableCardFees ? "Taxas" : ""} habilitado)
              </span>
            )}
          </div>
        </AccordionTrigger>
        <AccordionContent className="px-4 pb-4">
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Habilite para calcular a "Margem Real" por UF, descontando custos operacionais além do investimento em ads.
            </p>

            {/* Freight toggle */}
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-500/20">
                  <Truck className="h-4 w-4 text-blue-400" />
                </div>
                <div>
                  <Label htmlFor="freight-toggle" className="text-sm font-medium cursor-pointer">
                    Considerar Frete
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Usa custo médio de frete por UF dos pedidos
                  </p>
                </div>
              </div>
              <Switch
                id="freight-toggle"
                checked={settings.enableFreight}
                onCheckedChange={(v) => handleChange("enableFreight", v)}
              />
            </div>

            {/* Card fees toggle */}
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-purple-500/20">
                  <CreditCard className="h-4 w-4 text-purple-400" />
                </div>
                <div>
                  <Label htmlFor="card-toggle" className="text-sm font-medium cursor-pointer">
                    Considerar Taxas de Cartão
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Aplica percentual sobre o faturamento
                  </p>
                </div>
              </div>
              <Switch
                id="card-toggle"
                checked={settings.enableCardFees}
                onCheckedChange={(v) => handleChange("enableCardFees", v)}
              />
            </div>

            {/* Card fee percentage input */}
            {settings.enableCardFees && (
              <div className="flex items-center gap-3 pl-3">
                <Label htmlFor="card-fee" className="text-sm whitespace-nowrap">
                  Taxa do cartão:
                </Label>
                <div className="relative w-24">
                  <Input
                    id="card-fee"
                    type="number"
                    min={0}
                    max={20}
                    step={0.1}
                    value={settings.cardFeePercent}
                    onChange={(e) => handleChange("cardFeePercent", parseFloat(e.target.value) || 0)}
                    className="pr-6 text-right"
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                    %
                  </span>
                </div>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="h-4 w-4 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-sm">Taxa média cobrada pela operadora do cartão</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            )}

            {/* Formula explanation */}
            {(settings.enableFreight || settings.enableCardFees) && (
              <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                <div className="flex items-start gap-2">
                  <Calculator className="h-4 w-4 text-primary mt-0.5" />
                  <div className="text-xs">
                    <p className="font-medium text-primary mb-1">Fórmula: Margem Real %</p>
                    <p className="text-muted-foreground font-mono">
                      = (Vendas - Ads{settings.enableFreight ? " - Frete" : ""}{settings.enableCardFees ? " - Taxas" : ""}) / Vendas × 100
                    </p>
                    <p className="text-muted-foreground mt-1">
                      Aqui "maior é melhor" (diferente da Margem Ads %)
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
