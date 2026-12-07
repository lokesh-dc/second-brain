"use client";

import FormModal from "@/components/form-modal";

import { useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, ChevronLeft, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { createCategory } from "@/actions/categories";
import EntryCard from "./entry-card";
import { dayKey, dayLabel } from "./entries-feed";
import { formatCategoryName, getCategoryConfig } from "@/constants/categories";
import { appDateKey, appDateRange, formatAppDate } from "@/lib/dates";
import type { Entry, Subcategory } from "@/types";

type Period = "week" | "month" | "year" | "all";
const PERIODS: { id: Period; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
  { id: "all", label: "All time" },
];

export default function CategoryDetail({ name, categoryId, subcategories, entries, onBack, onOpenEntry }: {
  name: string;
  categoryId: string;
  subcategories: Subcategory[];
  entries: Entry[];
  onBack: () => void;
  onOpenEntry: (entry: Entry) => void;
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [newSubcategory, setNewSubcategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [subcategoryFilter, setSubcategoryFilter] = useState("");
  const [period, setPeriod] = useState<Period>("month");
  const [query, setQuery] = useState("");
  const config = getCategoryConfig(name);
  const Icon = config.icon;
  const today = appDateKey();
  const start = period === "week" ? appDateKey(appDateRange("this_week").from)
    : period === "month" ? `${today.slice(0, 7)}-01`
    : period === "year" ? `${today.slice(0, 4)}-01` : null;

  const periodEntries = useMemo(() => entries.filter((entry) => {
    const key = dayKey(entry.occurred_at);
    return !start || (key >= start && key <= today);
  }), [entries, start, today]);
  const insights = useMemo(() => {
    const days = new Set<string>();
    const topics = new Map<string, { label: string; count: number }>();
    const currencies = new Map<string, number>();
    for (const entry of periodEntries) {
      days.add(dayKey(entry.occurred_at));
      const seen = new Set<string>();
      for (const label of [...(entry.entities ?? []).map((entity) => entity.name), ...(entry.tags ?? [])]) {
        const clean = label.trim();
        const key = clean.toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const existing = topics.get(key);
        topics.set(key, { label: existing?.label ?? clean, count: (existing?.count ?? 0) + 1 });
      }
      if (entry.amount != null && Number.isFinite(Number(entry.amount))) {
        const currency = entry.currency?.trim().toUpperCase() || "INR";
        currencies.set(currency, (currencies.get(currency) ?? 0) + Number(entry.amount));
      }
    }
    return { days: days.size, topics: [...topics.values()].sort((a, b) => b.count - a.count).slice(0, 5), currencies: [...currencies] };
  }, [periodEntries]);
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = subcategoryFilter ? periodEntries.filter((entry) => entry.subcategory_id === subcategoryFilter) : periodEntries;
    if (!term) return filtered;
    return filtered.filter((entry) => [entry.raw_text, entry.summary ?? "", ...(entry.tags ?? []), ...(entry.entities ?? []).map((entity) => entity.name)].some((value) => value.toLowerCase().includes(term)));
  }, [periodEntries, query, subcategoryFilter]);
  const groups = useMemo(() => {
    const byDay = new Map<string, Entry[]>();
    for (const entry of visible) {
      const key = dayKey(entry.occurred_at);
      byDay.set(key, [...(byDay.get(key) ?? []), entry]);
    }
    return [...byDay.entries()].map(([key, items]) => ({ key, items }));
  }, [visible]);
  const latest = periodEntries[0];
  const periodLabel = PERIODS.find((item) => item.id === period)!.label;

  return (
    <main className="mx-auto max-w-lg px-5 pb-48 pt-8 md:max-w-none 2xl:max-w-[1440px] md:px-8 md:pb-16">
      <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-ink-3 transition-colors hover:text-ink" aria-label="Back to categories"><ChevronLeft size={18} /> Categories</button>
      <header className="mt-5 overflow-hidden rounded-[28px] border border-line bg-white p-5 sm:p-7" style={{ backgroundImage: `radial-gradient(circle at top right, ${config.accent}1c, transparent 55%)` }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-3">Your collection</p>
            <h1 className="mt-2 font-display text-[32px] leading-tight tracking-tight text-ink sm:text-[40px]">{formatCategoryName(name)}<span style={{ color: config.accent }}>.</span></h1>
            <p className="mt-1 text-sm text-ink-2">A little perspective on everything you’ve saved here.</p>
          </div>
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${config.accent}1a`, color: config.accent }}><Icon size={23} /></span>
        </div>
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by time period">
          {PERIODS.map((item) => <button key={item.id} onClick={() => setPeriod(item.id)} aria-pressed={period === item.id} className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${period === item.id ? "bg-ink text-white" : "border border-line bg-white/80 text-ink-2 hover:text-ink"}`}>{item.label}</button>)}
        </div>
      </header>

      <section aria-label="Category insights" className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs font-medium text-ink-3">Drops · {periodLabel.toLowerCase()}</p><p className="mt-2 font-display text-[30px] leading-none tabular-nums text-ink">{periodEntries.length}</p><p className="mt-2 text-xs text-ink-3">{entries.length} all time</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs font-medium text-ink-3">Active days</p><p className="mt-2 font-display text-[30px] leading-none tabular-nums text-ink">{insights.days}</p><p className="mt-2 text-xs text-ink-3">Days with a drop</p></div>
        <div className="col-span-2 rounded-2xl border border-line bg-white p-4 md:col-span-1"><p className="text-xs font-medium text-ink-3">Latest drop</p><p className="mt-2 flex items-center gap-2 text-base font-semibold text-ink"><CalendarDays size={16} style={{ color: config.accent }} />{latest ? formatAppDate(latest.occurred_at, { day: "numeric", month: "short", year: "numeric" }) : "No drops yet"}</p><p className="mt-2 text-xs text-ink-3">{periodLabel}</p></div>
      </section>

      {(insights.topics.length > 0 || insights.currencies.length > 0) && <section className="mt-3 grid gap-3 md:grid-cols-2" aria-label="More insights">
        {insights.topics.length > 0 && <div className="rounded-2xl border border-line bg-white p-4"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-ink">Your frequent topics</h2><ArrowUpRight size={16} className="text-ink-3" /></div><p className="mt-1 text-xs text-ink-3">People, places and tags in your drops</p><div className="mt-4 flex flex-wrap gap-2">{insights.topics.map((topic) => <span key={topic.label.toLowerCase()} className="rounded-full bg-paper px-3 py-1.5 text-xs font-medium text-ink-2">{topic.label} <span className="ml-1 text-ink-3">{topic.count}</span></span>)}</div></div>}
        {insights.currencies.length > 0 && <div className="rounded-2xl border border-line bg-white p-4"><h2 className="text-sm font-semibold text-ink">Amounts logged</h2><p className="mt-1 text-xs text-ink-3">Sum of amounts in this period</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">{insights.currencies.map(([currency, amount]) => <p key={currency} className="text-lg font-semibold tabular-nums text-ink">{new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(amount)} <span className="text-xs font-medium text-ink-3">{currency}</span></p>)}</div></div>}
      </section>}

      {categoryId !== "uncategorized" && <section className="mt-5 rounded-2xl border border-line bg-white p-4" aria-label="Subcategories">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-ink">Subcategories</h2><p className="mt-1 text-xs text-ink-3">Organize your drops your way</p></div><button onClick={() => setAdding(!adding)} className="flex items-center gap-1 text-xs font-semibold text-brand"><Plus size={15} /> Add</button></div>
        <FormModal open={adding} title="Add subcategory" onClose={() => { if (!busy) setAdding(false); }}><form onSubmit={async (event) => { event.preventDefault(); if (!newSubcategory.trim() || busy) return; setBusy(true); try { const result = await createCategory(newSubcategory, categoryId); if (!result.ok) { toast.error(result.error); return; } setNewSubcategory(""); setAdding(false); toast.success("Subcategory created"); router.refresh(); } catch { toast.error("Could not create subcategory"); } finally { setBusy(false); } }} className="flex gap-2"><input autoFocus value={newSubcategory} onChange={(event) => setNewSubcategory(event.target.value)} maxLength={80} placeholder="Subcategory name" aria-label="New subcategory name" className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-brand" /><button disabled={busy || !newSubcategory.trim()} className="rounded-xl bg-brand px-4 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Adding…" : "Add"}</button></form></FormModal>
        <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => setSubcategoryFilter("")} aria-pressed={!subcategoryFilter} className={`rounded-full px-3 py-1.5 text-xs font-medium ${!subcategoryFilter ? "bg-ink text-white" : "bg-paper text-ink-2"}`}>All</button>{subcategories.map((sub) => <button key={sub.id} onClick={() => setSubcategoryFilter(sub.id)} aria-pressed={subcategoryFilter === sub.id} className={`rounded-full px-3 py-1.5 text-xs font-medium ${subcategoryFilter === sub.id ? "bg-ink text-white" : "bg-paper text-ink-2"}`}>{sub.name} · {periodEntries.filter((entry) => entry.subcategory_id === sub.id).length}</button>)}</div>
        {subcategories.some((sub) => periodEntries.some((entry) => entry.subcategory_id === sub.id && entry.amount != null)) && <div className="mt-4 border-t border-line pt-3"><p className="text-xs font-semibold text-ink-2">Amounts by subcategory</p><div className="mt-2 space-y-2">{subcategories.map((sub) => { const totals = new Map<string, number>(); for (const entry of periodEntries) { if (entry.subcategory_id !== sub.id || entry.amount == null || !Number.isFinite(Number(entry.amount))) continue; const currency = entry.currency?.trim().toUpperCase() || "INR"; totals.set(currency, (totals.get(currency) ?? 0) + Number(entry.amount)); } if (!totals.size) return null; return <div key={sub.id} className="flex flex-wrap justify-between gap-2 text-xs"><span className="text-ink-2">{sub.name}</span><span className="font-semibold tabular-nums text-ink">{[...totals].map(([currency, amount]) => `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(amount)} ${currency}`).join(" · ")}</span></div>; })}</div></div>}
        {subcategories.length === 0 && <p className="mt-3 text-xs text-ink-3">Add a subcategory, then assign it when editing a drop.</p>}
      </section>}
      <section className="mt-8" aria-label="Category drops">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-3">Your timeline</p><h2 className="mt-1 font-display text-[25px] text-ink">The drops<span style={{ color: config.accent }}>.</span></h2></div><span className="text-xs font-medium text-ink-3">{visible.length} {visible.length === 1 ? "drop" : "drops"}</span></div>
        <div className="relative mt-4"><Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search drops, people or tags" aria-label="Search category drops" className="w-full rounded-2xl border border-line bg-white py-3 pl-11 pr-10 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-ink-3" />{query && <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-3"><X size={16} /></button>}</div>
        {visible.length === 0 ? <div className="rounded-2xl border border-dashed border-line px-5 py-12 text-center"><h3 className="font-display text-xl text-ink">{query ? "No matching drops." : "Nothing here yet."}</h3><p className="mt-2 text-sm text-ink-3">{query ? "Try another search or clear it to see your drops." : "Try another time period to explore your collection."}</p>{period !== "all" && !query && entries.length > 0 && <button onClick={() => setPeriod("all")} className="mt-4 text-sm font-semibold text-brand">See all drops</button>}</div> : groups.map((group) => <div key={group.key} className="pt-5"><h3 className="py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-3">{dayLabel(group.key)}</h3><div className="mt-2 flex flex-col gap-2.5 md:grid md:grid-cols-2 md:gap-3 2xl:grid-cols-3">{group.items.map((entry) => <EntryCard key={entry.id} entry={entry} onPress={() => onOpenEntry(entry)} />)}</div></div>)}
      </section>
    </main>
  );
}
