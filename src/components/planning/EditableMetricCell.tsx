import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Pencil } from "lucide-react";
import { cn } from "@/lib/utils";

interface EditableMetricCellProps {
  value: number | undefined | null;
  onSave: (value: number | null) => void;
  type: "currency" | "percent" | "number" | "multiplier";
  isEditable?: boolean;
  className?: string;
}

function formatDisplayValue(value: number | undefined | null, type: string): string {
  if (value === undefined || value === null) return "-";

  switch (type) {
    case "currency":
      return new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(value);
    case "percent":
      return `${value.toFixed(1)}%`;
    case "multiplier":
      return `${value.toFixed(2)}x`;
    case "number":
      return new Intl.NumberFormat("pt-BR", {
        maximumFractionDigits: 0,
      }).format(value);
    default:
      return String(value);
  }
}

function parseInputValue(input: string, type: string): number | null {
  if (!input || input.trim() === "") return null;

  // Normalize decimal separator
  const normalized = input.replace(",", ".");
  const parsed = parseFloat(normalized);

  if (isNaN(parsed)) return null;
  return parsed;
}

export function EditableMetricCell({
  value,
  onSave,
  type,
  isEditable = true,
  className,
}: EditableMetricCellProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState("");

  const handleStartEdit = () => {
    if (!isEditable) return;
    setInputValue(value?.toString().replace(".", ",") || "");
    setIsEditing(true);
  };

  const handleSave = () => {
    const parsed = parseInputValue(inputValue, type);
    onSave(parsed);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave();
    } else if (e.key === "Escape") {
      setIsEditing(false);
    }
  };

  if (!isEditable) {
    return (
      <span className={cn("tabular-nums", className)}>
        {formatDisplayValue(value, type)}
      </span>
    );
  }

  if (isEditing) {
    return (
      <Input
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        className="h-6 w-20 text-xs text-center px-1"
        autoFocus
      />
    );
  }

  return (
    <button
      onClick={handleStartEdit}
      className={cn(
        "flex items-center justify-center gap-1 px-1 py-0.5 rounded transition-colors",
        "hover:bg-amber-500/20 cursor-pointer group",
        className
      )}
    >
      <span className="tabular-nums">
        {formatDisplayValue(value, type)}
      </span>
      <Pencil className="h-3 w-3 text-amber-500 opacity-0 group-hover:opacity-100 transition-opacity" />
    </button>
  );
}
