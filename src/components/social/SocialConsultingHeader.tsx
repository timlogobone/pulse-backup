import React from "react";
import { Instagram, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface SocialConsultingHeaderProps {
  accountName: string;
  month: number;
  year: number;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  onSave: () => void;
  isSaving: boolean;
}

const MONTHS = [
  { value: 1, label: "Janeiro" },
  { value: 2, label: "Fevereiro" },
  { value: 3, label: "Março" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Maio" },
  { value: 6, label: "Junho" },
  { value: 7, label: "Julho" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Setembro" },
  { value: 10, label: "Outubro" },
  { value: 11, label: "Novembro" },
  { value: 12, label: "Dezembro" },
];

const currentYear = new Date().getFullYear();
const YEARS = [currentYear - 1, currentYear, currentYear + 1];

export function SocialConsultingHeader({
  accountName,
  month,
  year,
  onMonthChange,
  onYearChange,
  onSave,
  isSaving,
}: SocialConsultingHeaderProps) {
  return (
    <div className="space-y-1">
      {/* Account info line */}
      <div className="flex items-center gap-2 text-sm text-foreground/60">
        <span className="font-medium text-foreground">{accountName}</span>
        <span>·</span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Sincronizado
        </span>
      </div>

      {/* Title row with controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          {/* Instagram icon with pink/magenta gradient */}
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-[#E1306C] via-[#F77737] to-[#FCAF45] shadow-lg">
            <Instagram className="h-5 w-5 text-white" />
          </div>
          <div className="space-y-0.5">
            <h1 className="text-xl font-semibold text-foreground">Social Consulting</h1>
            <p className="text-sm text-foreground/60">Check-in mensal de performance (Instagram)</p>
            <p className="text-xs italic text-foreground/50 pt-1">
              "Instagram bom não é o que cresce. É o que leva gente para o próximo passo."
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Select value={month.toString()} onValueChange={(v) => onMonthChange(parseInt(v))}>
            <SelectTrigger className="w-[120px] h-9 text-sm bg-background border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border">
              {MONTHS.map((m) => (
                <SelectItem key={m.value} value={m.value.toString()}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={year.toString()} onValueChange={(v) => onYearChange(parseInt(v))}>
            <SelectTrigger className="w-[90px] h-9 text-sm bg-background border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border">
              {YEARS.map((y) => (
                <SelectItem key={y} value={y.toString()}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button 
            onClick={onSave} 
            disabled={isSaving}
            size="sm"
            className="h-9 px-4 bg-primary hover:bg-primary/90"
          >
            <Save className="h-4 w-4 mr-1.5" />
            Salvar
          </Button>
        </div>
      </div>
    </div>
  );
}
