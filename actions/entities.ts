"use server";

import { createClient } from "@/lib/supabase/server";
import { ENTRY_SELECT, normalizeEntries, type RawEntry } from "@/lib/entries";
import type { Entity, Entry } from "@/types";

export async function getCaptureEntities(): Promise<Pick<Entity, "id" | "name" | "type">[]> {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return [];
  const { data, error } = await sb.from("entities")
    .select("id, name, type")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) {
    console.error("[entities] capture suggestions failed:", error);
    return [];
  }
  return data ?? [];
}

export type EntityStats = {
  dropCount: number;
  spendTotal: number;
  spendCurrency: string | null;
  firstSeen: string | null;
  lastSeen: string | null;
  categories: { name: string; count: number }[];
};

export type EntityWithMeta = Entity & {
  dropCount: number;
  spendTotal: number;
  spendCurrency: string | null;
  lastSeen: string | null;
};

/**
 * Every entity of the user with its usage stats — powers the /entities
 * index. One nested query, aggregation in JS.
 */
export async function getEntities(): Promise<EntityWithMeta[]> {
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return [];

  const { data, error } = await sb
    .from("entities")
    .select(
      `id, user_id, name, type,
       entry_entities(entry:entries(id, user_id, occurred_at, amount, currency))`,
    )
    .eq("user_id", user.id)
    .order("name", { ascending: true });

  if (error || !data) {
    console.error("[entities] index query failed:", error);
    return [];
  }

  type Row = Entity & {
    entry_entities?: { entry: { id: string; user_id: string; occurred_at: string; amount: number | null; currency: string | null } | null }[];
  };

  return (data as unknown as Row[]).map((row) => {
    const links = (row.entry_entities ?? [])
      .map((l) => l.entry)
      .filter(
        (e): e is NonNullable<typeof e> =>
          !!e && (e as { user_id: string }).user_id === user.id,
      );

    let spendTotal = 0;
    const currencyCounts = new Map<string, number>();
    let lastSeen: string | null = null;
    for (const e of links) {
      if (e.amount != null) {
        spendTotal += e.amount;
        if (e.currency) {
          currencyCounts.set(e.currency, (currencyCounts.get(e.currency) ?? 0) + 1);
        }
      }
      if (!lastSeen || e.occurred_at > lastSeen) lastSeen = e.occurred_at;
    }

    const { entry_entities: _links, ...entity } = row;
    void _links;
    return {
      ...entity,
      dropCount: links.length,
      spendTotal,
      spendCurrency:
        currencyCounts.size > 0
          ? [...currencyCounts.entries()].sort((a, b) => b[1] - a[1])[0][0]
          : null,
      lastSeen,
    };
  }).sort((a, b) => b.dropCount - a.dropCount || a.name.localeCompare(b.name));
}

export async function getEntityDetails(
  id: string,
): Promise<
  | { ok: true; entity: Entity; entries: Entry[]; stats: EntityStats }
  | { ok: false; error: string }
> {
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in" };

  const { data: entity, error: entityError } = await sb
    .from("entities")
    .select("id, user_id, name, type")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (entityError || !entity) {
    return { ok: false, error: "Entity not found" };
  }

  const { data: links, error: linksError } = await sb
    .from("entry_entities")
    .select(`entry:entries(${ENTRY_SELECT})`)
    .eq("entity_id", id);

  if (linksError) {
    console.error("[entities] history query failed:", linksError);
    return { ok: false, error: "Failed to load history" };
  }

  const raws = ((links ?? []) as unknown as { entry: RawEntry | null }[])
    .map((l) => l.entry)
    .filter(
      (e): e is RawEntry => !!e && (e as RawEntry).user_id === user.id,
    )
    .sort((a, b) => +new Date(b.occurred_at) - +new Date(a.occurred_at));

  const entries = normalizeEntries(raws);

  let spendTotal = 0;
  const currencyCounts = new Map<string, number>();
  const catCounts = new Map<string, number>();
  let firstSeen: string | null = null;
  let lastSeen: string | null = null;

  for (const e of entries) {
    if (e.amount != null) {
      spendTotal += e.amount;
      if (e.currency) {
        currencyCounts.set(e.currency, (currencyCounts.get(e.currency) ?? 0) + 1);
      }
    }
    const cat =
      e.category && typeof e.category !== "string"
        ? e.category.name
        : "misc";
    catCounts.set(cat, (catCounts.get(cat) ?? 0) + 1);
    if (!firstSeen || e.occurred_at < firstSeen) firstSeen = e.occurred_at;
    if (!lastSeen || e.occurred_at > lastSeen) lastSeen = e.occurred_at;
  }

  return {
    ok: true,
    entity: entity as Entity,
    entries,
    stats: {
      dropCount: entries.length,
      spendTotal,
      spendCurrency:
        currencyCounts.size > 0
          ? [...currencyCounts.entries()].sort((a, b) => b[1] - a[1])[0][0]
          : null,
      firstSeen,
      lastSeen,
      categories: [...catCounts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
    },
  };
}

/**
 * Name-only references (digest topEntity, briefing chip) carry no id.
 * Resolve to the entity page id — exact match first, then substring.
 */
export async function getEntityIdByName(
  name: string,
): Promise<{ ok: boolean; id?: string }> {
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return { ok: false };

  const clean = name.trim();
  if (!clean) return { ok: false };

  const { data: exact } = await sb
    .from("entities")
    .select("id")
    .eq("user_id", user.id)
    .ilike("name", clean)
    .limit(1)
    .maybeSingle();
  if (exact) return { ok: true, id: exact.id };

  const { data: fuzzy } = await sb
    .from("entities")
    .select("id")
    .eq("user_id", user.id)
    .ilike("name", `%${clean}%`)
    .limit(1)
    .maybeSingle();
  if (fuzzy) return { ok: true, id: fuzzy.id };

  return { ok: false };
}
