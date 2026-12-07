"use server";

import { getRequestContext } from "@/lib/supabase/request-context";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadEntriesBefore } from "@/lib/entries";
import { applyEntryEdit, enrichEntryEdit, classifyAndSave } from "@/lib/ai/classifier";
import { EntryEditData, Entry } from "@/types";
import { appDateKey, isValidDateKey } from "@/lib/dates";

export async function loadMoreEntries(
  before: string,
): Promise<{ ok: boolean; entries?: Entry[]; error?: string }> {
  if (!before) return { ok: false, error: "Missing cursor" };

  const { user } = await getRequestContext();

  if (!user) {
    return { ok: false, error: "You must be logged in to load drops." };
  }

  try {
    const entries = await loadEntriesBefore(before);
    return { ok: true, entries };
  } catch (err) {
    console.error("[loadMoreEntries] failed:", err);
    return { ok: false, error: "Failed to load older drops" };
  }
}

export async function logEntry(
  text: string,
  hintCategories?: string[],
  occurredOn?: string,
  suggestedEntityIds?: string[],
  selectedSubcategoryId?: string,
  tripId?: string,
): Promise<{ ok: boolean; error?: string }> {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "Empty input" };
  if (occurredOn !== undefined && (typeof occurredOn !== "string" || !isValidDateKey(occurredOn) || occurredOn > appDateKey())) {
    return { ok: false, error: "Choose a valid date that isn't in the future." };
  }

  const { supabase: sb, user } = await getRequestContext();

  if (!user) {
    return { ok: false, error: "You must be logged in to save entries." };
  }

  try {
    const hint = (hintCategories ?? [])
      .map((c) => c.trim())
      .filter(Boolean)
      .slice(0, 3);
    const ids = Array.isArray(suggestedEntityIds)
      ? [...new Set(suggestedEntityIds.filter((id): id is string => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))].slice(0, 4)
      : [];
    let entityHints: { name: string; type: string }[] = [];
    if (ids.length) {
      const { data, error } = await sb.from("entities").select("name, type").eq("user_id", user.id).in("id", ids);
      if (error) console.error("[logEntry] entity suggestions lookup failed:", error);
      else entityHints = (data ?? []).filter((entity): entity is { name: string; type: string } =>
        typeof entity.name === "string" && entity.name.length > 0 && entity.name.length <= 120 && typeof entity.type === "string" && entity.type.length > 0 && entity.type.length <= 40,
      );
    }
    let selectedSubcategory: { category: string; name: string } | undefined;
    if (selectedSubcategoryId) {
      const { data: sub, error } = await sb.from("subcategories").select("name, category:categories(name)").eq("id", selectedSubcategoryId).eq("user_id", user.id).maybeSingle();
      const category = sub?.category as unknown as { name: string } | null;
      if (error || !sub || !category) return { ok: false, error: "That subcategory is no longer available." };
      selectedSubcategory = { category: category.name, name: sub.name };
    }
    if (tripId) {
      const { data: trip, error } = await sb.from("trips").select("id").eq("id", tripId).eq("user_id", user.id).maybeSingle();
      if (error || !trip) return { ok: false, error: "That trip is no longer available." };
    }
    await classifyAndSave(sb, trimmed, user.id, hint, occurredOn, entityHints, selectedSubcategory, tripId);
    revalidatePath("/trips");
    revalidatePath("/home");
    revalidatePath("/categories");
    revalidatePath("/entities");
    revalidatePath("/insights");
    revalidatePath("/ideas");
    revalidatePath("/trips/[id]", "page");
    return { ok: true };
  } catch (err) {
    console.error("[logEntry] failed:", err);
    return { ok: false, error: "Failed to log entry" };
  }
}

export async function updateEntry(
  id: string,
  data: EntryEditData,
): Promise<{ ok: boolean; error?: string }> {
  if (!id) return { ok: false, error: "Missing entry id" };
  if (!data.raw_text.trim()) return { ok: false, error: "Empty text" };

  const { supabase: sb, user } = await getRequestContext();

  if (!user) {
    return { ok: false, error: "You must be logged in to edit entries." };
  }

  try {
    // Fast write — apply the user's text + category immediately so the
    // action returns in <1s instead of blocking on the AI classify + embed.
    await applyEntryEdit(sb, id, user.id, data);
    revalidatePath("/home");
    revalidatePath("/categories");
    revalidatePath("/entities");
    revalidatePath("/insights");
    revalidatePath("/ideas");
    revalidatePath("/trips/[id]", "page");

    // Background AI pass: fill in entities, tags, amount, embedding, etc.
    after(async () => {
      try {
        const sb2 = await createClient();
        await enrichEntryEdit(sb2, id, user.id, data);
        revalidatePath("/home");
        revalidatePath("/categories");
        revalidatePath("/entities");
        revalidatePath("/insights");
        revalidatePath("/ideas");
    revalidatePath("/trips/[id]", "page");
      } catch (err) {
        console.error("[updateEntry] background enrichment failed:", err);
      }
    });

    return { ok: true };
  } catch (err) {
    console.error("[updateEntry] failed:", err);
    return { ok: false, error: "Failed to edit entry" };
  }
}

export async function deleteEntry(
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!id) return { ok: false, error: "Missing entry id" };

  const { supabase: sb, user } = await getRequestContext();

  if (!user) {
    return { ok: false, error: "You must be logged in to delete entries." };
  }

  const { error } = await sb
    .from("entries")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    console.error("[deleteEntry] failed:", error);
    return { ok: false, error: "Failed to delete entry" };
  }

  revalidatePath("/home");
  revalidatePath("/categories");
  revalidatePath("/entities");
  revalidatePath("/insights");
  revalidatePath("/ideas");
    revalidatePath("/trips/[id]", "page");
  return { ok: true };
}
