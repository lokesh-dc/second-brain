"use server";

import { revalidatePath } from "next/cache";
import { getRequestContext } from "@/lib/supabase/request-context";
import { generateTripItinerary } from "@/lib/ai/trip-planner";
import { assertTripBudget, parseItinerary, parsePreferences, totalBudget, type TripDraft } from "@/lib/trip-planning";
import { appDateKey, shiftDateKey } from "@/lib/dates";

export async function planTrip(input: unknown, previous?: unknown, refinement?: string, refreshResearch = false): Promise<{ draft?: TripDraft; error?: string }> {
  const { user } = await getRequestContext();
  if (!user) return { error: "Please sign in to plan a trip." };
  try {
    if (typeof refreshResearch !== "boolean") return { error: "Invalid research preference." };
    const preferences = parsePreferences(input);
    if (preferences.startDate && preferences.startDate < appDateKey()) return { error: "Choose a future departure date or leave dates flexible." };
    if (refinement !== undefined && (typeof refinement !== "string" || refinement.length > 1500)) return { error: "Keep your change request under 1,500 characters." };
    const previousPlan = previous ? parseItinerary(previous, preferences.days) : undefined;
    const itinerary = await generateTripItinerary(preferences, user.id, previousPlan, refinement, refreshResearch);
    return { draft: { id: crypto.randomUUID(), preferences, itinerary } };
  } catch (error) {
    console.error("[planTrip]", error instanceof Error ? error.message : "Planning failed");
    return { error: error instanceof Error && error.name === "TimeoutError" ? "Travel research took too long. Please try again." : error instanceof Error && !error.message.startsWith("Groq") && !(error instanceof SyntaxError) ? error.message : "Couldn't finish the itinerary. Please try again." };
  }
}

export async function savePlannedTrip(draft: TripDraft): Promise<{ id?: string; error?: string }> {
  const { supabase, user } = await getRequestContext();
  if (!user) return { error: "Please sign in." };
  try {
    if (!draft || typeof draft.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(draft.id)) return { error: "Invalid trip draft." };
    const preferences = parsePreferences(draft.preferences);
    const itinerary = parseItinerary(draft.itinerary, preferences.days);
    assertTripBudget(itinerary, preferences);
    const { data, error } = await supabase.from("trips").insert({
      id: draft.id, user_id: user.id, name: itinerary.title,
      start_date: preferences.startDate || null,
      end_date: preferences.startDate ? shiftDateKey(preferences.startDate, preferences.days - 1) : null,
      budget: totalBudget(preferences), itinerary, planner_preferences: preferences,
    }).select("id").single();
    if (error?.code === "23505") {
      // Retrying after a network interruption must not create a second trip.
      const { data: existing } = await supabase.from("trips").select("id").eq("id", draft.id).eq("user_id", user.id).maybeSingle();
      if (existing) return { id: existing.id };
    }
    if (error || !data) return { error: "Couldn't save this trip. Your draft is still here; please try again." };
    revalidatePath("/trips"); revalidatePath("/trips/[id]", "page");
    return { id: data.id };
  } catch (error) { return { error: error instanceof Error ? error.message : "Couldn't save this plan. Check the itinerary and try again." }; }
}

export async function updateTripPlan(id: string, draft: TripDraft): Promise<{ error?: string }> {
  const { supabase, user } = await getRequestContext();
  if (!user) return { error: "Please sign in." };
  try {
    const preferences = parsePreferences(draft.preferences);
    const itinerary = parseItinerary(draft.itinerary, preferences.days);
    assertTripBudget(itinerary, preferences);
    const { data, error } = await supabase.from("trips").update({ itinerary, planner_preferences: preferences }).eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) return { error: "Couldn't update the itinerary. Please try again." };
    revalidatePath("/trips/[id]", "page");
    return {};
  } catch (error) { return { error: error instanceof Error ? error.message : "Check the itinerary and try again." }; }
}
