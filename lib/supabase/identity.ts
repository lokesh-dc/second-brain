import type { SupabaseClient } from "@supabase/supabase-js";

/** Verify the token using the SDK's cached signing keys; never trust decoded cookies. */
export async function getVerifiedIdentity(supabase: SupabaseClient): Promise<{ id: string; name: string | null; email: string | null; avatarUrl: string | null } | null> {
  const { data, error } = await supabase.auth.getClaims();
  const subject = data?.claims?.sub;
  if (error || typeof subject !== "string" || !subject) return null;
  // Metadata is for display only; authorization uses the verified subject.
  const metadata = data?.claims?.user_metadata ?? {};
  const text = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;
  const avatar = text(metadata.avatar_url) || text(metadata.picture);
  let avatarUrl: string | null = null;
  try { if (avatar && new URL(avatar).protocol === "https:") avatarUrl = avatar; } catch { /* Fall back to initials. */ }
  return { id: subject, name: text(metadata.full_name) || text(metadata.name), email: text(data?.claims?.email), avatarUrl };
}
