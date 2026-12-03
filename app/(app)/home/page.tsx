import { getAccountProfile } from "@/lib/supabase/profile";
import { loadEntries } from "@/lib/entries";
import { getHomeWidgets } from "@/actions/home";
import { ENTRIES_PAGE_SIZE } from "@/constants/entries";
import EntriesFeed from "@/components/entries-feed";
import { formatAppDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [entries, widgets, profile] = await Promise.all([
    loadEntries(ENTRIES_PAGE_SIZE), getHomeWidgets(), getAccountProfile(),
  ]);
  const firstName = profile.name === "Your profile" ? "there" : profile.name.split(" ")[0];
  const dateLabel = formatAppDate(new Date(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <EntriesFeed
      firstName={firstName}
      profile={profile}
      dateLabel={dateLabel}
      initialEntries={entries}
      widgets={widgets}
    />
  );
}
