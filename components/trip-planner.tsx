"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { planTrip, savePlannedTrip, updateTripPlan } from "@/actions/trip-planner";
import { useCapture } from "@/components/capture";
import FormModal from "@/components/form-modal";
import TripItineraryView from "@/components/trip-itinerary";
import { appDateKey, shiftDateKey } from "@/lib/dates";
import { assertTripBudget, interestTags, selectedTransports, INTEREST_OPTIONS, STAY_OPTIONS, TRANSPORT_OPTIONS, totalBudget, tripDaysBetween, type PlanDay, type TripDraft, type TripPreferences } from "@/lib/trip-planning";
import type { Trip } from "@/types";

const field = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-brand";
const button = "rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50";
const defaults: TripPreferences = { destinations: "", origin: "", startDate: "", endDate: "", month: "", days: 5, travellers: 1, budget: null, budgetBasis: "total", stayPreference: "Best fit for budget", transport: ["Flexible"], pace: "balanced", interests: [], notes: "" };

export default function TripPlanner({ trip }: { trip?: Trip }) {
  const router = useRouter();
  const { refreshTrips } = useCapture();
  const generating = useRef(false);
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<"preferences" | "preview" | "day" | "overview">("preferences");
  const [preferences, setPreferences] = useState<TripPreferences>(() => {
    const saved = trip?.planner_preferences;
    const startDate = saved?.startDate ?? trip?.start_date ?? "";
    const endDate = saved?.endDate ?? (saved?.startDate ? shiftDateKey(saved.startDate, saved.days - 1) : trip?.end_date ?? "");
    return { ...defaults, destinations: trip?.name || "", budget: trip?.budget == null ? null : Number(trip.budget), budgetBasis: "total", ...saved, startDate, endDate, days: tripDaysBetween(startDate, endDate) ?? saved?.days ?? 5 };
  });
  const [dateMode, setDateMode] = useState<"fixed" | "flexible">(trip?.planner_preferences && !trip.planner_preferences.startDate ? "flexible" : "fixed");
  const fixedDays = tripDaysBetween(preferences.startDate, preferences.endDate || "");
  function restorePreferences(value: TripPreferences) {
    setPreferences({ ...value, endDate: value.endDate ?? (value.startDate ? shiftDateKey(value.startDate, value.days - 1) : "") });
    setDateMode(value.startDate ? "fixed" : "flexible");
  }

  const [draft, setDraft] = useState<TripDraft | null>(trip?.itinerary && trip.planner_preferences ? { id: trip.id, itinerary: trip.itinerary, preferences: trip.planner_preferences } : null);
  const [busy, setBusy] = useState<"generate" | "save" | null>(null);
  const [error, setError] = useState("");
  const [refinement, setRefinement] = useState("");
  const [customInterest, setCustomInterest] = useState("");
  const [refreshResearch, setRefreshResearch] = useState(false);
  const [dayIndex, setDayIndex] = useState(0);
  const [day, setDay] = useState<PlanDay | null>(null);
  const [overview, setOverview] = useState({ title: "", summary: "", route: "", tips: "" });
  const [costs, setCosts] = useState<{ label: string; amount: number }[]>([]);
  async function generate(event: React.FormEvent, refine = false) {
    event.preventDefault(); if (busy || generating.current) return; generating.current = true; setBusy("generate"); setError("");
    try {
      if (!refine && dateMode === "fixed" && (!preferences.startDate || !preferences.endDate)) { setError("Choose departure and return dates."); return; }
      const submitted = !refine && customInterest.trim() ? { ...preferences, interests: [...new Set([...interestTags(preferences.interests), customInterest.trim()])] } : preferences;
      const shouldRefresh = refine && refreshResearch;
      setRefreshResearch(false);
      const result = await planTrip(submitted, refine ? draft?.itinerary : undefined, refine ? refinement : undefined, shouldRefresh);
      if (!result.draft) { setError(result.error || "Couldn't plan this trip. Please try again."); return; }
      setDraft(result.draft); setCustomInterest(""); restorePreferences(result.draft.preferences); setStage("preview"); setRefinement(""); setRefreshResearch(false);
    } catch { setError("Couldn't reach the trip planner. Please try again."); } finally { generating.current = false; setBusy(null); }
  }
  async function save() {
    if (!draft || busy) return; setBusy("save"); setError("");
    try {
      if (trip) {
        const result = await updateTripPlan(trip.id, draft);
        if (result.error) { setError(result.error); return; }
        toast.success("Itinerary updated"); setOpen(false); await refreshTrips(); router.refresh();
      } else {
        const result = await savePlannedTrip(draft);
        if (!result.id) { setError(result.error || "Couldn't save trip."); return; }
        setOpen(false); await refreshTrips(); router.push(`/trips/${result.id}`); toast.success("Trip and itinerary saved");
      }
    } catch { setError("Couldn't save this plan. Your draft is still here; please try again."); } finally { setBusy(null); }
  }
  function toggleTransport(mode: string) {
    const current = selectedTransports(preferences.transport);
    const next = mode === "Flexible" ? ["Flexible"] : current.includes(mode) ? current.filter((item) => item !== mode) : [...current.filter((item) => item !== "Flexible"), mode];
    setPreferences({ ...preferences, transport: next.length ? next : ["Flexible"] });
  }
  function toggleInterest(value: string) {
    const current = interestTags(preferences.interests);
    if (!current.includes(value) && (current.length >= 12 || [...current, value].join(", ").length > 500)) { toast.error("Choose up to 12 interests."); return; }
    setPreferences({ ...preferences, interests: current.includes(value) ? current.filter((item) => item !== value) : [...current, value] });
  }
  function addInterest() {
    const value = customInterest.trim();
    if (!value) return;
    if (!interestTags(preferences.interests).some((item) => item.toLowerCase() === value.toLowerCase())) toggleInterest(value);
    setCustomInterest("");
  }
  function editDay(index: number) { if (!draft) return; setDayIndex(index); setDay({ ...draft.itinerary.days[index] }); setStage("day"); }
  function editOverview() { if (!draft) return; setOverview({ title: draft.itinerary.title, summary: draft.itinerary.summary, route: draft.itinerary.route, tips: draft.itinerary.tips.join("\n") }); setCosts(draft.itinerary.costs.map((cost) => ({ ...cost }))); setStage("overview"); }
  return <>
    <button onClick={() => { setOpen(true); setStage(draft ? "preview" : "preferences"); }} className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-4 py-2.5 text-sm font-semibold text-brand"><Sparkles size={16} />{trip?.itinerary ? "Edit itinerary" : trip ? "Plan this trip" : "Plan with AI"}</button>
    <FormModal open={open} title={stage === "day" ? `Edit day ${dayIndex + 1}` : stage === "overview" ? "Edit itinerary overview" : stage === "preview" ? "Your trip plan" : "Plan a trip with AI"} onClose={() => { if (!busy) setOpen(false); }}>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
      {busy === "generate" ? <div role="status" className="py-10 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-brand motion-reduce:animate-none" /><p className="mt-4 font-semibold">Preparing your trip…</p><p className="mt-2 text-sm text-ink-3">Building a realistic route from travel sources. Recent research may be reused. This may take a minute.</p></div> : <>
      {stage === "preferences" && <form onSubmit={generate} className="space-y-4">
        <label className="block text-xs font-semibold text-ink-2">Where would you like to go?<input required autoFocus maxLength={400} value={preferences.destinations} onChange={(e) => setPreferences({ ...preferences, destinations: e.target.value })} placeholder="Jaisalmer and Jodhpur" className={field} /></label>
        <label className="block text-xs font-semibold text-ink-2">Starting from<input required maxLength={120} value={preferences.origin} onChange={(e) => setPreferences({ ...preferences, origin: e.target.value })} placeholder="Delhi" className={field} /></label>
        <fieldset><legend className="text-xs font-semibold text-ink-2">Travel dates</legend><div className="mt-2 flex flex-wrap gap-4 text-sm text-ink-2"><label className="flex items-center gap-2"><input type="radio" name="trip-date-mode" value="fixed" checked={dateMode === "fixed"} onChange={() => setDateMode("fixed")} />I know my dates</label><label className="flex items-center gap-2"><input type="radio" name="trip-date-mode" value="flexible" checked={dateMode === "flexible"} onChange={() => { setDateMode("flexible"); setPreferences({ ...preferences, startDate: "", endDate: "", days: fixedDays && fixedDays <= 14 ? fixedDays : preferences.days }); }} />Dates are flexible</label></div></fieldset>
        {dateMode === "fixed" ? <><div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-ink-2">Departure date<input required type="date" min={appDateKey()} value={preferences.startDate} onChange={(e) => setPreferences({ ...preferences, startDate: e.target.value, month: "" })} className={field} /></label><label className="text-xs font-semibold text-ink-2">Return date<input required type="date" min={preferences.startDate || appDateKey()} max={preferences.startDate ? shiftDateKey(preferences.startDate, 13) : undefined} value={preferences.endDate || ""} onChange={(e) => setPreferences({ ...preferences, endDate: e.target.value })} className={field} /></label></div><p aria-live="polite" className={`text-xs ${fixedDays && fixedDays > 14 ? "text-red-600" : "text-ink-3"}`}>{fixedDays === null ? "Choose both dates; the trip length is calculated automatically." : fixedDays > 14 ? "Trip planning supports up to 14 days. Choose a shorter date range." : `${fixedDays} ${fixedDays === 1 ? "day" : "days"}, including departure and return.`}</p></> : <div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-ink-2">Total days<input required type="number" min={1} max={14} value={preferences.days} onChange={(e) => setPreferences({ ...preferences, days: Number(e.target.value) })} className={field} /></label><label className="text-xs font-semibold text-ink-2">Travel month · optional<input type="month" value={preferences.month} onChange={(e) => setPreferences({ ...preferences, month: e.target.value })} className={field} /></label></div>}
        <label className="block text-xs font-semibold text-ink-2">Travellers<input required type="number" min={1} max={20} value={preferences.travellers} onChange={(e) => setPreferences({ ...preferences, travellers: Number(e.target.value) })} className={field} /></label>
        <p className="text-xs text-ink-3">The itinerary includes travel from home and the return journey.</p>
        <div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-ink-2">Budget in ₹ · optional<input type="number" min={0} max={10000000} step="0.01" value={preferences.budget ?? ""} onChange={(e) => setPreferences({ ...preferences, budget: e.target.value ? Number(e.target.value) : null })} className={field} /></label><label className="text-xs font-semibold text-ink-2">Budget applies to<select value={preferences.budgetBasis} onChange={(e) => setPreferences({ ...preferences, budgetBasis: e.target.value as TripPreferences["budgetBasis"] })} className={field}><option value="person">Each person</option><option value="total">Whole group</option></select></label></div>
        <p className="text-xs font-semibold text-brand">{totalBudget(preferences) === null ? "No budget limit set." : `Total budget for all ${preferences.travellers} traveller${preferences.travellers === 1 ? "" : "s"}: ₹${totalBudget(preferences)!.toLocaleString("en-IN")}. The plan must fit this amount.`}</p>
        <fieldset><legend className="text-xs font-semibold text-ink-2">Transport · choose all that work</legend><div className="mt-2 flex flex-wrap gap-2">{TRANSPORT_OPTIONS.map((mode) => { const active = selectedTransports(preferences.transport).includes(mode); return <button key={mode} type="button" aria-pressed={active} onClick={() => toggleTransport(mode)} className={`rounded-full border px-3 py-2 text-xs font-semibold ${active ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink-2"}`}>{mode}</button>; })}</div><p className="mt-2 text-xs text-ink-3">For example, Train + Bus + Rented bike. The plan can combine your choices.</p></fieldset>
        <div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-ink-2">Where would you stay?<select value={preferences.stayPreference || "Best fit for budget"} onChange={(event) => setPreferences({ ...preferences, stayPreference: event.target.value })} className={field}>{STAY_OPTIONS.map((stay) => <option key={stay}>{stay}</option>)}</select></label><label className="text-xs font-semibold text-ink-2">Pace<select value={preferences.pace} onChange={(e) => setPreferences({ ...preferences, pace: e.target.value as TripPreferences["pace"] })} className={field}><option value="relaxed">Relaxed</option><option value="balanced">Balanced</option><option value="packed">Packed</option></select></label></div>
        <fieldset><legend className="text-xs font-semibold text-ink-2">Interests · optional</legend><div className="mt-2 flex flex-wrap gap-2">{[...new Set([...INTEREST_OPTIONS, ...interestTags(preferences.interests)])].map((interest) => { const active = interestTags(preferences.interests).includes(interest); return <button key={interest} type="button" aria-pressed={active} onClick={() => toggleInterest(interest)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold ${active ? "border-brand bg-brand/10 text-brand" : "border-line bg-white text-ink-2"}`}>{interest}{active && <X size={12} aria-hidden="true" />}</button>; })}</div><div className="mt-3 flex gap-2"><label className="min-w-0 flex-1"><span className="sr-only">Custom interest</span><input maxLength={50} value={customInterest} onChange={(event) => setCustomInterest(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addInterest(); } }} placeholder="Add your own interest" className={field} /></label><button type="button" disabled={!customInterest.trim()} onClick={addInterest} className="mt-1 rounded-xl border border-line px-4 text-sm font-semibold text-brand disabled:opacity-50">Add</button></div></fieldset>
        <label className="block text-xs font-semibold text-ink-2">Anything else? · optional<textarea maxLength={1500} rows={3} value={preferences.notes} onChange={(e) => setPreferences({ ...preferences, notes: e.target.value })} placeholder="Arrival times, places you want to see, accessibility needs…" className={field} /></label>
        <div className="flex flex-wrap justify-end gap-3">{draft && <button type="button" onClick={() => { restorePreferences(draft.preferences); setStage("preview"); }} className="px-3 py-2 text-sm font-semibold text-ink-3">Back to plan</button>}<button disabled={dateMode === "fixed" && (fixedDays === null || fixedDays > 14)} className={button}>Generate itinerary</button></div>
      </form>}
      {stage === "preview" && draft && <><TripItineraryView plan={draft.itinerary} preferences={draft.preferences} onEditDay={editDay} onEditOverview={editOverview} /><form onSubmit={(e) => void generate(e, true)} className="mt-5 rounded-2xl border border-line p-4"><label className="block text-xs font-semibold text-ink-2">Ask for a change<textarea value={refinement} maxLength={1500} required rows={2} onChange={(e) => setRefinement(e.target.value)} placeholder="Make day 2 less hectic…" className={field} /></label><label className="mt-3 flex items-start gap-2 text-xs text-ink-2"><input type="checkbox" checked={refreshResearch} onChange={(event) => setRefreshResearch(event.target.checked)} className="mt-0.5" /><span>Refresh web research · turn on when adding places or checking new travel details. Otherwise, research from the last 24 hours is reused.</span></label><button disabled={!!busy || !refinement.trim()} className={`${button} mt-3`}>Revise with AI</button></form><div className="mt-5 flex flex-wrap justify-between gap-3"><button disabled={!!busy} onClick={() => { restorePreferences(draft.preferences); setStage("preferences"); }} className="px-2 py-2 text-sm font-semibold text-brand">Change preferences</button><button disabled={!!busy} onClick={() => void save()} className={button}>{busy === "save" ? "Saving…" : trip ? "Save itinerary" : "Save as trip"}</button></div>{trip && <p className="mt-2 text-xs text-ink-3">Updates the itinerary. Trip dates, budget and logged expenses stay as they are.</p>}</>}
      {stage === "day" && draft && day && <form onSubmit={(event) => { event.preventDefault(); setDraft({ ...draft, itinerary: { ...draft.itinerary, days: draft.itinerary.days.map((item, index) => index === dayIndex ? { ...day, sourceIds: [] } : item) } }); setStage("preview"); }} className="space-y-4">{([['title', 'Title', 160], ['location', 'Location', 160], ['arrival', 'Arrival window · local time', 300], ['stay', 'Stay area and lodging type', 1000]] as const).map(([key, label, max]) => <label key={key} className="block text-xs font-semibold text-ink-2">{label}<textarea required={key === 'title' || key === 'location'} rows={key === 'stay' ? 2 : 1} maxLength={max} value={day[key] || ""} onChange={(e) => setDay({ ...day, [key]: e.target.value })} className={field} /></label>)}
      {day.visits ? day.visits.map((visit, index) => <fieldset key={index} className="space-y-3 rounded-xl border border-line p-3"><legend className="px-1 text-xs font-semibold text-brand">Visit {index + 1}</legend><label className="block text-xs font-semibold text-ink-2">Place<input required maxLength={160} value={visit.place} onChange={(event) => setDay({ ...day, visits: day.visits!.map((item, i) => i === index ? { ...item, place: event.target.value, ticketPrice: null, ticketNote: "Confirm current entry price", sourceIds: [] } : item) })} className={field} /></label><label className="block text-xs font-semibold text-ink-2">Arrive at · local time<input required maxLength={120} value={visit.arrival} onChange={(event) => setDay({ ...day, visits: day.visits!.map((item, i) => i === index ? { ...item, arrival: event.target.value } : item) })} className={field} /></label><p className="text-xs text-ink-3">{visit.ticketPrice === null ? "Entry price needs confirmation." : `Researched entry price: ₹${visit.ticketPrice} per adult.`}</p></fieldset>) : (['morning', 'afternoon', 'evening'] as const).map((key) => <label key={key} className="block text-xs font-semibold capitalize text-ink-2">{key}<textarea required maxLength={1500} rows={3} value={day[key]} onChange={(event) => setDay({ ...day, [key]: event.target.value })} className={field} /></label>)}
      <div className="flex justify-end gap-3"><button type="button" onClick={() => setStage("preview")} className="px-3 py-2 text-sm text-ink-3">Cancel</button><button className={button}>Apply changes</button></div></form>}
      {stage === "overview" && draft && <form onSubmit={(event) => { event.preventDefault(); const next = { ...draft.itinerary, ...overview, tips: overview.tips.split("\n").map((tip) => tip.trim()).filter(Boolean), costs }; try { assertTripBudget(next, draft.preferences); setDraft({ ...draft, itinerary: next }); setError(""); setStage("preview"); } catch (error) { setError(error instanceof Error ? error.message : "Check the budget."); } }} className="space-y-4">{([['title', 'Trip name', 120], ['summary', 'Summary', 2000], ['route', 'Route', 1000], ['tips', 'Before you go · one tip per line', 10000]] as const).map(([key, label, max]) => <label key={key} className="block text-xs font-semibold text-ink-2">{label}<textarea required={key !== 'tips'} maxLength={max} rows={key === 'title' ? 1 : 3} value={overview[key]} onChange={(e) => setOverview({ ...overview, [key]: e.target.value })} className={field} /></label>)}<p className="text-xs font-semibold text-ink-2">Estimated costs for the whole group · INR</p>{costs.map((cost, index) => <label key={index} className="block text-xs text-ink-2">{cost.label}<input required type="number" min={0} max={200000000} step="0.01" value={cost.amount} onChange={(e) => setCosts(costs.map((item, i) => i === index ? { ...item, amount: Number(e.target.value) } : item))} className={field} /></label>)}<div className="flex justify-end gap-3"><button type="button" onClick={() => setStage("preview")} className="px-3 py-2 text-sm text-ink-3">Cancel</button><button className={button}>Apply changes</button></div></form>}
      </>}
    </FormModal>
  </>;
}
