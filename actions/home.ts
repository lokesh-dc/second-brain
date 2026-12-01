"use server";

import { createClient } from "@/lib/supabase/server";
import { Digest } from "@/types";
import { appDateRange, formatAppDate } from "@/lib/dates";

export type HomeWidgets = {
  todayCount: number;
  weekCount: number;
  monthSpend: number;
  monthSpendCurrency: string;
  monthLabel: string;
  topCategory: { name: string; count: number } | null;
  totalDrops: number;
  briefing: {
    narrative: string;
    generated_at: string;
    biggestExpense?: Digest["raw_data"]["biggestExpense"];
    topEntity?: Digest["raw_data"]["topEntity"];
  } | null;
};

/**
 * Lightweight dashboard data for /home. One bounded entries query
 * (last 30 days) + one cached digest read — never triggers AI regen,
 * so the home page stays fast even with a cold digest cache.
 */
export async function getHomeWidgets(): Promise<HomeWidgets> {
  const fallback: HomeWidgets = {
    todayCount: 0,
    weekCount: 0,
    monthSpend: 0,
    monthSpendCurrency: "INR",
    monthLabel: formatAppDate(new Date(), { month: "long" }),
    topCategory: null,
    totalDrops: 0,
    briefing: null,
  };

  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return fallback;

  const now = new Date();
  const todayRange = appDateRange("today", now);
  const weekRange = appDateRange("this_week", now);
  const monthRange = appDateRange("this_month", now);
  const startOfToday = new Date(todayRange.from);
  const startOfWeek = new Date(weekRange.from);
  const monthStart = new Date(monthRange.from);
  const rollingCutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const cutoff = new Date(
    Math.min(rollingCutoff.getTime(), monthStart.getTime()),
  ).toISOString();

  const [{ data: rows, error }, { data: cachedDigest }] = await Promise.all([
    sb
      .from("entries")
      .select("timestamp, occurred_at, created_at, amount, currency, category:categories(name)")
      .eq("user_id", user.id)
      .gte("occurred_at", cutoff)
      .order("occurred_at", { ascending: false })
      .limit(500),
    sb
      .from("digests")
      .select("narrative, generated_at, raw_data")
      .eq("user_id", user.id)
      .eq("period", "today")
      .maybeSingle(),
  ]);

  if (error || !rows) {
    console.error("[home] widgets entries query failed:", error);
  }

  type Row = {
    timestamp: string;
    occurred_at: string;
    created_at: string;
    amount: number | null;
    currency: string | null;
    category: { name: string } | { name: string }[] | null;
  };

  const list = (rows ?? []) as unknown as Row[];
  const catCounts = new Map<string, number>();
  let todayCount = 0;
  let weekCount = 0;
  let monthSpend = 0;
  let monthSpendCurrency = "INR";
  const currencyCounts = new Map<string, number>();

  for (const r of list) {
    const ts = new Date(r.occurred_at);
    const raw = Array.isArray(r.category) ? r.category[0] : r.category;
    const catName = raw?.name ?? "misc";

    catCounts.set(catName, (catCounts.get(catName) ?? 0) + 1);

    if (ts >= startOfToday) todayCount += 1;
    if (ts >= startOfWeek) weekCount += 1;

    if (catName.toLowerCase().includes("expense") && ts >= monthStart && r.amount != null) {
      monthSpend += r.amount;
      if (r.currency) {
        currencyCounts.set(r.currency, (currencyCounts.get(r.currency) ?? 0) + 1);
      }
    }
  }

  if (currencyCounts.size > 0) {
    monthSpendCurrency = [...currencyCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  }

  let topCategory: HomeWidgets["topCategory"] = null;
  for (const [name, count] of catCounts) {
    if (!topCategory || count > topCategory.count) topCategory = { name, count };
  }

  // Total drops for the masthead (cheap exact count, no row data).
  const { count: totalDrops } = await sb
    .from("entries")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  let briefing: HomeWidgets["briefing"] = null;
  if (cachedDigest) {
    const generatedAt = new Date(cachedDigest.generated_at).getTime();
    const ageH = (Date.now() - generatedAt) / 3_600_000;
    // Same staleness rules as getDigest, evaluated against the entries
    // already fetched above: yesterday's digest or one predating new drops
    // shows the "generate" CTA instead of stale text.
    const predatesToday = generatedAt < startOfToday.getTime();
    const hasNewer = list.some(
      (r) => new Date(r.created_at).getTime() > generatedAt,
    );
    if (ageH < 24 && !predatesToday && !hasNewer && typeof cachedDigest.narrative === "string") {
      const raw = cachedDigest.raw_data as Digest["raw_data"] | null;
      briefing = {
        narrative: cachedDigest.narrative,
        generated_at: cachedDigest.generated_at,
        biggestExpense: raw?.biggestExpense,
        topEntity: raw?.topEntity,
      };
    }
  }

  return {
    todayCount,
    weekCount,
    monthSpend,
    monthSpendCurrency,
    monthLabel: formatAppDate(now, { month: "long" }),
    topCategory,
    totalDrops: totalDrops ?? list.length,
    briefing,
  };
}
