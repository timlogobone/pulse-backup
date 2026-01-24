import React, { useState, useEffect, useRef } from "react";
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
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isFocused) {
      setLocalValue(value?.toString() || "");
    }
  }, [value, isFocused]);

  const handleBlur = () => {
    setIsFocused(false);
    const normalized = localValue.replace(",", ".");
    const parsed = parseFloat(normalized);
    if (!isNaN(parsed) && parsed !== value) {
      onChange(parsed);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      (e.target as HTMLInputElement).blur();
    }
    if (e.key === "Escape") {
      setLocalValue(value?.toString() || "");
      (e.target as HTMLInputElement).blur();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Allow numbers, comma, dot, and minus
    const sanitized = e.target.value.replace(/[^\d.,-]/g, "");
    setLocalValue(sanitized);
  };

  const formatDisplay = (): string => {
    if (localValue === "" || localValue === null) return "";
    const normalized = localValue.replace(",", ".");
    const num = parseFloat(normalized);
    if (isNaN(num)) return localValue;
    
    if (type === "currency") {
      return num.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    }
    if (type === "percent") {
      return num.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
    }
    return num.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  };

  return (
    <div className={cn("relative group", className)}>
      {type === "currency" && !isFocused && (
        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-amber-600/70 pointer-events-none">
          R$
        </span>
      )}
      <Input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        value={isFocused ? localValue : formatDisplay()}
        onChange={handleChange}
        onFocus={() => setIsFocused(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        className={cn(
          "h-8 w-full text-right border-0 bg-transparent text-sm tabular-nums",
          "focus:ring-2 focus:ring-amber-500/50 focus:bg-amber-500/20 rounded-none",
          "placeholder:text-foreground/30 transition-colors",
          type === "currency" && !isFocused && "pl-7 pr-2",
          type === "percent" && !isFocused && "pr-6",
          disabled && "opacity-50 cursor-not-allowed"
        )}
        placeholder="0"
      />
      {type === "percent" && !isFocused && (
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-amber-600/70 pointer-events-none">
          %
        </span>
      )}
    </div>
  );
}