"use client";

import { useMemo, useState } from "react";
import ProfileMenu from "./profile-menu";
import type { AccountProfile } from "@/lib/supabase/profile";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Loader2, Plus, Search, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import EntryCard from "./entry-card";
import EntrySheet from "./entry-sheet";
import HomeWidgets from "./home-widgets";
import { useCapture } from "./capture";
import type { HomeWidgets as HomeWidgetsData } from "@/actions/home";
import { updateEntry, deleteEntry, loadMoreEntries } from "@/actions/entries";
import { formatCategoryName } from "@/constants/categories";
import { ENTRIES_PAGE_SIZE } from "@/constants/entries";
import { Entry, EntryEditData } from "@/types";
import { appDateKey, formatAppDate, shiftDateKey } from "@/lib/dates";

interface EntriesFeedProps {
  profile: AccountProfile;
  firstName: string;
  dateLabel: string;
  initialEntries: Entry[];
  widgets?: HomeWidgetsData | null;
}

const EASE = [0.215, 0.61, 0.355, 1] as const;

export function dayKey(timestamp: string) {
  return appDateKey(timestamp);
}

export function dayLabel(key: string) {
  const today = appDateKey();
  if (key === today) return "Today";
  if (key === shiftDateKey(today, -1)) return "Yesterday";
  return formatAppDate(`${key}T12:00:00+05:30`, {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
}

export default function EntriesFeed({
  firstName,
  profile,
  dateLabel,
  initialEntries,
  widgets,
}: EntriesFeedProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [olderEntries, setOlderEntries] = useState<Entry[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadedAll, setLoadedAll] = useState(false);
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const { open: openCapture } = useCapture();

  const allEntries = useMemo(
    () => [...initialEntries, ...olderEntries],
    [initialEntries, olderEntries],
  );

  const loadOlder = async () => {
    if (loadingOlder || loadedAll) return;
    const before = allEntries[allEntries.length - 1]?.occurred_at;
    if (!before) return;

    setLoadingOlder(true);
    const res = await loadMoreEntries(before);
    setLoadingOlder(false);

    if (!res.ok) {
      toast.error(res.error || "Failed to load older drops");
      return;
    }

    const seen = new Set(allEntries.map((e) => e.id));
    const fresh = (res.entries ?? []).filter((e) => !seen.has(e.id));

    setOlderEntries((prev) => [...prev, ...fresh]);
    if (fresh.length < ENTRIES_PAGE_SIZE) setLoadedAll(true);
  };

  const handleDelete = async (id: string) => {
    const { ok, error } = await deleteEntry(id);

    if (!ok) {
      toast.error(error || "Failed to delete entry");
      return;
    }

    setSheetOpen(false);
    setSelectedEntry(null);
    toast.success("Entry deleted");
    router.refresh();
  };

  const handleEdit = async (id: string, data: EntryEditData) => {
    const { ok, error } = await updateEntry(id, data);

    if (!ok) {
      toast.error(error || "Failed to edit entry");
      return;
    }

    const fallbackCategory = {
      id: data.category.toLowerCase(),
      user_id: "",
      name: data.category,
      is_default: true,
    };

    setSelectedEntry((prev) =>
      prev
        ? {
            ...prev,
            raw_text: data.raw_text,
            summary: data.summary,
            amount: data.amount ?? prev.amount,
            currency: data.currency ?? prev.currency,
            tags: data.tags,
            category:
              prev.category?.name?.toLowerCase() === data.category.toLowerCase()
                ? prev.category
                : fallbackCategory,
            entities: data.entities.map((e, i) => ({
              id: `${prev.id}-${i}`,
              user_id: "",
              name: e.name,
              type: e.type,
            })),
          }
        : prev,
    );

    toast.success("Entry updated");
    router.refresh();
  };

  const categories = useMemo(() => [...new Set(allEntries.map((entry) => formatCategoryName(entry.category?.name)))].sort(), [allEntries]);
  const visibleEntries = useMemo(() => allEntries.filter((entry) => {
    if (categoryFilter && formatCategoryName(entry.category?.name) !== categoryFilter) return false;
    const term = query.trim().toLowerCase();
    return !term || [entry.raw_text, entry.summary ?? "", ...(entry.tags ?? []), ...(entry.entities ?? []).map((entity) => entity.name)].some((value) => value.toLowerCase().includes(term));
  }), [allEntries, query, categoryFilter]);

  const groups = useMemo(() => {
    const byDay = new Map<string, Entry[]>();
    for (const entry of visibleEntries) {
      const key = dayKey(entry.occurred_at);
      const bucket = byDay.get(key);
      if (bucket) bucket.push(entry);
      else byDay.set(key, [entry]);
    }
    return Array.from(byDay.entries()).reduce(
      ({ groups, count }, [key, entries]) => ({
        groups: [
          ...groups,
          { key, label: dayLabel(key), entries, startIndex: count },
        ],
        count: count + entries.length,
      }),
      {
        groups: [] as Array<{
          key: string;
          label: string;
          entries: Entry[];
          startIndex: number;
        }>,
        count: 0,
      },
    ).groups;
  }, [visibleEntries]);

  const openEntry = (entry: Entry) => {
    setSelectedEntry(entry);
    setSheetOpen(true);
  };

  const entryMotionProps = (i: number) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: reduceMotion ? 0 : 0.45,
      delay: reduceMotion ? 0 : Math.min(i * 0.045, 0.36),
      ease: EASE,
    },
  });

  return (
    <main className="mx-auto max-w-lg px-5 pb-48 pt-8 md:max-w-none 2xl:max-w-[1440px] md:px-8 md:pb-16">
      {/* Masthead */}
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-3">
          {dateLabel}
        </p>
        <div className="mt-2 flex items-center justify-between gap-4">
          <h1 className="font-display text-[32px] leading-none tracking-tight text-ink [text-wrap:balance] xl:text-[40px]">
            hey {firstName}
            <span className="text-brand">.</span>
          </h1>
          <div className="flex shrink-0 items-center gap-3">
            <ProfileMenu profile={profile} compact />
            {((widgets?.totalDrops ?? allEntries.length) > 0) && (
              <p className="text-xs font-medium tabular-nums text-ink-3">
                {(widgets?.totalDrops ?? allEntries.length)}{" "}
                {(widgets?.totalDrops ?? allEntries.length) === 1 ? "drop" : "drops"}
              </p>
            )}
            <Link
              href="/search"
              className="hidden items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] md:flex"
            >
              <Search size={14} /> Ask your mind
            </Link>

          </div>
        </div>
        <p className="mt-3 text-sm text-ink-2">A little space for whatever’s on your mind.</p>
      </header>

      <section aria-label="Capture a thought" className="relative mt-6 overflow-hidden rounded-[28px] border border-brand/20 bg-white p-5 sm:p-7" style={{ backgroundImage: "radial-gradient(ellipse at top right, #e9e5fa, transparent 65%)" }}>
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-brand"><Sparkles size={13} /> Make a little room</p>
        <button onClick={openCapture} className="mt-3 flex w-full items-center justify-between gap-5 rounded-2xl py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"><span className="font-display text-[29px] leading-tight text-ink sm:text-[36px]">What’s on your mind<span className="text-brand">?</span></span><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-white"><Plus size={23} /></span></button>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand/10 pt-4"><p className="text-xs leading-relaxed text-ink-2">Write naturally. Mindrop will help organize it.</p><span className="hidden text-[11px] text-ink-3 md:inline">Press <kbd className="rounded border border-line bg-white px-1.5 py-0.5">N</kbd> to drop a thought</span></div>
      </section>

      {allEntries.length === 0 ? (
        /* Empty state */
        <div className="flex flex-col items-center pb-10 pt-16 text-center">
          <h2 className="font-display text-[26px] leading-tight text-ink">
            your mind is <em className="italic text-brand">quiet</em> right now.
          </h2>
          <p className="mt-3 max-w-[30ch] text-sm leading-relaxed text-pretty text-ink-2">
            Your thoughts don’t need a perfect format. Save your first one and it will appear here.
          </p>

          <button
            onClick={openCapture}
            className="mt-8 flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-black/20 transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <Plus size={16} /> Drop your first thought
          </button>
          <p className="mt-3 hidden text-xs font-medium text-ink-3 md:block">
            tip: press N anywhere to capture
          </p>


        </div>
      ) : (
        <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start xl:gap-7">
          <div className="min-w-0">
            <div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-3">Room to look back</p><h2 className="mt-1 font-display text-[26px] text-ink">Your recent drops<span className="text-brand">.</span></h2></div><Link href="/search" className="flex items-center gap-1 text-xs font-semibold text-brand">Search all <ArrowUpRight size={13} /></Link></div>
            <div className="relative mt-4"><Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" /><input aria-label="Filter loaded drops" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find something in these drops" className="w-full rounded-2xl border border-line bg-white py-3 pl-10 pr-10 text-sm outline-none focus:border-brand" />{query && <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-3"><X size={16} /></button>}</div>
            {categories.length > 1 && <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter drops by category"><button aria-pressed={!categoryFilter} onClick={() => setCategoryFilter("")} className={`rounded-full px-3 py-1.5 text-xs font-medium ${!categoryFilter ? "bg-ink text-white" : "border border-line bg-white text-ink-2"}`}>All</button>{categories.map((category) => <button key={category} aria-pressed={categoryFilter === category} onClick={() => setCategoryFilter(categoryFilter === category ? "" : category)} className={`rounded-full px-3 py-1.5 text-xs font-medium ${categoryFilter === category ? "bg-ink text-white" : "border border-line bg-white text-ink-2"}`}>{category}</button>)}</div>}
            {visibleEntries.length === 0 && <div className="mt-5 rounded-2xl border border-dashed border-line p-8 text-center"><p className="text-sm text-ink-2">No matches in the drops loaded here.</p><button onClick={() => { setQuery(""); setCategoryFilter(""); }} className="mt-3 text-xs font-semibold text-brand">Clear filters</button></div>}
            {groups.map((group) => (
              <section key={group.key} className="pt-5">
                {/* Sticky day header */}
                <div className="py-2.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-3">
                    {group.label}
                  </h3>
                </div>

                <div className="mt-2 flex flex-col gap-2.5 md:grid md:grid-cols-2 md:gap-3">
                  {group.entries.map((entry, i) => (
                    <motion.div key={entry.id} {...entryMotionProps(group.startIndex + i)}>
                      <EntryCard entry={entry} onPress={() => openEntry(entry)} />
                    </motion.div>
                  ))}
                </div>
              </section>
            ))}

            {allEntries.length > 0 && (
              <div className="mt-10 flex flex-col items-center gap-2">
                {loadedAll ? (
                  <p className="text-xs font-medium text-ink-3">
                    that&apos;s every drop — nothing older.
                  </p>
                ) : (
                  <button
                    onClick={loadOlder}
                    disabled={loadingOlder}
                    className="flex items-center gap-2 rounded-full border border-line bg-white px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-paper disabled:opacity-60"
                  >
                    {loadingOlder && <Loader2 size={16} className="animate-spin" />}
                    {loadingOlder ? "Loading…" : "View Older Drops"}
                  </button>
                )}
              </div>
            )}
          </div>

          {widgets && <aside className="min-w-0 xl:sticky xl:top-6"><HomeWidgets widgets={widgets} /></aside>}

        </div>
      )}

      <EntrySheet
        entry={selectedEntry}
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onDelete={handleDelete}
        onEdit={handleEdit}
      />
    </main>
  );
}
