export type TripPreferences = {
  destinations: string; origin: string; startDate: string; endDate?: string; month: string;
  days: number; travellers: number; budget: number | null; budgetBasis: "person" | "total";
  stayPreference?: string; transport: string | string[]; pace: "relaxed" | "balanced" | "packed"; interests: string | string[]; notes: string;
};
export type PlanVisit = { place: string; arrival: string; ticketPrice: number | null; ticketNote: string; sourceIds: number[] };
export type PlanDay = { arrival?: string; visits?: PlanVisit[]; title: string; location: string; morning: string; afternoon: string; evening: string; travel: string; stay: string; alternative: string; sourceIds: number[] };
export type PlanSource = { title: string; url: string };
export type TripItinerary = {
  title: string; summary: string; route: string; tips: string[];
  costs: { label: string; amount: number }[]; days: PlanDay[];
  researchProvider?: "tavily" | "gemini"; researchKey?: string;
  sources: PlanSource[]; researchedAt: string; research: string; searchSuggestions: string[];
};
export type TripDraft = { id: string; preferences: TripPreferences; itinerary: TripItinerary };

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid trip plan.");
  return value as Record<string, unknown>;
}
function text(value: unknown, max: number, required = false): string {
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) throw new Error("Check the trip details and text lengths.");
  return value.trim();
}
function integer(value: unknown, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) throw new Error(`Choose a whole number between ${min} and ${max}.`);
  return value;
}
function choice<T extends string>(value: unknown, options: readonly T[]): T {
  if (!options.includes(value as T)) throw new Error("Choose one of the available options.");
  return value as T;
}
function list(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new Error("Invalid trip plan list.");
  return value;
}
export const TRANSPORT_OPTIONS = ["Flexible", "Train", "Flight", "Bus", "Car", "Bike", "Rented car", "Rented bike"] as const;
export const STAY_OPTIONS = ["Best fit for budget", "Hostel", "Budget hotel", "Mid-range hotel", "4-star hotel", "5-star hotel"] as const;
export const INTEREST_OPTIONS = ["History & forts", "Nature", "Adventure", "Photography", "Food", "Culture", "Shopping", "Hidden gems"];
export function selectedTransports(value: string | string[]): string[] { return [...new Set((Array.isArray(value) ? value : [value]).filter(Boolean))]; }
export function interestTags(value: string | string[]): string[] { return [...new Set((Array.isArray(value) ? value : value.split(",")).map((item) => item.trim()).filter(Boolean))]; }
export function tripDaysBetween(startDate: string, endDate: string): number | null {
  for (const date of [startDate, endDate]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) return null;
  }
  const days = Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86400000) + 1;
  return days > 0 ? days : null;
}
export function parsePreferences(value: unknown): TripPreferences {
  const p = record(value);
  const startDate = text(p.startDate, 10);
  const month = text(p.month, 7);
  let endDate = p.endDate === undefined ? undefined : text(p.endDate, 10);
  if (startDate && (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !Number.isFinite(Date.parse(startDate)) || new Date(startDate).toISOString().slice(0, 10) !== startDate)) throw new Error("Choose a valid departure date.");
  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Choose a valid travel month.");
  let days: number;
  if (startDate && endDate !== undefined) {
    const duration = tripDaysBetween(startDate, endDate);
    if (duration === null) throw new Error("Choose a valid return date on or after departure.");
    if (duration > 14) throw new Error("Trip planning currently supports up to 14 days. Choose a shorter date range.");
    days = duration;
  } else {
    if (!startDate && endDate) throw new Error("Choose a departure date or use flexible dates.");
    days = integer(p.days, 1, 14);
    // Older saved preferences used a departure date plus duration.
    endDate = startDate ? new Date(Date.parse(startDate) + (days - 1) * 86400000).toISOString().slice(0, 10) : "";
  }
  const transport = [...new Set((Array.isArray(p.transport) ? list(p.transport, 8) : [p.transport]).map((mode) => choice(mode, TRANSPORT_OPTIONS)))];
  if (!transport.length || (transport.includes("Flexible") && transport.length > 1)) throw new Error("Choose transport options, or Flexible on its own.");
  const interests = Array.isArray(p.interests) ? list(p.interests, 12).map((item) => text(item, 50, true)) : interestTags(text(p.interests, 500));
  if (interests.length > 12 || interests.some((item) => item.length > 50) || interests.join(", ").length > 500) throw new Error("Choose up to 12 interests, each under 50 characters.");
  const budget = p.budget;
  if (budget !== null && (typeof budget !== "number" || !Number.isFinite(budget) || budget < 0 || budget > 10000000)) throw new Error("Choose a valid budget in INR.");
  return { destinations: text(p.destinations, 400, true), origin: text(p.origin, 120, true), startDate, endDate, month: startDate ? "" : month,
    days, travellers: integer(p.travellers, 1, 20), budget,
    budgetBasis: choice(p.budgetBasis, ["person", "total"]), stayPreference: p.stayPreference === undefined ? "Best fit for budget" : choice(p.stayPreference, STAY_OPTIONS), transport, pace: choice(p.pace, ["relaxed", "balanced", "packed"]), interests: [...new Set(interests)], notes: text(p.notes, 1500) };
}
export function safeSourceUrl(value: unknown): string {
  const raw = text(value, 3000, true);
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.hostname === "localhost" || !url.hostname.includes(".")) throw new Error("Invalid source link.");
  return url.href;
}
export function parseItineraryContent(value: unknown, days: number, sourceCount: number) {
  const p = record(value);
  const result = {
    title: text(p.title, 120, true), summary: text(p.summary, 2000, true), route: text(p.route, 1000, true),
    tips: list(p.tips, 12).map((tip) => text(tip, 1000, true)),
    costs: list(p.costs, 10).map((item) => {
      const cost = record(item);
      if (typeof cost.amount !== "number" || !Number.isFinite(cost.amount) || cost.amount < 0 || cost.amount > 200000000) throw new Error("Invalid estimated cost.");
      return { label: text(cost.label, 100, true), amount: cost.amount };
    }),
    days: list(p.days, 14).map((item): PlanDay => {
      const day = record(item);
      const sourceIds = (value: unknown) => [...new Set(list(value, 20).map((id) => integer(id, 1, sourceCount)))];
      const visits = day.visits === undefined ? undefined : list(day.visits, 6).map((item): PlanVisit => {
        const visit = record(item);
        const price = visit.ticketPrice;
        if (price !== null && (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 1000000)) throw new Error("Invalid ticket price.");
        const ids = sourceIds(visit.sourceIds);
        if (price !== null && !ids.length) throw new Error("Ticket prices need a source. Use unknown when not researched.");
        return { place: text(visit.place, 160, true), arrival: text(visit.arrival, 120, true), ticketPrice: price, ticketNote: text(visit.ticketNote, 500, true), sourceIds: ids };
      });
      const legacy = visits === undefined;
      if (visits && !visits.length) throw new Error("Each day needs at least an arrival, departure or visit.");
      return { title: text(day.title, 160, true), location: text(day.location, 160, true), arrival: day.arrival === undefined ? undefined : text(day.arrival, 300, true), visits, morning: text(day.morning ?? "", 1500, legacy), afternoon: text(day.afternoon ?? "", 1500, legacy), evening: text(day.evening ?? "", 1500, legacy), travel: text(day.travel ?? "", 1000), stay: text(day.stay ?? "", 1000), alternative: text(day.alternative ?? "", 1000), sourceIds: sourceIds(day.sourceIds ?? []) };
    }),
  };
  if (result.days.length !== days || !result.costs.length) throw new Error("The plan is incomplete. Please try generating it again.");
  return result;
}
export function parseItinerary(value: unknown, days: number): TripItinerary {
  const p = record(value);
  const sources = list(p.sources, 40).map((item) => { const source = record(item); return { title: text(source.title, 300, true), url: safeSourceUrl(source.url) }; });
  if (!sources.length) throw new Error("Travel research needs source links. Please try again.");
  const researchedAt = text(p.researchedAt, 40, true);
  if (!Number.isFinite(Date.parse(researchedAt))) throw new Error("Invalid research date.");
  return { ...parseItineraryContent(p, days, sources.length), researchProvider: p.researchProvider === undefined ? "gemini" : choice(p.researchProvider, ["tavily", "gemini"] as const), researchKey: p.researchKey === undefined ? undefined : text(p.researchKey, 1000), sources, researchedAt, research: text(p.research, 30000, true), searchSuggestions: list(p.searchSuggestions, 10).map((html) => text(html, 100000)) };
}
export function totalBudget(p: TripPreferences): number | null {
  return p.budget === null ? null : p.budget * (p.budgetBasis === "person" ? p.travellers : 1);
}
export function estimatedTotal(plan: TripItinerary): number { return plan.costs.reduce((sum, cost) => sum + cost.amount, 0); }

