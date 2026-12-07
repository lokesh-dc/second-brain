"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, CalendarDays, Check, Loader2, Plus, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { ALL_CATEGORY_NAMES, getCategoryConfig } from "@/constants/categories";
import { logEntry } from "@/actions/entries";
import { getTrips } from "@/actions/trips";
import type { Trip } from "@/types";
import { getCategoryOptions } from "@/actions/categories";
import { getCaptureEntities } from "@/actions/entities";
import { guessCategories } from "@/lib/capture-categories";
import { appDateKey } from "@/lib/dates";
import { useModalViewport } from "@/hooks/use-modal-viewport";
import { suggestEntities } from "@/lib/entity-matching";
import type { Entity, Subcategory } from "@/types";

const CaptureContext = createContext<{ open: () => void; trips: Trip[]; activeTrip: Trip | null; selectTrip: (trip: Trip | null) => void; refreshTrips: () => Promise<void> }>({
  open: () => {}, trips: [], activeTrip: null, selectTrip: () => {}, refreshTrips: async () => {},
});

export const useCapture = () => useContext(CaptureContext);

function CaptureDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { trips, activeTrip, selectTrip } = useCapture();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  // User-corrected categories (null = let the AI decide). Passed as a hint,
  // not a constraint — the AI still splits distinct facts into separate items.
  const [override, setOverride] = useState<string[] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [occurredOn, setOccurredOn] = useState("");
  const [categoryOptions, setCategoryOptions] = useState<{ id: string; name: string }[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [selectedSubcategory, setSelectedSubcategory] = useState("");
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [entities, setEntities] = useState<Pick<Entity, "id" | "name" | "type">[]>([]);
  const [dismissedEntities, setDismissedEntities] = useState<string[]>([]);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  useModalViewport(viewportRef, open);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getCategoryOptions().then((result) => { if (active) { setCustomCategories(result.categories.map((category) => category.name)); setCategoryOptions(result.categories); setSubcategories(result.subcategories); } }).catch(() => { if (active) setCustomCategories([]); });
    getCaptureEntities().then((result) => { if (active) setEntities(result); }).catch(() => { if (active) setEntities([]); });
    return () => { active = false; };
  }, [open]);

  const suggestions = useMemo(
    () => suggestEntities(text, entities.filter((entity) => !dismissedEntities.includes(entity.id))),
    [text, entities, dismissedEntities],
  );

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open ]);

  const close = useCallback(() => {
    setText("");
    setOverride(null);
    setPickerOpen(false);
    setOccurredOn("");
    setDismissedEntities([]);
    setSelectedSubcategory("");
    onClose();
  }, [onClose]);

  const submit = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      const res = await logEntry(trimmed, override ?? undefined, occurredOn || undefined, suggestions.map((entity) => entity.id), selectedSubcategory || undefined, activeTrip?.id);
      if (!res.ok) {
        toast.error(res.error || "Couldn't log that. Try again.");
        return;
      }
      setText("");
      setOverride(null);
      setPickerOpen(false);
      setOccurredOn("");
      setDismissedEntities([]);
      setSelectedSubcategory("");
      onClose();
      window.dispatchEvent(new Event("mindrop:drop-saved"));
      toast.success("Logged to your mind");
      router.refresh();
    } catch {
      toast.error("Couldn't log that. Try again.");
    } finally {
      setSaving(false);
    }
  }, [text, saving, override, occurredOn, suggestions, selectedSubcategory, activeTrip, onClose, router]);

  // Esc to close, Cmd/Ctrl+Enter to save
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        submit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, submit]);

  const autogrow = () => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  };

  const toggleOverride = (name: string) => {
    setSelectedSubcategory("");
    setOverride((prev) => {
      const base = prev ?? guessCategories(text);
      if (base.includes(name)) {
        const next = base.filter((n) => n !== name);
        return next.length === 0 ? null : next;
      }
      if (base.length >= 3) return base;
      return [...base, name];
    });
  };

  const guessed = guessCategories(text);
  const shown = override ?? guessed;

  return (
    <AnimatePresence>
      {open && (
        <div
          ref={viewportRef}
          className="capture-viewport fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="New drop"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={close}
            className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 48, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 48, scale: 0.98 }}
            transition={{ duration: 0.32, ease: [0.215, 0.61, 0.355, 1] }}
            className="capture-panel relative max-h-[88dvh] w-full overflow-y-auto rounded-t-[28px] bg-paper p-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] shadow-2xl sm:max-w-lg sm:rounded-[28px] sm:p-7 sm:pb-7"
          >
            {/* Mobile grab handle */}
            <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-line sm:hidden" />

            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand">
                New drop
              </p>
              <button
                onClick={close}
                aria-label="Close"
                className="grid h-8 w-8 place-items-center rounded-full text-ink-3 transition-colors hover:bg-white hover:text-ink"
              >
                <X size={18} />
              </button>
            </div>

            <label className="mt-4 flex items-center gap-2 text-xs font-semibold text-ink-2">Trip
              <select aria-label="Trip for this drop" value={activeTrip?.id ?? ""} onChange={(e) => selectTrip(trips.find((trip) => trip.id === e.target.value) ?? null)} className="min-w-0 rounded-full border border-line bg-white px-3 py-2 text-sm text-ink">
                <option value="">No active trip</option>
                {trips.filter((trip) => !trip.ended_at).map((trip) => <option key={trip.id} value={trip.id}>{trip.name}</option>)}
              </select>
              <Link href="/trips" onClick={close} className="text-brand underline">Manage</Link>
            </label>

            {text.trim().length > 0 && (
              <div className="mt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-ink-3">
                    {override
                      ? "You picked"
                      : shown.length > 0
                        ? "Looks like"
                        : "Let AI decide"}
                  </span>
                  {shown.map((name) => {
                    const c = getCategoryConfig(name);
                    const CatIcon = c.icon;
                    return (
                      <span
                        key={name}
                        className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink"
                      >
                        <CatIcon size={13} color={c.accent} />
                        {name}
                      </span>
                    );
                  })}
                  <button
                    onClick={() => setPickerOpen((o) => !o)}
                    aria-expanded={pickerOpen}
                    className="rounded-full px-2 py-1 text-xs font-bold text-brand hover:underline"
                  >
                    {pickerOpen ? "Done" : shown.length > 0 ? "Change" : "Choose"}
                  </button>
                </div>

                {pickerOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3"
                  >
                    <div className="grid grid-cols-4 gap-2">
                      {[...new Map([...ALL_CATEGORY_NAMES, ...customCategories].map((name) => [name.toLowerCase(), name])).values()].map((name) => {
                        const c = getCategoryConfig(name);
                        const CatIcon = c.icon;
                        const selected = (override ?? guessed).includes(name);
                        return (
                          <button
                            key={name}
                            onClick={() => toggleOverride(name)}
                            aria-pressed={selected}
                            className={`flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 transition-colors ${
                              selected
                                ? "border-ink bg-ink text-white"
                                : "border-line bg-white text-ink-2 hover:border-ink-3"
                            }`}
                          >
                            <span
                              className="grid h-8 w-8 place-items-center rounded-xl"
                              style={{
                                backgroundColor: selected
                                  ? "rgba(255,255,255,0.15)"
                                  : `${c.accent}1A`,
                              }}
                            >
                              <CatIcon
                                size={16}
                                color={selected ? "#fff" : c.accent}
                              />
                            </span>
                            <span className="text-[11px] font-semibold">
                              {name}
                            </span>
                            {selected && (
                              <Check size={12} className="text-white/70" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {shown.length === 1 && (() => {
                      const category = categoryOptions.find((item) => item.name.toLowerCase() === shown[0].toLowerCase());
                      const choices = subcategories.filter((item) => item.category_id === category?.id);
                      return choices.length ? <label className="mt-3 block text-xs font-medium text-ink-3">Subcategory<select aria-label="Choose subcategory" value={selectedSubcategory} onChange={(event) => setSelectedSubcategory(event.target.value)} className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink"><option value="">Let AI decide</option>{choices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label> : null;
                    })()}
                    <div className="mt-2 flex items-center justify-between">
                      <p className="text-xs text-ink-3">
                        A hint for the AI — it still splits trips from fares.
                      </p>
                      {override && (
                        <button
                          onClick={() => { setOverride(null); setSelectedSubcategory(""); }}
                          className="shrink-0 rounded-full px-2 py-1 text-xs font-bold text-ink-2 hover:text-ink"
                        >
                          Reset to auto
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </div>
            )}

            <textarea
              ref={areaRef}
              autoFocus
              value={text}
              rows={3}
              onChange={(e) => {
                setText(e.target.value);
                autogrow();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="What's on your mind?"
              aria-label="What's on your mind?"
              className="mt-3 max-h-[220px] min-h-[110px] w-full resize-none bg-transparent font-display text-[22px] leading-snug text-ink outline-none placeholder:text-ink-3"
            />

            {suggestions.length > 0 && (
              <div className="mt-1" aria-live="polite">
                <p className="text-xs font-medium text-ink-3">Similar things you&apos;ve logged</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {suggestions.map((entity) => (
                    <span key={entity.id} className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink-2">
                      <span className="capitalize">{entity.name}</span>
                      <button type="button" onClick={() => setDismissedEntities((prev) => [...prev, entity.id])} aria-label={`Dismiss ${entity.name} suggestion`} className="rounded-full text-ink-3 hover:text-ink">
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {text.trim().length === 0 ? (
              <div className="mt-4 flex flex-col gap-2">
                <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink-3">
                  <Sparkles size={14} className="text-brand" />
                  AI sorts it into categories, amounts &amp; tags — you just type.
                </p>
              </div>
            ) : (
              <p className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-ink-3">
                <Sparkles size={14} className="text-brand" />
                Mindrop will classify, tag &amp; file this automatically.
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
              <CalendarDays size={16} className="text-brand" aria-hidden="true" />
              <label htmlFor="drop-date" className="text-sm font-semibold text-ink-2">When did this happen?</label>
              <input id="drop-date" type="date" value={occurredOn} max={appDateKey()} onChange={(e) => setOccurredOn(e.target.value)} className="rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink" />
              {occurredOn && <button type="button" onClick={() => setOccurredOn("")} className="text-xs font-semibold text-brand hover:underline">Clear</button>}
              <p className="w-full text-xs text-ink-3">Optional · Pick a date for an older drop. Otherwise, Mindrop uses the date in your text or today.</p>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="hidden text-xs font-medium text-ink-3 sm:block">
                ⌘↵ to save · esc to close
              </span>
              <span className="text-xs font-medium text-ink-3 sm:hidden">
                one line is enough
              </span>
              <button
                onClick={submit}
                disabled={!text.trim() || saving}
                className="flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-40"
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Logging…
                  </>
                ) : (
                  <>
                    Drop it <ArrowUp size={16} />
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function CaptureProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [userId, setUserId] = useState("");
  const refreshTrips = useCallback(async () => {
    const result = await getTrips();
    if (result.error) return;
    setTrips(result.trips); setUserId(result.userId);
    const saved = localStorage.getItem(`mindrop-active-trip:${result.userId}`);
    setActiveTrip(result.trips.find((trip) => trip.id === saved && !trip.ended_at) ?? null);
  }, []);
  useEffect(() => { void Promise.resolve().then(refreshTrips); }, [refreshTrips]);
  const selectTrip = useCallback((trip: Trip | null) => {
    setActiveTrip(trip);
    if (userId) {
      if (trip) localStorage.setItem(`mindrop-active-trip:${userId}`, trip.id);
      else localStorage.removeItem(`mindrop-active-trip:${userId}`);
    }
  }, [userId]);
  const openDialog = useCallback(() => setOpen(true), []);
  const closeDialog = useCallback(() => setOpen(false), []);

  // Press N (outside inputs) to capture — desktop fast path
  useEffect(() => {
    if (open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "n" && e.key !== "N") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable)
      )
        return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open ]);

  return (
    <CaptureContext.Provider value={{ open: openDialog, trips, activeTrip, selectTrip, refreshTrips }}>
      {children}
      <CaptureDialog open={open} onClose={closeDialog} />
    </CaptureContext.Provider>
  );
}

export function CaptureFab() {
  const { open } = useCapture();
  const pathname = usePathname();
  if (pathname === "/search" || pathname.startsWith("/search/")) return null;
  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      onClick={open}
      aria-label="New drop"
      title="New drop (N)"
      className="fixed bottom-6 right-6 z-40 hidden h-14 w-14 place-items-center rounded-full bg-ink text-white shadow-xl shadow-black/25 transition-transform hover:scale-105 md:grid"
    >
      <Plus size={24} />
    </motion.button>
  );
}
