/**
 * Adaptive Statistical Projection System
 * 
 * This utility calculates revenue projections using different methods
 * based on the day of the month:
 * - Days 1-7: Weighted recent trend (60%) + historical average (40%)
 * - Days 8-15: Weighted moving average (recent days have more weight)
 * - Days 16+: Simple average (stable statistical base)
 */

export interface ProjectionResult {
  mtd: number;
  base: number;
  pessimistic: number;
  optimistic: number;
  dailyAvg: number;
  stdDev: number;
  confidence: number; // 0-1 scale
  method: "historical" | "weighted_recent" | "weighted_moving" | "simple_average";
  daysWithData: number;
}

export interface DailyRevenueData {
  date: string;
  revenue: number;
}

/**
 * Calculate the weighted moving average with more weight on recent days
 */
function weightedMovingAverage(values: number[]): number {
  if (values.length === 0) return 0;
  
  // Create weights that increase linearly for more recent values
  const weights = values.map((_, i) => 1 + (i / values.length));
  const weightedSum = values.reduce((acc, v, i) => acc + v * weights[i], 0);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  
  return weightedSum / totalWeight;
}

/**
 * Calculate percentile value from sorted array
 */
function percentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  const index = Math.floor(sortedValues.length * p);
  return sortedValues[Math.min(index, sortedValues.length - 1)];
}

/**
 * Calculate standard deviation
 */
function standardDeviation(values: number[], mean: number): number {
  if (values.length === 0) return 0;
  const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Main projection calculation function
 */
export function calculateProjection(
  dailyData: DailyRevenueData[],
  currentDay: number,
  daysInMonth: number,
  historicalDailyAvg?: number // Average daily revenue from same month last year
): ProjectionResult {
  // Filter days with positive revenue
  const daysWithRevenue = dailyData.filter(d => d.revenue > 0);
  const revenueValues = daysWithRevenue.map(d => d.revenue);
  const daysWithData = revenueValues.length;
  
  // Calculate MTD total
  const mtd = revenueValues.reduce((sum, v) => sum + v, 0);
  
  // No data case: use historical or return zero projection
  if (daysWithData === 0) {
    const dailyEstimate = historicalDailyAvg || 0;
    const remaining = daysInMonth - currentDay;
    return {
      mtd: 0,
      base: dailyEstimate * daysInMonth,
      pessimistic: dailyEstimate * daysInMonth * 0.8,
      optimistic: dailyEstimate * daysInMonth * 1.2,
      dailyAvg: dailyEstimate,
      stdDev: 0,
      confidence: historicalDailyAvg ? 0.3 : 0,
      method: "historical",
      daysWithData: 0,
    };
  }
  
  // Calculate statistics
  const simpleAvg = mtd / daysWithData;
  const sorted = [...revenueValues].sort((a, b) => a - b);
  const p25 = percentile(sorted, 0.25);
  const p75 = percentile(sorted, 0.75);
  const stdDev = standardDeviation(revenueValues, simpleAvg);
  
  // Determine projection method based on day of month
  let projectedDaily: number;
  let method: ProjectionResult["method"];
  
  if (currentDay <= 7) {
    // Early month: use weighted recent + historical blend
    const last3Days = revenueValues.slice(-3);
    const recentAvg = last3Days.length > 0 
      ? last3Days.reduce((a, b) => a + b, 0) / last3Days.length 
      : simpleAvg;
    
    if (historicalDailyAvg && historicalDailyAvg > 0) {
      // 60% recent trend, 40% historical
      projectedDaily = recentAvg * 0.6 + historicalDailyAvg * 0.4;
    } else {
      projectedDaily = recentAvg;
    }
    method = "weighted_recent";
  } else if (currentDay <= 15) {
    // Mid-month: weighted moving average
    projectedDaily = weightedMovingAverage(revenueValues);
    method = "weighted_moving";
  } else {
    // Late month: simple average (stable statistical base)
    projectedDaily = simpleAvg;
    method = "simple_average";
  }
  
  const daysRemaining = daysInMonth - currentDay;
  
  // Calculate projections
  const baseProjection = mtd + projectedDaily * daysRemaining;
  const pessimisticProjection = mtd + p25 * daysRemaining;
  const optimisticProjection = mtd + p75 * daysRemaining;
  
  // Calculate confidence score (higher when std dev is lower relative to mean)
  const coefficientOfVariation = simpleAvg > 0 ? stdDev / simpleAvg : 1;
  const confidence = Math.max(0, Math.min(1, 1 - coefficientOfVariation));
  
  return {
    mtd,
    base: baseProjection,
    pessimistic: pessimisticProjection,
    optimistic: optimisticProjection,
    dailyAvg: projectedDaily,
    stdDev,
    confidence,
    method,
    daysWithData,
  };
}

/**
 * Get a human-readable label for the projection method
 */
export function getMethodLabel(method: ProjectionResult["method"]): string {
  switch (method) {
    case "historical":
      return "Histórico";
    case "weighted_recent":
      return "Tendência Recente";
    case "weighted_moving":
      return "Média Ponderada";
    case "simple_average":
      return "Média Simples";
    default:
      return "Desconhecido";
  }
}
