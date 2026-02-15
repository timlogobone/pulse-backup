export interface TicketRange {
  key: string;
  label: string;
  min: number;
  max: number;
}

export const DEFAULT_BREAKPOINTS = [0, 100, 250, 500, 1000];

export const PRESETS = [
  { label: "Baixo ticket", breakpoints: [0, 50, 100, 200, 500] },
  { label: "Médio ticket", breakpoints: [0, 100, 250, 500, 1000] },
  { label: "Alto ticket", breakpoints: [0, 250, 500, 1000, 3000] },
];

function formatLabel(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(0)}k`;
  return value.toString();
}

export function breakpointsToRanges(breakpoints: number[]): TicketRange[] {
  const sorted = [...new Set(breakpoints)].sort((a, b) => a - b);
  if (sorted.length < 2) return [];

  return sorted.map((val, i) => {
    const next = sorted[i + 1];
    if (next === undefined) {
      return { key: `r_${val}_plus`, label: `${formatLabel(val)}+`, min: val, max: Infinity };
    }
    return { key: `r_${val}_${next}`, label: `${formatLabel(val)}-${formatLabel(next)}`, min: val, max: next };
  });
}

export function parseBreakpointsInput(input: string): number[] | null {
  const nums = input
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => !isNaN(n) && n >= 0);

  const unique = [...new Set(nums)].sort((a, b) => a - b);

  // Single number = treat as step increment (0 to 5x)
  if (unique.length === 1 && unique[0] > 0) {
    const step = unique[0];
    return Array.from({ length: 6 }, (_, i) => i * step);
  }

  return unique.length >= 2 ? unique : null;
}