export function tripResearchKey(p: TripPreferences): string {
  return JSON.stringify([p.destinations.trim().toLowerCase(), p.origin.trim().toLowerCase(), p.startDate, p.month, p.days, selectedTransports(p.transport).sort(), interestTags(p.interests).sort(), p.stayPreference || "Best fit for budget", "visits-v2"]);
}
export function canReuseTripResearch(p: TripPreferences, previous: TripItinerary | undefined, now = Date.now()): boolean {
  if (!previous || previous.researchProvider !== "tavily" || previous.researchKey !== tripResearchKey(p) || !previous.sources.length || !previous.research) return false;
  const age = now - Date.parse(previous.researchedAt);
  return age >= 0 && age < 24 * 60 * 60 * 1000;
}
export function tripResearchQueries(p: TripPreferences, refinement = ""): string[] {
  const when = p.startDate || p.month || "best season";
  // One deliberately basic request per cache miss; do not silently fan out.
  return [`${p.destinations.slice(0, 100)} from ${p.origin.slice(0, 40)} official tourism places entry tickets hours ${selectedTransports(p.transport).join(" ").slice(0, 50)} arrival costs ${p.stayPreference || "budget stay"} ${when} ${refinement.slice(0, 80)}`.slice(0, 400)];
}
export function normalizeTravelResearch(responses: unknown[]): { research: string; sources: PlanSource[] } {
  const sources: PlanSource[] = [];
  const sections: string[] = [];
  for (const response of responses) {
    const data = record(response);
    for (const item of list(data.results, 20)) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const result = item as Record<string, unknown>;
      if (typeof result.content !== "string" || !result.content.trim() || typeof result.title !== "string") continue;
      try {
        const url = safeSourceUrl(result.url);
        if (sources.some((source) => source.url === url) || sources.length >= 8) continue;
        const title = result.title.trim().slice(0, 300) || new URL(url).hostname;
        sources.push({ title, url });
        sections.push(`[Source ${sources.length}] ${title}\n${result.content.trim().slice(0, 650)}`);
      } catch { /* Ignore unsupported source links. */ }
    }
  }
  if (!sources.length) throw new Error("Travel research didn't return usable sources. Please try again.");
  return { sources, research: sections.join("\n\n") };
}

