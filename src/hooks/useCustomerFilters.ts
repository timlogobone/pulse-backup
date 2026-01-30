import { useMemo } from "react";
import { CustomerRFV } from "@/hooks/useCustomerIntelligence";
import { AdvancedFilters } from "@/components/customers/CustomerAdvancedFilters";

// Parse recency filter and check if customer matches
function matchesRecency(customer: CustomerRFV, filter: string | null): boolean {
  if (!filter) return true;
  
  const days = customer.days_since_last_order;
  
  switch (filter) {
    case "0-30":
      return days >= 0 && days <= 30;
    case "15-45":
      return days >= 15 && days <= 45;
    case "31-60":
      return days >= 31 && days <= 60;
    case "61-90":
      return days >= 61 && days <= 90;
    case "91-180":
      return days >= 91 && days <= 180;
    case ">90":
      return days > 90;
    case ">180":
      return days > 180;
    default:
      return true;
  }
}

// Parse frequency filter and check if customer matches
function matchesFrequency(customer: CustomerRFV, filter: string | null): boolean {
  if (!filter) return true;
  
  const orders = customer.total_orders;
  
  switch (filter) {
    case "1":
      return orders === 1;
    case "2":
      return orders === 2;
    case "2+":
      return orders >= 2;
    case "3+":
      return orders >= 3;
    case "3-4":
      return orders >= 3 && orders <= 4;
    case "5+":
      return orders >= 5;
    default:
      return true;
  }
}

// Parse value filter and check if customer matches
function matchesValue(customer: CustomerRFV, filter: string | null): boolean {
  if (!filter) return true;
  
  // Use avg_ticket for ticket-based filters, total_revenue for LTV-based
  const ticket = customer.avg_ticket;
  const ltv = customer.total_revenue;
  
  switch (filter) {
    case "<100":
      return ticket < 100;
    case "100-300":
      return ticket >= 100 && ticket <= 300;
    case "300-500":
      return ticket >= 300 && ticket <= 500;
    case ">150":
      return ticket > 150;
    case ">200":
      return ticket > 200;
    case ">300":
      return ticket > 300;
    case ">500":
      // For high-value filters, use LTV instead of ticket
      return ltv > 500;
    default:
      return true;
  }
}

// Check if customer matches state filter
function matchesStates(customer: CustomerRFV, states: string[]): boolean {
  if (states.length === 0) return true;
  return customer.state ? states.includes(customer.state) : false;
}

// Check if customer matches journey stage filter
function matchesJourney(customer: CustomerRFV, filter: string | null): boolean {
  if (!filter) return true;
  
  const orders = customer.total_orders;
  const days = customer.days_since_last_order;
  
  switch (filter) {
    case "post_1st":
      // 1 order, within last 60 days
      return orders === 1 && days <= 60;
    case "post_2nd":
      // 2 orders, within last 60 days
      return orders === 2 && days <= 60;
    case "hot_base":
      // 2+ orders, active within 30 days
      return orders >= 2 && days <= 30;
    case "cold_base":
      // Any orders, inactive for 90+ days
      return days > 90;
    default:
      return true;
  }
}

export function useCustomerFilters(
  customers: CustomerRFV[],
  advancedFilters: AdvancedFilters,
  searchTerm: string,
  clusterFilter: string | null
) {
  return useMemo(() => {
    let result = customers;

    // Apply cluster filter
    if (clusterFilter) {
      result = result.filter((c) => c.cluster === clusterFilter);
    }

    // Apply search
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      result = result.filter(
        (c) =>
          c.customer_email.toLowerCase().includes(searchLower) ||
          c.customer_name?.toLowerCase().includes(searchLower) ||
          c.city?.toLowerCase().includes(searchLower) ||
          c.state?.toLowerCase().includes(searchLower)
      );
    }

    // Apply advanced filters
    result = result.filter((customer) => {
      return (
        matchesRecency(customer, advancedFilters.recency) &&
        matchesFrequency(customer, advancedFilters.frequency) &&
        matchesValue(customer, advancedFilters.value) &&
        matchesStates(customer, advancedFilters.states) &&
        matchesJourney(customer, advancedFilters.journey)
      );
    });

    return result;
  }, [customers, advancedFilters, searchTerm, clusterFilter]);
}
