"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Subcategory } from "@/types";

export async function getCategoryOptions(): Promise<{ categories: { id: string; name: string }[]; subcategories: Subcategory[] }> {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { categories: [], subcategories: [] };
  const [categories, subcategories] = await Promise.all([
    sb.from("categories").select("id,name").eq("user_id", user.id).order("name"),
    sb.from("subcategories").select("id,user_id,category_id,name").eq("user_id", user.id).order("name"),
  ]);
  if (categories.error || subcategories.error) throw new Error("Could not load categories");
  return { categories: categories.data ?? [], subcategories: subcategories.data ?? [] };
}

export async function createCategory(name: string, parentId?: string): Promise<{ ok: boolean; error?: string }> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean || clean.length > 80) return { ok: false, error: "Enter a name up to 80 characters." };
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in first." };
  if (parentId) {
    const { data: parent } = await sb.from("categories").select("id").eq("id", parentId).eq("user_id", user.id).maybeSingle();
    if (!parent) return { ok: false, error: "Category not found." };
    const { error } = await sb.from("subcategories").insert({ user_id: user.id, category_id: parentId, name: clean });
    if (error) return { ok: false, error: error.code === "23505" ? "This subcategory already exists." : "Could not create subcategory." };
  } else {
    const { data, error: lookupError } = await sb.from("categories").select("name").eq("user_id", user.id);
    if (lookupError) return { ok: false, error: "Could not check existing categories." };
    if ((data ?? []).some((c) => c.name.trim().toLowerCase() === clean.toLowerCase())) return { ok: false, error: "This category already exists." };
    const { error } = await sb.from("categories").insert({ user_id: user.id, name: clean, is_default: false });
    if (error) return { ok: false, error: "Could not create category." };
  }
  revalidatePath("/categories");
  return { ok: true };
}
