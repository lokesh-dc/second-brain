"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { IDEA_STATUSES, type IdeaStatus } from "@/constants/ideas";

async function ownedIdea(id: string) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data, error } = await sb.from("entries")
    .select("id, category:categories(name)")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error || !data) return null;
  const category = Array.isArray(data.category) ? data.category[0] : data.category;
  if (!category?.name?.toLowerCase().includes("idea")) return null;
  return { sb, userId: user.id };
}

export async function saveIdeaDetails(id: string, input: {
  status: IdeaStatus;
  pinned: boolean;
  project: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!IDEA_STATUSES.includes(input.status) || typeof input.pinned !== "boolean" ||
      typeof input.project !== "string" || input.project.length > 120) {
    return { ok: false, error: "Invalid idea details." };
  }
  const owner = await ownedIdea(id);
  if (!owner) return { ok: false, error: "Idea not found." };
  const { error } = await owner.sb.from("idea_details").upsert({
    entry_id: id, user_id: owner.userId, status: input.status,
    pinned: input.pinned, project: input.project.trim(), updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: "Could not save idea details." };
  revalidatePath("/ideas");
  return { ok: true };
}

export async function addIdeaNote(id: string, body: string): Promise<{ ok: boolean; error?: string }> {
  if (typeof body !== "string" || !body.trim() || body.length > 5000) {
    return { ok: false, error: "Write a note of up to 5,000 characters." };
  }
  const owner = await ownedIdea(id);
  if (!owner) return { ok: false, error: "Idea not found." };
  const { error } = await owner.sb.from("idea_notes").insert({
    entry_id: id, user_id: owner.userId, body: body.trim(),
  });
  if (error) return { ok: false, error: "Could not save the note." };
  revalidatePath("/ideas");
  return { ok: true };
}
