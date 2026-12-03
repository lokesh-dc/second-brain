"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Search, Tags, X } from "lucide-react";
import { formatAppDate } from "@/lib/dates";
import { entityIconFor, formatEntityName } from "@/constants/entities";
import type { EntityWithMeta } from "@/actions/entities";

const EASE = [0.215, 0.61, 0.355, 1] as const;

export default function EntityIndexScreen({
  entities,
}: {
  entities: EntityWithMeta[];
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [sortBy, setSortBy] = useState("drops");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string | null>(null);

  const types = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entities) {
      const t = (e.type || "other").toLowerCase();
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [entities]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entities.filter((e) => {
      if (typeFilter && (e.type || "other").toLowerCase() !== typeFilter)
        return false;
      if (q && !e.name.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => sortBy === "name" ? a.name.localeCompare(b.name) : sortBy === "recent" ? (b.lastSeen ?? "").localeCompare(a.lastSeen ?? "") : b.dropCount - a.dropCount || a.name.localeCompare(b.name));
  }, [entities, query, typeFilter, sortBy]);

  const total = entities.length;

  return (
    <main className="mx-auto max-w-lg px-5 pb-48 pt-8 md:max-w-none 2xl:max-w-[1440px] md:px-8 md:pb-16">
      <header className="rounded-[28px] border border-line bg-white p-5 sm:p-7" style={{ backgroundImage: "radial-gradient(circle at top right, #7f77dd1c, transparent 55%)" }}>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-3">The threads in your life</p>
        <h1 className="mt-2 font-display text-[36px] leading-tight tracking-tight text-ink sm:text-[42px]">entities<span className="text-brand">.</span></h1>
        <p className="mt-1 text-sm leading-relaxed text-ink-2">People, places and things. Find the stories that connect them.</p>
        <div className="mt-6 flex gap-7 border-t border-line pt-4"><div><p className="font-display text-[25px] tabular-nums">{total}</p><p className="text-xs text-ink-3">Entities saved</p></div><div className="border-l border-line pl-7"><p className="font-display text-[25px] tabular-nums">{types.length}</p><p className="text-xs text-ink-3">Types to explore</p></div></div>
      </header>

      {total === 0 ? (
        <div className="flex flex-col items-center pb-10 pt-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-ink text-white">
            <Tags size={24} />
          </span>
          <h2 className="mt-5 font-display text-[26px] leading-tight text-ink">
            no entities <em className="italic text-brand">yet</em>.
          </h2>
          <p className="mt-3 max-w-[32ch] text-sm leading-relaxed text-pretty text-ink-2">
            Drop a thought mentioning a place, person, book or brand — it will
            be tracked here automatically.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-3">Follow a connection</p><h2 className="mt-1 font-display text-[25px]">Explore your entities<span className="text-brand">.</span></h2></div><select aria-label="Sort entities" value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-ink-2"><option value="drops">Most mentioned</option><option value="recent">Recently mentioned</option><option value="name">A–Z</option></select></div>
          <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-line bg-white px-4 transition-colors focus-within:border-brand">
            <Search size={17} className="shrink-0 text-ink-3" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search entities"
              placeholder="Search people, places, books…"
              className="h-12 w-full bg-transparent text-[15px] font-medium text-ink outline-none placeholder:text-ink-3"
            />
            {query && <button onClick={() => setQuery("")} aria-label="Clear search" className="text-ink-3"><X size={16} /></button>}
          </div>

          {types.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                aria-pressed={typeFilter === null}
                onClick={() => setTypeFilter(null)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  typeFilter === null
                    ? "bg-ink text-white"
                    : "border border-line bg-white text-ink-2 hover:border-ink-3"
                }`}
              >
                All
              </button>
              {types.map(([t, count]) => (
                <button
                  key={t}
                  aria-pressed={typeFilter === t}
                  onClick={() => setTypeFilter(typeFilter === t ? null : t)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition-colors ${
                    typeFilter === t
                      ? "bg-ink text-white"
                      : "border border-line bg-white text-ink-2 hover:border-ink-3"
                  }`}
                >
                  {t} · {count}
                </button>
              ))}
            </div>
          )}

          {filtered.length === 0 ? (
            <p className="pt-12 text-center text-sm font-medium text-ink-3">
              No entities match these filters. <button onClick={() => { setQuery(""); setTypeFilter(null); }} className="ml-1 font-semibold text-brand">Clear filters</button>
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3 xl:grid-cols-4">
              {filtered.map((entity, i) => {
                const Icon = entityIconFor(entity.type);

                return (
                  <motion.button
                    key={entity.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.4,
                      delay: reduceMotion ? 0 : Math.min(i * 0.03, 0.3),
                      ease: EASE,
                    }}
                    onClick={() => router.push(`/entities/${entity.id}`)}
                    className="group flex min-w-0 flex-col rounded-[22px] border border-line bg-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-ink-3/40 hover:shadow-[0_12px_28px_-16px_rgba(26,26,26,0.25)] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    <span className="flex w-full items-start justify-between"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand/10 text-brand"><Icon size={21} /></span><ArrowUpRight size={17} className="text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
                    <span className="mt-5 w-full truncate text-[15px] font-semibold text-ink">
                      {formatEntityName(entity.name)}
                    </span>
                    <span className="mt-0.5 text-xs font-medium tabular-nums text-ink-3">
                      {entity.dropCount}{" "}
                      {entity.dropCount === 1 ? "drop" : "drops"}

                    </span>
                    <span className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-3/70">
                      {entity.type || "entity"}
                    </span>
                    <span className="mt-4 border-t border-line pt-3 text-[11px] text-ink-3">{entity.lastSeen ? `Latest ${formatAppDate(entity.lastSeen, { day: "numeric", month: "short", year: "numeric" })}` : "No linked drops yet"}</span>
                  </motion.button>
                );
              })}
            </div>
          )}
        </>
      )}
    </main>
  );
}
