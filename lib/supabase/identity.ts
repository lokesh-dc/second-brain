import type { SupabaseClient } from "@supabase/supabase-js";

/** Verify the token using the SDK's cached signing keys; never trust decoded cookies. */
export async function getVerifiedIdentity(supabase: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await supabase.auth.getClaims();
  const subject = data?.claims?.sub;
  if (error || typeof subject !== "string" || !subject) return null;
  return { id: subject };
}
