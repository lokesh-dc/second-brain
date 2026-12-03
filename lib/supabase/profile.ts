import "server-only";
import { cache } from "react";
import { getRequestContext } from "./request-context";
export type AccountProfile = { name: string; email: string | null; avatarUrl: string | null };
export const getAccountProfile = cache(async (): Promise<AccountProfile> => {
  const { supabase, user } = await getRequestContext();
  if (!user) return { name: "Your profile", email: null, avatarUrl: null };
  const { data } = await supabase.from("user_profiles").select("full_name").eq("id", user.id).maybeSingle();
  return { name: data?.full_name?.trim() || user.name || "Your profile", email: user.email, avatarUrl: user.avatarUrl };
});
