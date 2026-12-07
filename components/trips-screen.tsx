"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Map, Plus } from "lucide-react";
import { toast } from "sonner";
import { deleteEntry, updateEntry } from "@/actions/entries";
import { assignTrip, createTrip, getTripEntries, setTripEnded } from "@/actions/trips";
import { useCapture } from "@/components/capture";
import { formatCategoryName } from "@/constants/categories";
import TripPlanner from "@/components/trip-planner";
import TripItineraryDrawer from "@/components/trip-itinerary-drawer";
import TripBudgetChart from "@/components/trip-budget-chart";
import ContactsPanel from "@/components/contacts-panel";
import CardActionsMenu from "@/components/card-actions-menu";
import EntrySheet from "@/components/entry-sheet";
import FormModal from "@/components/form-modal";
import { formatAppDate } from "@/lib/dates";
import type { Entry, EntryEditData, Trip } from "@/types";

const field = "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink";

export default function TripsScreen({ initialTrip }: { initialTrip?: Trip }) {
  const { trips, activeTrip, selectTrip, refreshTrips, open } = useCapture();
  const router = useRouter();
  const [entries, setEntries] = useState<Entry[]>([]);
  const selected = initialTrip?.id ?? null;
  const [editing, setEditing] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ name: "", startDate: "", endDate: "", budget: "" });
  const [showAll, setShowAll] = useState(false);
  const load = useCallback(async () => {
    const result = await getTripEntries();
    setEntries(result.entries); setLoadError(result.error ?? ""); setLoading(false);
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  useEffect(() => {
    const refresh = () => { void load(); };
    window.addEventListener("mindrop:drop-saved", refresh);
    return () => window.removeEventListener("mindrop:drop-saved", refresh);
  }, [load]);
  const trip = trips.find((item) => item.id === selected) ?? initialTrip;
  const matching = entries.filter((entry) => entry.trip_id === selected);
  const totals = matching.reduce<Record<string, number>>((acc, entry) => {
    if (entry.amount != null && formatCategoryName(entry.category?.name) === "Expenses") {
      const currency = entry.currency || "INR"; acc[currency] = (acc[currency] || 0) + Number(entry.amount);
    }
    return acc;
  }, {});
  const money = (amount: number, currency = "INR") => { try { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount); } catch { return `${currency} ${amount}`; } };
  async function create(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      const result = await createTrip(form);
      if (result.error || !result.trip) { toast.error(result.error || "Couldn't create trip."); return; }
      await refreshTrips(); selectTrip(result.trip); router.push(`/trips/${result.trip.id}`); setCreating(false); setForm({ name: "", startDate: "", endDate: "", budget: "" }); toast.success("Trip started");
    } catch { toast.error("Couldn't create trip."); } finally { setBusy(false); }
  }
  async function changeTrip(entryId: string, value: string) {
    setBusy(true);
    try { const result = await assignTrip(entryId, value || null); if (result.error) toast.error(result.error); else { await load(); router.refresh(); toast.success("Drop updated"); } } catch { toast.error("Couldn't update drop."); } finally { setBusy(false); }
  }
  async function editDrop(id: string, data: EntryEditData) {
    const result = await updateEntry(id, data);
    if (!result.ok) { toast.error(result.error || "Couldn't edit drop."); throw new Error(result.error); }
    await load(); setEditing(null); router.refresh(); toast.success("Drop updated");
  }
  async function confirmDelete() {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      const result = await deleteEntry(deleting.id);
      if (!result.ok) { toast.error(result.error || "Couldn't delete drop."); return; }
      setEntries((previous) => previous.filter((entry) => entry.id !== deleting.id));
      setDeleting(null); router.refresh(); toast.success("Drop deleted");
    } catch { toast.error("Couldn't delete drop."); } finally { setBusy(false); }
  }
  async function toggleEnded() {
    if (!trip) return; setBusy(true);
    try { const ending = !trip.ended_at; const result = await setTripEnded(trip.id, ending); if (result.error) { toast.error(result.error); return; } if (ending && activeTrip?.id === trip.id) selectTrip(null); await refreshTrips(); toast.success(ending ? "Trip ended" : "Trip reopened"); } catch { toast.error("Couldn't update trip."); } finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-5xl px-5 pb-36 pt-8 md:px-8">
    {trip ? <nav aria-label="Breadcrumb"><ol className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-3"><li><Link href="/home" className="hover:text-brand">Home</Link></li><li aria-hidden="true">›</li><li><Link href="/trips" className="hover:text-brand">Trips</Link></li><li aria-hidden="true">›</li><li aria-current="page" className="break-words font-semibold text-ink">{trip.name}</li></ol></nav> : <>
    <Link href="/home" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-3"><ArrowLeft size={16} /> Home</Link>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-brand">Your adventures</p><h1 className="mt-2 font-display text-4xl text-ink">Trips<span className="text-brand">.</span></h1><p className="mt-2 text-sm text-ink-2">Expenses, thoughts and little moments, together.</p></div><div className="flex flex-wrap gap-2"><TripPlanner /><button onClick={() => { setCreating(true); }} className="flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white"><Plus size={16} /> Start a trip</button></div></div>
    </>}
    <FormModal open={creating} title="Start a trip" onClose={() => { if (!busy) setCreating(false); }}><form onSubmit={create} className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold text-ink-2 sm:col-span-2">Trip name<input autoFocus className={`${field} mt-1`} required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Jaisalmer trip" /></label><label className="text-xs font-semibold text-ink-2">Start date · optional<input className={`${field} mt-1`} type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label><label className="text-xs font-semibold text-ink-2">End date · optional<input className={`${field} mt-1`} type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label><label className="text-xs font-semibold text-ink-2">Budget in ₹ · optional<input className={`${field} mt-1`} type="number" min="0" step="0.01" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} placeholder="e.g. 15000" /></label><div className="flex items-end gap-3"><button disabled={busy} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Creating…" : "Create trip"}</button><button type="button" onClick={() => setCreating(false)} className="px-2 py-2 text-sm text-ink-3">Cancel</button></div></form></FormModal>
    {!trip && <div className="mt-6 grid gap-3 sm:grid-cols-2">{trips.map((item) => <Link key={item.id} href={`/trips/${item.id}`} className="rounded-3xl border border-line bg-white p-5 text-left hover:border-brand"><span className="flex items-center justify-between"><Map size={20} className="text-brand" /><span className="text-xs text-ink-3">{item.ended_at ? "Ended" : activeTrip?.id === item.id ? "Active for drops" : "Open"}</span></span><span className="mt-4 block font-display text-xl text-ink">{item.name}</span><span className="mt-1 block text-xs text-ink-3">{item.start_date || "Dates not set"}{item.end_date ? ` – ${item.end_date}` : ""}</span></Link>)}{trips.length === 0 && !creating && <p className="rounded-3xl border border-dashed border-line p-8 text-sm text-ink-3">No trips yet. Start one and capture as you go.</p>}</div>}
    {trip && <section className="mt-6"><div className="rounded-3xl border border-line bg-white p-5 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="font-display text-3xl">{trip.name}</h1><p className="mt-2 text-sm text-ink-3">{trip.ended_at ? "Trip ended" : activeTrip?.id === trip.id ? "Active for new drops on this device" : "Not active for new drops"}</p></div><div className="flex flex-wrap gap-2">{!trip.ended_at && <button onClick={() => selectTrip(activeTrip?.id === trip.id ? null : trip)} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">{activeTrip?.id === trip.id ? "Pause trip mode" : "Use for drops"}</button>}<button disabled={busy} onClick={toggleEnded} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">{trip.ended_at ? "Reopen trip" : "End trip"}</button></div></div><div className="mt-4"><TripItineraryDrawer trip={trip} /></div></div>
    <ContactsPanel key={trip.id} tripId={trip.id} />
    <div className="mt-7 rounded-3xl border border-line bg-white p-5 sm:p-7"><div>{loading ? <p className="py-6 text-sm text-ink-3">Loading trip expenses…</p> : loadError ? <p className="text-sm text-ink-3">Expense summary is unavailable. Retry loading the timeline below.</p> : <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_auto]"><TripBudgetChart spent={totals.INR || 0} budget={trip.budget === null ? null : Number(trip.budget)} /><div className="flex flex-wrap gap-6 sm:flex-col"><div><p className="text-xs font-semibold uppercase text-ink-3">Total expenses</p><p className="mt-1 text-lg font-semibold">{Object.keys(totals).length ? Object.entries(totals).map(([currency, amount]) => money(amount, currency)).join(" · ") : "₹0"}</p>{Object.keys(totals).some((currency) => currency !== "INR") && <p className="mt-1 max-w-48 text-xs text-ink-3">The budget chart includes INR expenses only.</p>}</div><div><p className="text-xs font-semibold uppercase text-ink-3">Drops</p><p className="mt-1 text-xl font-semibold">{matching.length}</p></div></div></div>}</div>{!trip.ended_at && <button onClick={() => { selectTrip(trip); open(); }} className="mt-6 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white">Drop into this trip</button>}</div>
    <div className="mt-7 flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-2xl">{showAll ? "Manage drops" : "Trip timeline"}</h3><button onClick={() => setShowAll(!showAll)} className="text-sm font-semibold text-brand">{showAll ? "Back to timeline" : "Add or move existing drops"}</button></div><p className="mt-1 text-xs text-ink-3">{showAll ? "Add older drops or move them into this trip." : "Your expenses, thoughts and memories from this trip."}</p>{loadError && <p className="mt-4 text-sm text-red-600">{loadError} <button onClick={() => void load()} className="underline">Retry</button></p>}{loading ? <p className="mt-5 text-sm text-ink-3">Loading drops…</p> : <div className="mt-4 space-y-2">{(showAll ? entries : matching).map((entry) => <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4"><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">{entry.summary || entry.raw_text}</p><p className="mt-1 text-xs text-ink-3">{formatAppDate(entry.occurred_at, { day: "numeric", month: "short", year: "numeric" })} · {entry.category?.name || "Other"}{entry.amount != null ? ` · ${money(Number(entry.amount), entry.currency || "INR")}` : ""}</p></div>{showAll && entry.trip_id !== selected ? <button disabled={busy} onClick={() => void changeTrip(entry.id, selected!)} className="rounded-full border border-line px-3 py-2 text-xs font-semibold disabled:opacity-50">{entry.trip_id ? "Move into this trip" : "Add to trip"}</button> : <CardActionsMenu label={entry.summary || entry.raw_text} disabled={busy} onEdit={() => setEditing(entry)} onDelete={() => setDeleting(entry)} />}</div>)}{!(showAll ? entries : matching).length && !loadError && <p className="py-6 text-sm text-ink-3">No drops here yet.</p>}</div>}</section>}
    <EntrySheet key={editing?.id ?? "closed"} entry={editing} open={!!editing} onClose={() => setEditing(null)} onEdit={editDrop} onDelete={(id) => { const entry = entries.find((item) => item.id === id); setEditing(null); if (entry) setDeleting(entry); }} startInEditMode />
    <FormModal open={!!deleting} title="Delete this drop?" onClose={() => { if (!busy) setDeleting(null); }}>
      <p className="text-sm text-ink-2">This permanently deletes the drop from Mindrop, including its expense amount in reports and this trip. This cannot be undone.</p>
      {deleting && <p className="mt-4 rounded-xl border border-line bg-white p-3 text-sm text-ink">{deleting.summary || deleting.raw_text}</p>}
      <div className="mt-6 flex justify-end gap-3"><button disabled={busy} onClick={() => setDeleting(null)} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">Cancel</button><button disabled={busy} onClick={() => void confirmDelete()} className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Deleting…" : "Delete drop"}</button></div>
    </FormModal>
  </main>;
}
