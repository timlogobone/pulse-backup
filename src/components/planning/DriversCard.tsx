import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Save, Loader2 } from "lucide-react";
import { usePlanDrivers, PlanDrivers } from "@/hooks/usePlanningData";

interface DriversCardProps {
  year: number;
}

const driverFields = [
  { key: "retention_rate", label: "Taxa de Retenção", suffix: "%", placeholder: "Ex: 25" },
  { key: "approval_rate", label: "Taxa de Aprovação", suffix: "%", placeholder: "Ex: 85" },
  { key: "conversion_rate", label: "Taxa de Conversão", suffix: "%", placeholder: "Ex: 2.5" },
  { key: "avg_ticket", label: "Ticket Médio", prefix: "R$", placeholder: "Ex: 250" },
  { key: "cps_media", label: "CPS Mídia", prefix: "R$", placeholder: "Ex: 15" },
];

export function DriversCard({ year }: DriversCardProps) {
  const { data, isLoading, saveDrivers, isSaving } = usePlanDrivers(year);
  const [formData, setFormData] = useState<Partial<PlanDrivers>>({});
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (data) {
      setFormData({
        retention_rate: data.retention_rate,
        approval_rate: data.approval_rate,
        conversion_rate: data.conversion_rate,
        avg_ticket: data.avg_ticket,
        cps_media: data.cps_media,
      });
      setHasChanges(false);
    }
  }, [data]);

  const handleChange = (key: string, value: string) => {
    const numValue = value === "" ? null : parseFloat(value);
    setFormData((prev) => ({ ...prev, [key]: numValue }));
    setHasChanges(true);
  };

  const handleSave = () => {
    saveDrivers(formData);
    setHasChanges(false);
  };

  if (isLoading) {
    return (
      <Card className="glass-card">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Drivers de Performance</span>
          {hasChanges && (
            <span className="text-xs text-amber-500 font-normal">Alterações não salvas</span>
          )}
        </CardTitle>
        <CardDescription>
          Defina os indicadores base para cálculos e projeções do ano
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {driverFields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={field.key}>{field.label}</Label>
              <div className="relative">
                {field.prefix && (
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                    {field.prefix}
                  </span>
                )}
                <Input
                  id={field.key}
                  type="number"
                  step="0.01"
                  placeholder={field.placeholder}
                  value={formData[field.key as keyof PlanDrivers] ?? ""}
                  onChange={(e) => handleChange(field.key, e.target.value)}
                  className={field.prefix ? "pl-10" : field.suffix ? "pr-10" : ""}
                />
                {field.suffix && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                    {field.suffix}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={handleSave} disabled={isSaving || !hasChanges}>
            {isSaving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Salvar Drivers
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
