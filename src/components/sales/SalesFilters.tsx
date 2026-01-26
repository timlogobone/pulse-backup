import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { X, Filter } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SalesFiltersProps {
  categories: string[];
  paymentMethods: string[];
  selectedCategory: string | null;
  selectedPaymentMethod: string | null;
  onCategoryChange: (category: string | null) => void;
  onPaymentMethodChange: (method: string | null) => void;
  isLoading?: boolean;
}

export function SalesFilters({
  categories,
  paymentMethods,
  selectedCategory,
  selectedPaymentMethod,
  onCategoryChange,
  onPaymentMethodChange,
  isLoading,
}: SalesFiltersProps) {
  const hasActiveFilters = selectedCategory || selectedPaymentMethod;

  const clearAllFilters = () => {
    onCategoryChange(null);
    onPaymentMethodChange(null);
  };

  return (
    <Card className="border-border/50 bg-card/50">
      <CardContent className="py-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Filter className="h-4 w-4" />
            <span className="text-sm font-medium">Filtros:</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Category Filter */}
            <div className="flex items-center gap-2">
              <Label htmlFor="category-filter" className="text-sm text-muted-foreground whitespace-nowrap">
                Categoria:
              </Label>
              <Select
                value={selectedCategory || "all"}
                onValueChange={(value) => onCategoryChange(value === "all" ? null : value)}
                disabled={isLoading}
              >
                <SelectTrigger id="category-filter" className="w-[180px] h-9 bg-background">
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border z-50">
                  <SelectItem value="all">Todas as categorias</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Payment Method Filter */}
            <div className="flex items-center gap-2">
              <Label htmlFor="payment-filter" className="text-sm text-muted-foreground whitespace-nowrap">
                Pagamento:
              </Label>
              <Select
                value={selectedPaymentMethod || "all"}
                onValueChange={(value) => onPaymentMethodChange(value === "all" ? null : value)}
                disabled={isLoading}
              >
                <SelectTrigger id="payment-filter" className="w-[180px] h-9 bg-background">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border z-50">
                  <SelectItem value="all">Todos os métodos</SelectItem>
                  {paymentMethods.map((method) => (
                    <SelectItem key={method} value={method}>
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active Filters & Clear */}
          {hasActiveFilters && (
            <div className="flex items-center gap-2 ml-auto">
              {selectedCategory && (
                <Badge variant="secondary" className="gap-1">
                  {selectedCategory}
                  <X
                    className="h-3 w-3 cursor-pointer hover:text-destructive"
                    onClick={() => onCategoryChange(null)}
                  />
                </Badge>
              )}
              {selectedPaymentMethod && (
                <Badge variant="secondary" className="gap-1">
                  {selectedPaymentMethod}
                  <X
                    className="h-3 w-3 cursor-pointer hover:text-destructive"
                    onClick={() => onPaymentMethodChange(null)}
                  />
                </Badge>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="text-muted-foreground hover:text-foreground"
              >
                Limpar filtros
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