export function assertTripBudget(plan: TripItinerary, preferences: TripPreferences): void {
  const budget = totalBudget(preferences);
  const estimate = estimatedTotal(plan);
  if (plan.days.some((day) => day.visits)) {
    const labels = plan.costs.map((cost) => cost.label.toLowerCase().trim());
    if (!["transport", "accommodation", "food", "entry tickets & buffer"].every((label) => labels.includes(label))) throw new Error("The estimate must include transport, accommodation, food and entry tickets/buffer. Please regenerate the plan.");
  }
  const knownTickets = plan.days.flatMap((day) => day.visits ?? []).reduce((sum, visit) => sum + (visit.ticketPrice ?? 0) * preferences.travellers, 0);
  const ticketAllowance = plan.costs.find((cost) => cost.label.toLowerCase().trim() === "entry tickets & buffer")?.amount;
  if (ticketAllowance !== undefined && Math.round(ticketAllowance * 100) < Math.round(knownTickets * 100)) throw new Error(`The ticket allowance is ₹${ticketAllowance}, but the listed tickets cost ₹${knownTickets} for all travellers. Please regenerate the plan.`);
  if (Math.round(estimate * 100) < Math.round(knownTickets * 100)) throw new Error("The cost estimate doesn't cover the listed entry tickets. Please regenerate the plan.");
  if (budget !== null && Math.round(estimate * 100) > Math.round(budget * 100)) throw new Error(`Couldn't fit a realistic itinerary within your total group budget of ₹${budget.toLocaleString("en-IN")}. Try fewer destinations, fewer days or different transport. Your budget has not been increased.`);
}

/** Ticket arithmetic is deterministic; never lower cited prices to make a plan fit. */
export function reconcileTicketAllowance(plan: TripItinerary, travellers: number): TripItinerary {
  const ticketTotal = plan.days.flatMap((day) => day.visits ?? []).reduce((sum, visit) => sum + (visit.ticketPrice ?? 0) * travellers, 0);
  return { ...plan, costs: plan.costs.map((cost) => cost.label.toLowerCase().trim() === "entry tickets & buffer" ? { ...cost, amount: Math.max(cost.amount, ticketTotal) } : cost) };
}
