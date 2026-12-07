"use server";

import { revalidatePath } from "next/cache";
import { getRequestContext } from "@/lib/supabase/request-context";
import { ENTRY_SELECT, normalizeEntries, type RawEntry } from "@/lib/entries";
import { isValidDateKey } from "@/lib/dates";
import type { Trip } from "@/types";

export async function getTrips() {
  const { supabase, user } = await getRequestContext();
  if (!user) return { trips: [] as Trip[], userId: "", error: "Please sign in." };
  const { data, error } = await supabase.from("trips").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
  return { trips: (data ?? []) as Trip[], userId: user.id, error: error ? "Couldn't load trips." : undefined };
}

export async function createTrip(input: { name: string; startDate: string; endDate: string; budget: string }) {
  const { supabase, user } = await getRequestContext();
  if (!user) return { error: "Please sign in." };
  const name = input.name.trim();
  const budget = input.budget.trim() ? Number(input.budget) : null;
  if (!name || name.length > 120 || (input.startDate && !isValidDateKey(input.startDate)) || (input.endDate && !isValidDateKey(input.endDate)) || (input.startDate && input.endDate && input.endDate < input.startDate) || (budget !== null && (!Number.isFinite(budget) || budget < 0))) return { error: "Check the name, dates and budget." };
  const { data, error } = await supabase.from("trips").insert({ user_id: user.id, name, start_date: input.startDate || null, end_date: input.endDate || null, budget }).select("*").single();
  if (error) return { error: "Couldn't create this trip." };
  revalidatePath("/trips");
  revalidatePath("/trips/[id]", "page");
  return { trip: data as Trip };
}

export async function setTripEnded(id: string, ended: boolean) {
  const { supabase, user } = await getRequestContext();
  if (!user) return { error: "Please sign in." };
  const { data, error } = await supabase.from("trips").update({ ended_at: ended ? new Date().toISOString() : null }).eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
  if (error || !data) return { error: "Couldn't update this trip." };
  revalidatePath("/trips");
  revalidatePath("/trips/[id]", "page");
  return {};
}

export async function assignTrip(entryId: string, tripId: string | null) {
  const { supabase, user } = await getRequestContext();
  if (!user) return { error: "Please sign in." };
  if (tripId) {
    const { data, error } = await supabase.from("trips").select("id").eq("id", tripId).eq("user_id", user.id).maybeSingle();
    if (error || !data) return { error: "Trip not found." };
  }
  const { data, error } = await supabase.from("entries").update({ trip_id: tripId }).eq("id", entryId).eq("user_id", user.id).select("id").maybeSingle();
  if (error || !data) return { error: "Couldn't update this drop." };
  revalidatePath("/trips");
  revalidatePath("/trips/[id]", "page"); revalidatePath("/home");
  return {};
}

export async function getTripEntries() {
  const { supabase, user } = await getRequestContext();
  if (!user) return { entries: [], error: "Please sign in." };
  const all: RawEntry[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("entries").select(ENTRY_SELECT).eq("user_id", user.id).order("occurred_at", { ascending: false }).order("id").range(offset, offset + 499);
    if (error) return { entries: [], error: "Couldn't load drops." };
    all.push(...(data as unknown as RawEntry[]));
    if (data.length < 500) break;
  }
  return { entries: normalizeEntries(all) };
}
