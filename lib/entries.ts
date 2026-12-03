import "server-only";
import { createClient } from "@/lib/supabase/server";
import { ENTRIES_PAGE_SIZE } from "@/constants/entries";
import { Entry } from "@/types";
import { getRequestContext } from "@/lib/supabase/request-context";

export const ENTRY_SELECT = `id, user_id, raw_text, summary, amount, currency, timestamp, occurred_at, tags, subcategory_id,
  subcategory:subcategories(id, user_id, category_id, name),
  category:categories(id, name, icon, is_default),
  entry_entities(entity:entities(id, name, type))`;

export type RawEntry = Entry & {
  entry_entities?: Array<{
    entity?: NonNullable<Entry["entities"]>[number];
  }>;
};

export function normalizeEntries(data: RawEntry[]): Entry[] {
  return data.map((row) => ({
    ...row,
    category:
      row.category && typeof row.category !== "string"
        ? (row.category as Entry["category"])
        : undefined,
    entities: row.entry_entities
      ?.map((ee) => ee.entity)
      .filter((e): e is NonNullable<typeof e> => Boolean(e)),
  }));
}

export async function loadEntries(limit = 200): Promise<Entry[]> {
  const { supabase: sb, user } = await getRequestContext();
  if (!user) return [];

  const { data, error } = await sb
    .from("entries")
    .select(ENTRY_SELECT)
    .eq("user_id", user.id)
    .order("occurred_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    console.error("Error fetching entries:", error);
    return [];
  }

  return normalizeEntries(data as unknown as RawEntry[]);
}

export async function loadEntriesBefore(
  before: string,
  limit = ENTRIES_PAGE_SIZE,
): Promise<Entry[]> {
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return [];

  const { data, error } = await sb
    .from("entries")
    .select(ENTRY_SELECT)
    .eq("user_id", user.id)
    .lt("occurred_at", before)
    .order("occurred_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    console.error("Error fetching older entries:", error);
    return [];
  }

  return normalizeEntries(data as unknown as RawEntry[]);
}

/** Load the complete category history in pages, including older drops. */
export async function loadAllCategoryEntries(): Promise<Entry[]> {
  const { supabase: sb, user } = await getRequestContext();
  if (!user) return [];

  const entries: Entry[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await sb
      .from("entries")
      .select(ENTRY_SELECT)
      .eq("user_id", user.id)
      .order("occurred_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error || !data) {
      console.error("Error fetching category history:", error);
      throw new Error("Could not load category history");
    }
    entries.push(...normalizeEntries(data as unknown as RawEntry[]));
    if (data.length < pageSize) return entries;
  }
}
