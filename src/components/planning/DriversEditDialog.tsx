import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Save } from "lucide-react";
import { PlanDrivers } from "@/hooks/usePlanningData";

interface DriversEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  drivers: PlanDrivers | null;
  onSave: (drivers: Partial<PlanDrivers>) => void;
  isSaving: boolean;
}

const driverFields = [
  { key: "retention_rate", label: "Taxa de Retenção", suffix: "%", placeholder: "Ex: 25" },
  { key: "approval_rate", label: "Taxa de Aprovação", suffix: "%", placeholder: "Ex: 85" },
  { key: "conversion_rate", label: "Taxa de Conversão", suffix: "%", placeholder: "Ex: 2.5" },
  { key: "avg_ticket", label: "Ticket Médio", prefix: "R$", placeholder: "Ex: 250" },
  { key: "cps_media", label: "CPS Mídia", prefix: "R$", placeholder: "Ex: 15" },
];

export function DriversEditDialog({
  open,
  onOpenChange,
  drivers,
  onSave,
  isSaving,
}: DriversEditDialogProps) {
  const [formData, setFormData] = useState<Partial<PlanDrivers>>({});

  useEffect(() => {
    if (drivers) {
      setFormData({
        retention_rate: drivers.retention_rate,
        approval_rate: drivers.approval_rate,
        conversion_rate: drivers.conversion_rate,
        avg_ticket: drivers.avg_ticket,
        cps_media: drivers.cps_media,
      });
    }
  }, [drivers]);

  const handleChange = (key: string, value: string) => {
    const numValue = value === "" ? null : parseFloat(value);
    setFormData((prev) => ({ ...prev, [key]: numValue }));
  };

  const handleSave = () => {
    onSave(formData);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Editar Drivers de Performance</DialogTitle>
          <DialogDescription>
            Configure os indicadores base para cálculos e projeções do ano
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          {driverFields.map((field) => (
            <div key={field.key} className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor={field.key} className="text-right">
                {field.label}
              </Label>
              <div className="col-span-3 relative">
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
        
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
