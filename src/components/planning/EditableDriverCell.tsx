import React, { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface EditableDriverCellProps {
  value: number | null;
  type: "currency" | "percent" | "number";
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
}

export function EditableDriverCell({
  value,
  type,
  onChange,
  disabled = false,
  className,
}: EditableDriverCellProps) {
  const [localValue, setLocalValue] = useState<string>(value?.toString() || "");
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setLocalValue(value?.toString() || "");
    }
  }, [value, isFocused]);

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parseFloat(localValue);
    if (!isNaN(parsed) && parsed !== value) {
      onChange(parsed);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      (e.target as HTMLInputElement).blur();
    }
  };

  const formatDisplay = () => {
    if (localValue === "" || localValue === null) return "";
    const num = parseFloat(localValue);
    if (isNaN(num)) return localValue;
    
    if (type === "currency") {
      return num.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    }
    if (type === "percent") {
      return num.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    }
    return num.toLocaleString("pt-BR");
  };

  return (
    <div className={cn("relative", className)}>
      {type === "currency" && (
        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-amber-500/70">
          R$
        </span>
      )}
      <Input
        type="text"
        inputMode="decimal"
        value={isFocused ? localValue : formatDisplay()}
        onChange={(e) => setLocalValue(e.target.value.replace(/[^\d.,]/g, "").replace(",", "."))}
        onFocus={() => setIsFocused(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        className={cn(
          "h-7 w-full text-right border-0 bg-transparent font-mono text-sm",
          "focus:ring-1 focus:ring-amber-500/50 focus:bg-amber-500/10",
          "placeholder:text-muted-foreground/50",
          type === "currency" && "pl-7",
          disabled && "opacity-50 cursor-not-allowed"
        )}
        placeholder="-"
      />
      {type === "percent" && (
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-amber-500/70">
          %
        </span>
      )}
    </div>
  );
}
