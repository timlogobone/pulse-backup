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
  const [localValue, setLocalValue] = useState<string>("");
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isFocused) {
      // Format value for display
      if (value !== null && value !== undefined && !isNaN(value)) {
        setLocalValue(value.toString().replace(".", ","));
      } else {
        setLocalValue("");
      }
    }
  }, [value, isFocused]);

  const handleFocus = () => {
    setIsFocused(true);
    // Show raw value when focused for easier editing
    if (value !== null && value !== undefined && !isNaN(value)) {
      setLocalValue(value.toString().replace(".", ","));
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    // Normalize: replace comma with dot for parsing
    const normalized = localValue.replace(",", ".");
    const parsed = parseFloat(normalized);
    
    if (!isNaN(parsed)) {
      if (parsed !== value) {
        onChange(parsed);
      }
    } else if (localValue === "" && value !== null) {
      // If cleared, send 0
      onChange(0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      (e.target as HTMLInputElement).blur();
    }
    if (e.key === "Escape") {
      if (value !== null && value !== undefined) {
        setLocalValue(value.toString().replace(".", ","));
      } else {
        setLocalValue("");
      }
      (e.target as HTMLInputElement).blur();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Allow numbers, comma, dot, and minus for negative values
    // This regex allows: digits, one comma OR dot, and optional minus at start
    const rawValue = e.target.value;
    const sanitized = rawValue.replace(/[^\d.,-]/g, "");
    setLocalValue(sanitized);
  };

  const formatDisplay = (): string => {
    if (localValue === "" || localValue === null) return "";
    const normalized = localValue.replace(",", ".");
    const num = parseFloat(normalized);
    if (isNaN(num)) return localValue;
    
    if (type === "currency") {
      return num.toLocaleString("pt-BR", { 
        minimumFractionDigits: 2, 
        maximumFractionDigits: 2 
      });
    }
    if (type === "percent") {
      return num.toLocaleString("pt-BR", { 
        minimumFractionDigits: 1, 
        maximumFractionDigits: 2 
      });
    }
    return num.toLocaleString("pt-BR", { 
      minimumFractionDigits: 0, 
      maximumFractionDigits: 2 
    });
  };

  return (
    <div className={cn("relative", className)}>
      {type === "currency" && (
        <span className={cn(
          "absolute left-2 top-1/2 -translate-y-1/2 text-[10px] pointer-events-none z-10",
          isFocused ? "text-amber-500" : "text-amber-600/60"
        )}>
          R$
        </span>
      )}
      <Input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        value={isFocused ? localValue : formatDisplay()}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        className={cn(
          "h-9 w-full text-center border-0 bg-transparent text-sm tabular-nums font-medium",
          "focus:ring-2 focus:ring-amber-500/50 focus:bg-amber-500/20 rounded-sm",
          "placeholder:text-foreground/30 transition-all duration-150",
          type === "currency" && "pl-7 pr-2",
          type === "percent" && "pr-6",
          disabled && "opacity-50 cursor-not-allowed"
        )}
        placeholder="0"
      />
      {type === "percent" && (
        <span className={cn(
          "absolute right-2 top-1/2 -translate-y-1/2 text-[10px] pointer-events-none z-10",
          isFocused ? "text-amber-500" : "text-amber-600/60"
        )}>
          %
        </span>
      )}
    </div>
  );
}
