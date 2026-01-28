import { parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

const SAO_PAULO_TZ = "America/Sao_Paulo";

/**
 * Returns the start of day in São Paulo timezone as an ISO string with offset.
 * This ensures queries include the correct UTC range for São Paulo dates.
 */
export function getStartOfDayInSaoPaulo(date: Date): string {
  const spDateStr = formatInTimeZone(date, SAO_PAULO_TZ, "yyyy-MM-dd");
  return `${spDateStr}T00:00:00-03:00`;
}

/**
 * Returns the end of day in São Paulo timezone as an ISO string with offset.
 * This ensures queries include the correct UTC range for São Paulo dates.
 */
export function getEndOfDayInSaoPaulo(date: Date): string {
  const spDateStr = formatInTimeZone(date, SAO_PAULO_TZ, "yyyy-MM-dd");
  return `${spDateStr}T23:59:59-03:00`;
}

/**
 * Extracts the date (yyyy-MM-dd) from a timestamp in São Paulo timezone.
 * Use this to group orders by date in the correct local timezone.
 */
export function extractDateInSaoPaulo(orderDate: string): string {
  return formatInTimeZone(parseISO(orderDate), SAO_PAULO_TZ, "yyyy-MM-dd");
}

/**
 * Formats a date string to São Paulo timezone for display.
 */
export function formatDateInSaoPaulo(date: Date, formatStr: string): string {
  return formatInTimeZone(date, SAO_PAULO_TZ, formatStr);
}
