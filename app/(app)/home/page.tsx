import { getRequestContext } from "@/lib/supabase/request-context";
import { loadEntries } from "@/lib/entries";
import { getHomeWidgets } from "@/actions/home";
import { ENTRIES_PAGE_SIZE } from "@/constants/entries";
import EntriesFeed from "@/components/entries-feed";
import { formatAppDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { supabase: sb, user } = await getRequestContext();

  let firstName = "there";
  const profilePromise = user
    ? sb
      .from("user_profiles")
      .select("full_name")
      .eq("id", user.id)
      .single()
    : Promise.resolve({ data: null });

  const [entries, widgets, { data: profile }] = await Promise.all([
    loadEntries(ENTRIES_PAGE_SIZE),
    getHomeWidgets(),
    profilePromise,
  ]);
  if (profile?.full_name) firstName = profile.full_name.split(" ")[0];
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
