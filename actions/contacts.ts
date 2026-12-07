"use server";

import { revalidatePath } from "next/cache";
import { getRequestContext } from "@/lib/supabase/request-context";
import { validateContact, type ContactInput } from "@/lib/contacts";
import type { Contact } from "@/types";

export async function getContacts(tripId?: string): Promise<{ contacts: Contact[]; error?: string }> {
  const { supabase, user } = await getRequestContext();
  if (!user) return { contacts: [], error: "Please sign in." };
  const contacts: Contact[] = [];
  for (let offset = 0; ; offset += 500) {
    let query = supabase.from("contacts").select("*").eq("user_id", user.id).order("name").order("id").range(offset, offset + 499);
    if (tripId) query = query.eq("trip_id", tripId);
    const { data, error } = await query;
    if (error) return { contacts: [], error: "Couldn't load contacts. Please try again." };
    contacts.push(...data as Contact[]);
    if (data.length < 500) return { contacts };
  }
}

export async function saveContact(input: ContactInput, id?: string): Promise<{ contact?: Contact; error?: string }> {
  const parsed = validateContact(input);
  if ("error" in parsed) return parsed;
  const { supabase, user } = await getRequestContext();
  if (!user) return { error: "Please sign in." };
  if (parsed.value.trip_id) {
    const { data, error } = await supabase.from("trips").select("id").eq("id", parsed.value.trip_id).eq("user_id", user.id).maybeSingle();
    if (error || !data) return { error: "That trip is no longer available." };
  }
  const values = { ...parsed.value, updated_at: new Date().toISOString() };
  const query = id
    ? supabase.from("contacts").update(values).eq("id", id).eq("user_id", user.id)
    : supabase.from("contacts").insert({ ...values, user_id: user.id });
  const { data, error } = await query.select("*").maybeSingle();
  if (error || !data) return { error: "Couldn't save this contact." };
  revalidatePath("/contacts"); revalidatePath("/trips/[id]", "page");
  return { contact: data as Contact };
}

export async function deleteContact(id: string): Promise<{ error?: string }> {
  const { supabase, user } = await getRequestContext();
  if (!user) return { error: "Please sign in." };
  const { data, error } = await supabase.from("contacts").delete().eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
  if (error || !data) return { error: "Couldn't delete this contact." };
  revalidatePath("/contacts"); revalidatePath("/trips/[id]", "page");
  return {};
}
