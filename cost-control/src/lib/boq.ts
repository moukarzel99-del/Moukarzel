import "server-only";
import { createClient } from "@/utils/supabase/server";
import type { BoqItem } from "./import/rows";

const COLUMNS = "revit_element_id, division_code, description, unit, quantity, unit_rate";

/** Every BOQ item of a project, with what the import preview compares. */
export async function getBoqItems(projectId: string): Promise<BoqItem[]> {
  const supabase = await createClient();
  const page = async (from: number, to: number) => {
    const { data, count, error } = await supabase
      .from("boq_items")
      .select(COLUMNS, { count: "exact" })
      .eq("project_id", projectId)
      .order("id")
      .range(from, to);
    if (error) throw new Error(`Could not read the BOQ: ${error.message}`);
    return { data, count: count ?? 0 };
  };

  // Supabase returns a limited number of rows at a time (1,000 unless the project says otherwise)
  const first = await page(0, 999);
  const size = first.data.length;
  const starts = size === 0 ? [] : Array.from({ length: Math.ceil(first.count / size) - 1 }, (_, i) => (i + 1) * size);
  const rest = await Promise.all(starts.map((from) => page(from, from + size - 1)));
  return [first, ...rest].flatMap(({ data }) => data);
}
