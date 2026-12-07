"use client";

import FormModal from "@/components/form-modal";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import CategoryDetail from "./category-detail";
import { toast } from "sonner";
import { ArrowUpRight, Plus, Search, X } from "lucide-react";
import { createCategory } from "@/actions/categories";
import { formatAppDate } from "@/lib/dates";
import EntrySheet from "./entry-sheet";
import { deleteEntry, updateEntry } from "@/actions/entries";
import { getCategoryConfig, formatCategoryName, ALL_CATEGORY_NAMES } from "@/constants/categories";
import { CategoryWithCount } from "@/lib/categories";
import { Entry, EntryEditData, Subcategory } from "@/types";

interface CategoriesScreenProps {
  categories: CategoryWithCount[];
  entries: Entry[];
  subcategories: Subcategory[];
}

const EASE = [0.215, 0.61, 0.355, 1] as const;

function entryCategoryId(entry: Entry): string | null {
  if (entry.category_id) return entry.category_id;
  const c = entry.category;
  if (c && typeof c !== "string") return c.id;
  return null;
}

function dropLabel(n: number) {
  return `${n} ${n === 1 ? "drop" : "drops"}`;
}

export default function CategoriesScreen({
  categories,
  entries,
  subcategories,
}: CategoriesScreenProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [creatingBusy, setCreatingBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"count" | "name" | "recent">("count");
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  const uncategorizedCount = useMemo(
    () => entries.filter((e) => !entryCategoryId(e)).length,
    [entries],
  );

  const categoryCards = useMemo(() => {
    const stats = new Map<string, { count: number; latest: string | null }>();
    for (const entry of entries) {
      const id = entryCategoryId(entry) ?? "uncategorized";
      const current = stats.get(id) ?? { count: 0, latest: null };
      current.count += 1;
      if (!current.latest || entry.occurred_at > current.latest) current.latest = entry.occurred_at;
      stats.set(id, current);
    }
    const cards = categories.map((category) => ({
      id: category.id,
      name: formatCategoryName(category.name),
      count: stats.get(category.id)?.count ?? 0,
      latest: stats.get(category.id)?.latest ?? null,
    }));
    if (uncategorizedCount) cards.push({ id: "uncategorized", name: "Uncategorized", count: uncategorizedCount, latest: stats.get("uncategorized")?.latest ?? null });
    const term = query.trim().toLowerCase();
    return cards.filter((card) => card.name.toLowerCase().includes(term)).sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "recent") return (b.latest ?? "").localeCompare(a.latest ?? "") || a.name.localeCompare(b.name);
      return b.count - a.count || a.name.localeCompare(b.name);
    });
  }, [categories, entries, query, sortBy, uncategorizedCount]);
  const activeCategories = useMemo(() => new Set(entries.map(entryCategoryId).filter(Boolean)).size + (uncategorizedCount ? 1 : 0), [entries, uncategorizedCount]);

  const total = entries.length;

  const selected = selectedId
    ? selectedId === "uncategorized"
      ? { id: "uncategorized", name: "Uncategorized" }
      : categories.find((c) => c.id === selectedId) ?? null
    : null;

  const selectedEntries = useMemo(() => {
    if (!selectedId) return [];
    if (selectedId === "uncategorized")
      return entries.filter((e) => !entryCategoryId(e));
    return entries.filter((e) => entryCategoryId(e) === selectedId);
  }, [selectedId, entries]);

  const handleCreate = async () => {
    if (!newName.trim() || creatingBusy) return;
    setCreatingBusy(true);
    try {
      const result = await createCategory(newName);
      if (!result.ok) { toast.error(result.error); return; }
      setNewName(""); setCreating(false); toast.success("Category created"); router.refresh();
    } catch { toast.error("Could not create category"); }
    finally { setCreatingBusy(false); }
  };

  const openEntry = (entry: Entry) => {
    setSelectedEntry(entry);
    setSheetOpen(true);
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

    const nextCat =
      categories.find(
        (c) => c.name.toLowerCase() === data.category.toLowerCase(),
      ) ??
      (ALL_CATEGORY_NAMES.some(
        (n) => n.toLowerCase() === data.category.toLowerCase(),
      )
        ? {
            id: data.category.toLowerCase(),
            user_id: "",
            name: data.category,
            is_default: true,
          }
        : undefined);
    setSelectedEntry((prev) =>
      prev
        ? {
            ...prev,
            raw_text: data.raw_text,
            subcategory_id: data.subcategory_id ?? null,
            subcategory: subcategories.find((sub) => sub.id === data.subcategory_id) ?? null,
            summary: data.summary,
            amount: data.amount ?? prev.amount,
            currency: data.currency ?? prev.currency,
            tags: data.tags,
            category: nextCat ?? prev.category,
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

  const tileMotionProps = (i: number) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: reduceMotion ? 0 : 0.45,
      delay: reduceMotion ? 0 : Math.min(i * 0.045, 0.36),
      ease: EASE,
    },
  });

  if (selected) {
    return (
      <>
        <CategoryDetail
          key={selected.id}
          name={selected.name}
          categoryId={selected.id}
          subcategories={subcategories.filter((item) => item.category_id === selected.id)}
          entries={selectedEntries}
          onBack={() => setSelectedId(null)}
          onOpenEntry={openEntry}
        />
        <EntrySheet
          entry={selectedEntry}
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          onDelete={handleDelete}
          onEdit={handleEdit}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        />
      </>
    );
  }

  return (
    <main className="mx-auto max-w-lg px-5 pb-48 pt-8 md:max-w-none 2xl:max-w-[1440px] md:px-8 md:pb-16">
      <header className="overflow-hidden rounded-[28px] border border-line bg-white p-5 sm:p-7" style={{ backgroundImage: "radial-gradient(circle at top right, #7f77dd1c, transparent 55%)" }}>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-3">Your collection</p>
        <h1 className="mt-2 font-display text-[36px] leading-tight tracking-tight text-ink sm:text-[42px]">categories<span className="text-brand">.</span></h1>
        <p className="mt-1 max-w-md text-sm leading-relaxed text-ink-2">All your drops, organized into the things that matter to you.</p>
        <div className="mt-6 flex items-center gap-7 border-t border-line/80 pt-4">
          <div><p className="font-display text-[25px] leading-none tabular-nums text-ink">{total}</p><p className="mt-1 text-xs text-ink-3">{total === 1 ? "drop" : "drops"} saved</p></div>
          <div className="h-9 w-px bg-line" />
          <div><p className="font-display text-[25px] leading-none tabular-nums text-ink">{activeCategories}</p><p className="mt-1 text-xs text-ink-3">{activeCategories === 1 ? "category" : "categories"} with drops</p></div>
        </div>
      </header>

      <section className="mt-8" aria-label="Browse categories">
        <div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-3">Find your thoughts</p><h2 className="mt-1 font-display text-[25px] text-ink">Explore by category<span className="text-brand">.</span></h2></div><button onClick={() => setCreating(!creating)} className="flex shrink-0 items-center gap-1 rounded-full bg-ink px-3 py-2 text-xs font-semibold text-white"><Plus size={14} /> Add category</button></div>
        <FormModal open={creating} title="Add category" onClose={() => { if (!creatingBusy) setCreating(false); }}><form onSubmit={(event) => { event.preventDefault(); void handleCreate(); }} className="flex gap-2"><input autoFocus value={newName} onChange={(event) => setNewName(event.target.value)} maxLength={80} placeholder="Category name" aria-label="New category name" className="min-w-0 flex-1 rounded-xl border border-line bg-white px-4 py-3 text-sm outline-none focus:border-brand" /><button disabled={creatingBusy || !newName.trim()} className="rounded-xl bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{creatingBusy ? "Adding…" : "Add"}</button><button type="button" onClick={() => setCreating(false)} aria-label="Cancel" className="rounded-xl border border-line px-3 text-ink-3"><X size={16} /></button></form></FormModal>
        <div className="mt-4 flex gap-2">
          <div className="relative min-w-0 flex-1"><Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search categories" aria-label="Search categories" className="w-full rounded-2xl border border-line bg-white py-3 pl-11 pr-9 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-ink-3" />{query && <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3"><X size={16} /></button>}</div>
          <select aria-label="Sort categories" value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} className="max-w-[125px] rounded-2xl border border-line bg-white px-3 text-xs font-semibold text-ink-2 outline-none focus:border-ink-3 sm:max-w-none sm:text-sm"><option value="count">Most drops</option><option value="recent">Recent</option><option value="name">A–Z</option></select>
        </div>
        {categoryCards.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line px-5 py-12 text-center"><h3 className="font-display text-xl text-ink">{query ? "No matching categories." : "No categories yet."}</h3><p className="mt-2 text-sm text-ink-3">{query ? "Try a different search." : "Your drops will be organized here as you add them."}</p>{query && <button onClick={() => setQuery("")} className="mt-4 text-sm font-semibold text-brand">Clear search</button>}</div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3 xl:grid-cols-4">
            {categoryCards.map((category, i) => {
              const config = getCategoryConfig(category.name);
              const Icon = config.icon;
              const share = total ? Math.round(category.count / total * 100) : 0;
              return <motion.button key={category.id} {...tileMotionProps(i)} onClick={() => setSelectedId(category.id)} className="group flex min-w-0 flex-col rounded-[22px] border border-line bg-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-ink-3/40 hover:shadow-[0_12px_28px_-16px_rgba(26,26,26,0.25)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-5">
                <span className="flex w-full items-start justify-between gap-2"><span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ backgroundColor: `${config.accent}1A` }}><Icon size={21} color={config.accent} strokeWidth={2} /></span><ArrowUpRight size={17} className="text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></span>
                <span className="mt-5 w-full truncate text-[15px] font-semibold text-ink">{category.name}</span>
                <span className="mt-1 text-xs font-medium tabular-nums text-ink-3">{dropLabel(category.count)}</span>
                <span className="mt-4 h-1 w-full overflow-hidden rounded-full bg-paper"><span className="block h-full rounded-full" style={{ width: `${share}%`, backgroundColor: config.accent }} /></span>
                <span className="mt-2 text-[11px] text-ink-3">{category.latest ? `Latest ${formatAppDate(category.latest, { day: "numeric", month: "short", year: "numeric" })}` : "Ready for your first drop"}</span>
              </motion.button>;
            })}
          </div>
        )}
      </section>
    </main>
  );
}
