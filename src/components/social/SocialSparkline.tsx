import React from "react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";

interface SocialSparklineProps {
  data: number[];
  color?: string;
  height?: number;
  width?: number;
}

export function SocialSparkline({ 
  data, 
  color = "hsl(var(--primary))", 
  height = 32,
  width = 80 
}: SocialSparklineProps) {
  // Transform data array into chart format
  const chartData = data.map((value, index) => ({
    index,
    value,
  }));

  if (chartData.length === 0) {
    return (
      <div 
        className="bg-muted/30 rounded animate-pulse" 
        style={{ width, height }} 
      />
    );
  }

  return (
    <div style={{ width, height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`sparkline-gradient-${color.replace(/[(),%\s]/g, '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="100%" stopColor={color} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.5}
            fill={`url(#sparkline-gradient-${color.replace(/[(),%\s]/g, '')})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
