import { createClient } from "@/lib/supabase/server";
import { ENTRY_SELECT, normalizeEntries, type RawEntry } from "@/lib/entries";
import type { IdeaDetails, IdeaNote } from "@/constants/ideas";
import IdeasScreen from "@/components/ideas-screen";

export const dynamic = "force-dynamic";

function getRevisitBefore() {
  return new Date(Date.now() - 14 * 86_400_000).toISOString();
}

export default async function IdeasPage() {
  const revisitBefore = getRevisitBefore();
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  const { data: categories, error: categoryError } = await sb.from("categories")
    .select("id").eq("user_id", user.id).ilike("name", "%idea%");
  if (categoryError) return <IdeasScreen entries={[]} details={[]} notes={[]} revisitBefore={revisitBefore} error />;
  const ids = (categories ?? []).map((category) => category.id);
  if (!ids.length) return <IdeasScreen entries={[]} details={[]} notes={[]} revisitBefore={revisitBefore} />;

  const [entries, details, notes] = await Promise.all([
    sb.from("entries").select(ENTRY_SELECT).eq("user_id", user.id)
      .in("category_id", ids).order("occurred_at", { ascending: false }),
    sb.from("idea_details").select("entry_id, status, pinned, project, updated_at").eq("user_id", user.id),
    sb.from("idea_notes").select("id, entry_id, body, created_at").eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);
  return <IdeasScreen
    entries={normalizeEntries((entries.data ?? []) as unknown as RawEntry[])}
    details={(details.data ?? []) as IdeaDetails[]}
    notes={(notes.data ?? []) as IdeaNote[]}
    revisitBefore={revisitBefore}
    error={Boolean(entries.error || details.error || notes.error)}
  />;
}
