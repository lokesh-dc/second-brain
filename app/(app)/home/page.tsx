import { createClient } from "@/lib/supabase/server";
import { loadEntries } from "@/lib/entries";
import { getHomeWidgets } from "@/actions/home";
import { ENTRIES_PAGE_SIZE } from "@/constants/entries";
import EntriesFeed from "@/components/entries-feed";
import { formatAppDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();

  let firstName = "there";
  if (user) {
    const { data: profile } = await sb
      .from("user_profiles")
      .select("full_name")
      .eq("id", user.id)
      .single();
    if (profile?.full_name) {
      firstName = profile.full_name.split(" ")[0];
    }
  }

  const [entries, widgets] = await Promise.all([
    loadEntries(ENTRIES_PAGE_SIZE),
    getHomeWidgets(),
  ]);
  const dateLabel = formatAppDate(new Date(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <EntriesFeed
      firstName={firstName}
      dateLabel={dateLabel}
      initialEntries={entries}
      widgets={widgets}
    />
  );
}
