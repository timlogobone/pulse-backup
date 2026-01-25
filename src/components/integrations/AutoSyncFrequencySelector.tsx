import React from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AutoSyncFrequencySelectorProps {
  value: number;
  onChange: (value: number) => void;
}

export function AutoSyncFrequencySelector({ 
  value, 
  onChange 
}: AutoSyncFrequencySelectorProps) {
  return (
    <div className="space-y-2">
      <Label>Frequência de Atualização Automática</Label>
      <Select 
        value={String(value)} 
        onValueChange={(v) => onChange(Number(v))}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="15">A cada 15 minutos</SelectItem>
          <SelectItem value="30">A cada 30 minutos</SelectItem>
          <SelectItem value="60">A cada hora</SelectItem>
          <SelectItem value="0">Desabilitado</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        {value === 0 
          ? "A sincronização automática está desabilitada. Use apenas sincronização manual."
          : `O sistema irá sincronizar automaticamente os dados a cada ${value} minutos.`
        }
      </p>
    </div>
  );
}
