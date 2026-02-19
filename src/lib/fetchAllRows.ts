import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type TableName = keyof Database["public"]["Tables"];
const PAGE_SIZE = 1000;

/**
 * Fetches all rows from a Supabase query, automatically paginating
 * past the 1000-row default limit.
 */
export async function fetchAllRows<T = any>(
  tableName: TableName,
  selectFields: string,
  filters: (query: any) => any
): Promise<T[]> {
  let allData: T[] = [];
  let from = 0;
  let hasMore = true;

  while (hasMore) {
    const baseQuery = supabase.from(tableName).select(selectFields);
    const filteredQuery = filters(baseQuery);
    const { data, error } = await filteredQuery.range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    allData = allData.concat(data || []);
    hasMore = (data?.length || 0) === PAGE_SIZE;
    from += PAGE_SIZE;
  }

  return allData;
}
