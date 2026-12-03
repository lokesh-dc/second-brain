"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createElement, useMemo, useState } from "react";
import { ChevronLeft, Search, X, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import EntryCard from "./entry-card";
import EntrySheet from "./entry-sheet";
import { dayKey, dayLabel } from "./entries-feed";
import { entityIconFor, formatEntityName } from "@/constants/entities";
import { formatCategoryName } from "@/constants/categories";
import { appDateKey, appDateRange, formatAppDate } from "@/lib/dates";
import { deleteEntry, updateEntry } from "@/actions/entries";
import type { Entity, Entry, EntryEditData } from "@/types";

const PERIODS = [{ id: "week", label: "This week" }, { id: "month", label: "This month" }, { id: "year", label: "This year" }, { id: "all", label: "All time" }] as const;

export default function EntityDetailScreen({ entity, entries }: { entity: Entity; entries: Entry[] }) {
  const router = useRouter();
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [period, setPeriod] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const today = appDateKey();
  const start = period === "week" ? appDateKey(appDateRange("this_week").from) : period === "month" ? `${today.slice(0,7)}-01` : period === "year" ? `${today.slice(0,4)}-01` : null;
  const periodEntries = useMemo(() => entries.filter((entry) => !start || (dayKey(entry.occurred_at) >= start && dayKey(entry.occurred_at) <= today)), [entries, start, today]);
  const insights = useMemo(() => {
    const categories = new Map<string, number>();
    const related = new Map<string, { entity: Entity; count: number }>();
    const amounts = new Map<string, number>();
    const days = new Set<string>();
    for (const entry of periodEntries) {
      const cat = formatCategoryName(entry.category?.name);
      categories.set(cat, (categories.get(cat) ?? 0) + 1);
      days.add(dayKey(entry.occurred_at));
      if (entry.amount != null && Number.isFinite(Number(entry.amount))) {
        const currency = entry.currency?.trim().toUpperCase() || "INR";
        amounts.set(currency, (amounts.get(currency) ?? 0) + Number(entry.amount));
      }
      for (const other of new Map((entry.entities ?? []).map((other) => [other.id, other])).values()) {
        if (other.id === entity.id) continue;
        related.set(other.id, { entity: other, count: (related.get(other.id)?.count ?? 0) + 1 });
      }
    }
    return { categories: [...categories].sort((a,b) => b[1]-a[1]), related: [...related.values()].sort((a,b) => b.count-a.count).slice(0,5), amounts: [...amounts], days: days.size };
  }, [periodEntries, entity.id]);
  const visible = useMemo(() => periodEntries.filter((entry) => {
    if (category && formatCategoryName(entry.category?.name) !== category) return false;
    const term = query.trim().toLowerCase();
    return !term || [entry.raw_text, entry.summary ?? "", ...(entry.tags ?? []), ...(entry.entities ?? []).map((other) => other.name)].some((text) => text.toLowerCase().includes(term));
  }), [periodEntries, query, category]);
  const groups = useMemo(() => {
    const days = new Map<string, Entry[]>();
    for (const entry of visible) { const key = dayKey(entry.occurred_at); days.set(key, [...(days.get(key) ?? []), entry]); }
    return [...days];
  }, [visible]);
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
    toast.success("Entry updated");
    router.refresh();
  };


  return <main className="mx-auto max-w-lg px-5 pb-48 pt-8 md:max-w-none md:px-8 md:pb-16 2xl:max-w-[1440px]">
    <Link href="/entities" className="flex w-fit items-center gap-1 text-sm font-medium text-ink-3 hover:text-ink"><ChevronLeft size={18} />Entities</Link>
    <header className="mt-5 rounded-[28px] border border-line bg-white p-5 sm:p-7" style={{ backgroundImage: "radial-gradient(circle at top right, #7f77dd1c, transparent 55%)" }}>
      <div className="flex items-start justify-between gap-4"><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-3">{(entity.type || "Entity").replaceAll("_", " ")} · Your connections</p><h1 className="mt-2 break-words font-display text-[32px] leading-tight tracking-tight text-ink sm:text-[40px]">{formatEntityName(entity.name)}<span className="text-brand">.</span></h1><p className="mt-2 text-sm text-ink-2">Every mention, moment and memory in one place.</p></div><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand">{createElement(entityIconFor(entity.type), { size: 23 })}</span></div>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by time period">{PERIODS.map((item) => <button key={item.id} aria-pressed={period === item.id} onClick={() => setPeriod(item.id)} className={`rounded-full px-3.5 py-2 text-xs font-semibold ${period === item.id ? "bg-ink text-white" : "border border-line bg-white text-ink-2"}`}>{item.label}</button>)}</div>
    </header>
    <section aria-label="Entity insights" className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
      <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-ink-3">Linked drops · selected period</p><p className="mt-2 font-display text-3xl tabular-nums">{periodEntries.length}</p><p className="mt-1 text-xs text-ink-3">{entries.length} all time</p></div>
      <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-ink-3">Active days</p><p className="mt-2 font-display text-3xl tabular-nums">{insights.days}</p><p className="mt-1 text-xs text-ink-3">Days with a mention</p></div>
      <div className="col-span-2 rounded-2xl border border-line bg-white p-4 md:col-span-1"><p className="text-xs text-ink-3">Latest mention in period</p><p className="mt-3 text-lg font-semibold">{periodEntries[0] ? formatAppDate(periodEntries[0].occurred_at, { day: "numeric", month: "short", year: "numeric" }) : "No mentions yet"}</p></div>
    </section>
    {(insights.amounts.length > 0 || insights.related.length > 0) && <section aria-label="Amounts and connections" className="mt-3 grid gap-3 md:grid-cols-2">
      {insights.amounts.length > 0 && <div className="rounded-2xl border border-line bg-white p-4"><h2 className="text-sm font-semibold">Amounts mentioned</h2><p className="mt-1 text-xs text-ink-3">All linked amounts in this period, including transfers</p><div className="mt-4 flex flex-wrap gap-4">{insights.amounts.map(([currency, amount]) => <p key={currency} className="text-xl font-semibold tabular-nums">{new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(amount)} <span className="text-xs text-ink-3">{currency}</span></p>)}</div></div>}
      {insights.related.length > 0 && <div className="rounded-2xl border border-line bg-white p-4"><h2 className="text-sm font-semibold">Often mentioned together</h2><p className="mt-1 text-xs text-ink-3">Connections from the same drops</p><div className="mt-3 flex flex-wrap gap-2">{insights.related.map(({ entity: other, count }) => <Link href={`/entities/${other.id}`} key={other.id} className="flex items-center gap-1.5 rounded-full bg-paper px-3 py-2 text-xs font-medium text-ink-2 hover:text-brand">{formatEntityName(other.name)} <span className="text-ink-3">{count}</span><ArrowUpRight size={12} /></Link>)}</div></div>}
    </section>}
    <section className="mt-8" aria-label="Entity timeline"><div className="flex items-end justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-3">Your timeline</p><h2 className="mt-1 font-display text-[25px]">The mentions<span className="text-brand">.</span></h2></div><p className="text-xs text-ink-3">{visible.length} drops</p></div>
      <div className="relative mt-4"><Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" /><input aria-label="Search linked drops" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search mentions, tags or memories" className="w-full rounded-2xl border border-line bg-white py-3 pl-11 pr-10 text-sm outline-none focus:border-brand" />{query && <button aria-label="Clear search" onClick={() => setQuery("")} className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-3"><X size={16} /></button>}</div>
      {insights.categories.length > 0 && <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by category"><button onClick={() => setCategory("")} aria-pressed={!category} className={`rounded-full px-3 py-1.5 text-xs font-medium ${!category ? "bg-ink text-white" : "border border-line bg-white text-ink-2"}`}>All categories</button>{insights.categories.map(([name,count]) => <button key={name} aria-pressed={category === name} onClick={() => setCategory(category === name ? "" : name)} className={`rounded-full px-3 py-1.5 text-xs font-medium ${category === name ? "bg-ink text-white" : "border border-line bg-white text-ink-2"}`}>{name} · {count}</button>)}</div>}
      {visible.length === 0 ? <div className="mt-5 rounded-2xl border border-dashed border-line px-5 py-12 text-center"><h3 className="font-display text-xl">No mentions here yet.</h3><p className="mt-2 text-sm text-ink-3">Try another period or clear your search and category filters.</p><button onClick={() => { setQuery(""); setCategory(""); setPeriod("all"); }} className="mt-4 text-sm font-semibold text-brand">Show all mentions</button></div> : groups.map(([key, items]) => <section key={key} className="pt-5"><h3 className="py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-3">{dayLabel(key)}</h3><div className="mt-2 grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{items.map((entry) => <EntryCard key={entry.id} entry={entry} onPress={() => { setSelectedEntry(entry); setSheetOpen(true); }} />)}</div></section>)}
    </section>
    <EntrySheet entry={selectedEntry} open={sheetOpen} onClose={() => setSheetOpen(false)} onDelete={handleDelete} onEdit={handleEdit} />
  </main>;
}
