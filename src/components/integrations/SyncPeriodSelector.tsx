import React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CalendarIcon, Clock, ListOrdered } from "lucide-react";
import { format, differenceInDays, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface SyncPeriodSelectorProps {
  syncFromDate: Date | undefined;
  onSyncFromDateChange: (date: Date | undefined) => void;
  maxMonths?: number;
  chunkSizeDays?: number;
}

export function SyncPeriodSelector({
  syncFromDate,
  onSyncFromDateChange,
  maxMonths = 13,
  chunkSizeDays = 14,
}: SyncPeriodSelectorProps) {
  const today = new Date();
  const maxHistoryDate = subMonths(today, maxMonths);
  
  const syncEstimate = React.useMemo(() => {
    if (!syncFromDate) return null;
    
    const days = differenceInDays(today, syncFromDate);
    const months = Math.round(days / 30 * 10) / 10;
    const chunks = Math.ceil(days / chunkSizeDays);
    const isLongPeriod = days > 30;
    
    return { days, months, chunks, isLongPeriod };
  }, [syncFromDate, chunkSizeDays]);

  const handlePresetClick = (months: number) => {
    onSyncFromDateChange(subMonths(today, months));
  };

  return (
    <div className="space-y-3">
      <Label>Período Histórico</Label>
      
      {/* Preset buttons */}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handlePresetClick(1)}
          className={cn(
            syncEstimate?.months === 1 && "border-primary bg-primary/10"
          )}
        >
          1 mês
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handlePresetClick(3)}
          className={cn(
            syncEstimate?.months && syncEstimate.months >= 2.5 && syncEstimate.months <= 3.5 && "border-primary bg-primary/10"
          )}
        >
          3 meses
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handlePresetClick(6)}
          className={cn(
            syncEstimate?.months && syncEstimate.months >= 5.5 && syncEstimate.months <= 6.5 && "border-primary bg-primary/10"
          )}
        >
          6 meses
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handlePresetClick(12)}
          className={cn(
            syncEstimate?.months && syncEstimate.months >= 11.5 && syncEstimate.months <= 12.5 && "border-primary bg-primary/10"
          )}
        >
          12 meses
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handlePresetClick(13)}
          className={cn(
            "border-amber-500/50 text-amber-600",
            syncEstimate?.months && syncEstimate.months > 12.5 && "border-amber-500 bg-amber-500/10"
          )}
        >
          13 meses (LTV)
        </Button>
      </div>

      {/* Date picker */}
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "w-full justify-start text-left font-normal",
              !syncFromDate && "text-muted-foreground",
              syncEstimate?.isLongPeriod && "border-amber-500/50"
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {syncFromDate 
              ? format(syncFromDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
              : "Selecione uma data inicial"
            }
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={syncFromDate}
            onSelect={onSyncFromDateChange}
            disabled={(date) => date > today || date < maxHistoryDate}
            locale={ptBR}
            initialFocus
            className="pointer-events-auto"
          />
        </PopoverContent>
      </Popover>

      {/* Sync estimate info */}
      {syncEstimate && (
        <div className={cn(
          "rounded-lg border p-3 space-y-2 text-sm",
          syncEstimate.isLongPeriod 
            ? "bg-amber-500/10 border-amber-500/30" 
            : "bg-muted/50"
        )}>
          <div className="flex items-center gap-2 font-medium">
            <Clock className="h-4 w-4" />
            Informações do Período
          </div>
          
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>Período total:</span>
            <span className="font-medium text-foreground">
              {syncEstimate.months.toFixed(1)} meses ({syncEstimate.days} dias)
            </span>
            
            {syncEstimate.isLongPeriod && (
              <>
                <span>Etapas de sync:</span>
                <span className="font-medium text-foreground">
                  {syncEstimate.chunks} chunks de {chunkSizeDays} dias
                </span>
              </>
            )}
          </div>
          
          {syncEstimate.isLongPeriod && (
            <Alert variant="destructive" className="bg-amber-500/10 border-amber-500/50 text-amber-700 mt-2">
              <ListOrdered className="h-4 w-4" />
              <AlertDescription className="text-xs">
                <strong>Período extenso</strong>
                <br />
                A sincronização será processada em {syncEstimate.chunks} etapas automáticas em segundo plano.
                Isso garante que todos os dados sejam importados sem timeout.
              </AlertDescription>
            </Alert>
          )}
          
          {syncEstimate.months >= 12 && (
            <p className="text-xs text-green-600 flex items-center gap-1">
              ✓ Período suficiente para cálculo de LTV 12 meses
            </p>
          )}
        </div>
      )}
      
      <p className="text-xs text-muted-foreground">
        Máximo: {maxMonths} meses de histórico. Períodos longos são sincronizados automaticamente em segundo plano.
      </p>
    </div>
  );
}
