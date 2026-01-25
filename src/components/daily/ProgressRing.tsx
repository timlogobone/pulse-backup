import React from "react";
import { cn } from "@/lib/utils";

interface ProgressRingProps {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function ProgressRing({ 
  value, 
  max, 
  size = 44, 
  strokeWidth = 4,
  className 
}: ProgressRingProps) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;
  const center = size / 2;
  
  // Color based on percentage
  const getColor = () => {
    if (pct >= 100) return "stroke-emerald-500";
    if (pct >= 80) return "stroke-blue-500";
    if (pct >= 50) return "stroke-amber-500";
    return "stroke-rose-500";
  };

  return (
    <div className={cn("relative", className)} style={{ width: size, height: size }}>
      <svg 
        width={size} 
        height={size} 
        className="transform -rotate-90"
        viewBox={`0 0 ${size} ${size}`}
      >
        {/* Background circle */}
        <circle 
          r={radius} 
          cx={center} 
          cy={center} 
          className="stroke-muted fill-none" 
          strokeWidth={strokeWidth} 
        />
        {/* Progress circle */}
        <circle 
          r={radius} 
          cx={center} 
          cy={center} 
          className={cn("fill-none transition-all duration-500", getColor())}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>
      {/* Percentage text */}
      <div 
        className="absolute inset-0 flex items-center justify-center"
        style={{ fontSize: size * 0.22 }}
      >
        <span className="tabular-nums font-bold text-foreground">
          {pct.toFixed(0)}%
        </span>
      </div>
    </div>
  );
}
