import assert from "node:assert/strict";
import test from "node:test";
import { parsePreferences, parseItinerary, totalBudget, estimatedTotal } from "../lib/trip-planning.ts";

const preferences = { destinations: "Jaisalmer and Jodhpur", origin: "Delhi", startDate: "2027-01-10", month: "", days: 2, travellers: 2, budget: 15000, budgetBasis: "person", transport: "Train", pace: "balanced", interests: "Photography", notes: "" };
const day = { title: "Explore", location: "City", morning: "Arrive", afternoon: "Explore", evening: "Rest", travel: "Transit buffer", stay: "Central area", alternative: "Rest", sourceIds: [1] };
const plan = { title: "Trip", summary: "Estimate with transit time", route: "Delhi → destination → Delhi", tips: ["Confirm transport before booking"], costs: [{ label: "Transport", amount: 5000 }, { label: "Stay", amount: 2000 }], days: [day, day], sources: [{ title: "Tourism", url: "https://www.tourism.rajasthan.gov.in/" }], researchedAt: "2026-12-07T12:00:00Z", research: "Research notes", searchSuggestions: [] };

test("per-person budgets become a whole-group trip budget", () => {
  assert.equal(totalBudget(parsePreferences(preferences)), 30000);
  assert.equal(totalBudget(parsePreferences({ ...preferences, budgetBasis: "total" })), 15000);
  assert.equal(totalBudget(parsePreferences({ ...preferences, budget: null })), null);
  assert.equal(totalBudget(parsePreferences({ ...preferences, budget: 0 })), 0);
});
test("invalid dates, unbounded durations and nonnumeric budgets are rejected", () => {
  for (const input of [null, { ...preferences, startDate: "2027-02-30" }, { ...preferences, days: 0 }, { ...preferences, days: 15 }, { ...preferences, travellers: 1.5 }, { ...preferences, budget: Infinity }, { ...preferences, budget: "15000" }, { ...preferences, pace: "unknown" }]) assert.throws(() => parsePreferences(input));
});
test("complete sourced itineraries round-trip with computed group cost", () => {
  const parsed = parseItinerary(plan, 2);
  assert.equal(parsed.days.length, 2);
  assert.equal(estimatedTotal(parsed), 7000);
});
test("missing days and invalid citations cannot be saved", () => {
  assert.throws(() => parseItinerary({ ...plan, days: [day] }, 2));
  assert.throws(() => parseItinerary({ ...plan, sources: [] }, 2));
  assert.throws(() => parseItinerary({ ...plan, days: [{ ...day, sourceIds: [2] }, day] }, 2));
});
test("unsafe source links and invalid cost estimates are rejected", () => {
  for (const url of ["javascript:alert(1)", "https://user:password@example.com/", "http://example.com"]) assert.throws(() => parseItinerary({ ...plan, sources: [{ title: "Bad", url }] }, 2));
  assert.throws(() => parseItinerary({ ...plan, costs: [{ label: "Stay", amount: -10 }] }, 2));
  assert.throws(() => parseItinerary({ ...plan, researchedAt: "not a date" }, 2));
});
test("manual day edits may have no research citation", () => {
  const parsed = parseItinerary({ ...plan, days: [{ ...day, morning: "Meet a friend", sourceIds: [] }, day] }, 2);
  assert.deepEqual(parsed.days[0].sourceIds, []);
});

test("Tavily snippets retain source IDs, deduplicate links and reject unsafe results", async () => {
  const { normalizeTravelResearch } = await import("../lib/trip-planning.ts");
  const result = normalizeTravelResearch([
    { results: [{ title: "Tourism", url: "https://example.com/fort", content: "Opening information" }, { title: "Bad", url: "javascript:alert(1)", content: "Ignore this" }] },
    { results: [{ title: "Duplicate", url: "https://example.com/fort", content: "Same page" }, { title: "Transport", url: "https://example.com/train", content: "Travel time" }, { title: "Empty", url: "https://example.com/empty", content: "" }] },
  ]);
  assert.equal(result.sources.length, 2);
  assert.match(result.research, /\[Source 1\] Tourism/);
  assert.match(result.research, /\[Source 2\] Transport/);
  assert.doesNotMatch(result.research, /Ignore this|Same page/);
  assert.throws(() => normalizeTravelResearch([{ results: [] }]));
});

test("research uses one bounded search and include requested new travel facts", async () => {
  const { tripResearchQueries } = await import("../lib/trip-planning.ts");
  const queries = tripResearchQueries(preferences, "Add Bikaner");
  assert.equal(queries.length, 1);
  assert.match(queries[0], /Bikaner/);
  assert.match(queries[0], /Delhi/);
  assert.ok(tripResearchQueries({ ...preferences, destinations: "x".repeat(400), origin: "y".repeat(120) }, "z".repeat(1500)).every((query) => query.length <= 400));
});

test("research is reusable only for matching Tavily trips within 24 hours", async () => {
  const { canReuseTripResearch, tripResearchKey } = await import("../lib/trip-planning.ts");
  const previous = { ...plan, researchProvider: "tavily", researchKey: tripResearchKey(preferences) };
  const now = Date.parse(previous.researchedAt);
  assert.equal(canReuseTripResearch(preferences, previous, now + 3600000), true);
  assert.equal(canReuseTripResearch(preferences, previous, now + 86400000), false);
  assert.equal(canReuseTripResearch(preferences, previous, now - 1), false);
  assert.equal(canReuseTripResearch({ ...preferences, destinations: "Bikaner" }, previous, now), false);
  assert.equal(canReuseTripResearch({ ...preferences, transport: "Flight" }, previous, now), false);
  assert.equal(canReuseTripResearch(preferences, { ...previous, researchProvider: "gemini" }, now), false);
  assert.equal(canReuseTripResearch(preferences, { ...previous, research: "" }, now), false);
});

test("saving and reloading preserves Tavily cache provenance and original research time", async () => {
  const { tripResearchKey } = await import("../lib/trip-planning.ts");
  const saved = parseItinerary({ ...plan, researchProvider: "tavily", researchKey: tripResearchKey(preferences) }, 2);
  assert.equal(saved.researchProvider, "tavily");
  assert.equal(saved.researchKey, tripResearchKey(preferences));
  assert.equal(saved.researchedAt, plan.researchedAt);
  assert.equal(parseItinerary(plan, 2).researchProvider, "gemini");
});

test("fixed dates determine duration even when a submitted days value disagrees", () => {
  const result = parsePreferences({ ...preferences, startDate: "2027-01-10", endDate: "2027-01-14", days: 99 });
  assert.equal(result.days, 5);
  assert.equal(result.endDate, "2027-01-14");
});

test("date ranges include both endpoints across month, year and leap-day boundaries", () => {
  for (const [startDate, endDate, expected] of [["2027-01-10", "2027-01-10", 1], ["2026-12-30", "2027-01-02", 4], ["2028-02-28", "2028-03-01", 3]]) {
    assert.equal(parsePreferences({ ...preferences, startDate, endDate }).days, expected);
  }
});

test("fixed date ranges reject missing, reversed, impossible and over-limit return dates", () => {
  for (const endDate of ["", "2027-01-09", "2027-02-30", "2027-01-24"]) assert.throws(() => parsePreferences({ ...preferences, endDate }));
  assert.throws(() => parsePreferences({ ...preferences, startDate: "", endDate: "2027-01-14" }));
});

test("flexible plans keep the user's duration and optional month", () => {
  const result = parsePreferences({ ...preferences, startDate: "", endDate: "", month: "2027-02", days: 6 });
  assert.equal(result.days, 6);
  assert.equal(result.month, "2027-02");
  assert.equal(result.endDate, "");
});

test("older saved preferences derive a return date from their original duration", () => {
  assert.equal(parsePreferences(preferences).endDate, "2027-01-11");
});

test("transport choices can combine intercity and rented local vehicles", () => {
  const result = parsePreferences({ ...preferences, transport: ["Train", "Bus", "Rented bike", "Train"], interests: ["Photography", "Stargazing"], stayPreference: "Hostel" });
  assert.deepEqual(result.transport, ["Train", "Bus", "Rented bike"]);
  assert.deepEqual(result.interests, ["Photography", "Stargazing"]);
  assert.equal(result.stayPreference, "Hostel");
  assert.deepEqual(parsePreferences(preferences).transport, ["Train"]);
  assert.throws(() => parsePreferences({ ...preferences, transport: [] }));
  assert.throws(() => parsePreferences({ ...preferences, transport: ["Flexible", "Train"] }));
  assert.throws(() => parsePreferences({ ...preferences, stayPreference: "Unknown" }));
});

test("a 20k budget rejects a 1.1L itinerary and respects per-person versus whole-group limits", async () => {
  const { assertTripBudget } = await import("../lib/trip-planning.ts");
  const p = { ...preferences, budget: 20000, budgetBasis: "total" };
  assert.throws(() => assertTripBudget({ ...plan, costs: [{ label: "Total", amount: 110000 }] }, p), /Couldn't fit/);
  assert.doesNotThrow(() => assertTripBudget({ ...plan, costs: [{ label: "Total", amount: 20000 }] }, p));
  assert.throws(() => assertTripBudget({ ...plan, costs: [{ label: "Total", amount: 20000.01 }] }, p));
  assert.doesNotThrow(() => assertTripBudget({ ...plan, costs: [{ label: "Total", amount: 35000 }] }, { ...p, budgetBasis: "person" }));
});

test("arrival and visit cards retain sourced tickets and selected stay areas", async () => {
  const { assertTripBudget } = await import("../lib/trip-planning.ts");
  const visitDay = { title: "Fort", location: "City", arrival: "Around 9 AM local", stay: "Old town hostel", visits: [{ place: "Fort", arrival: "10 AM", ticketPrice: 100, ticketNote: "Per adult; confirm eligibility", sourceIds: [1] }], sourceIds: [] };
  const costs = [{ label: "Transport", amount: 3000 }, { label: "Accommodation", amount: 2000 }, { label: "Food", amount: 1000 }, { label: "Entry tickets & buffer", amount: 1000 }];
  const parsed = parseItinerary({ ...plan, costs, days: [visitDay, visitDay] }, 2);
  assert.equal(parsed.days[0].visits[0].ticketPrice, 100);
  assert.equal(parsed.days[0].stay, "Old town hostel");
  assert.doesNotThrow(() => assertTripBudget(parsed, preferences));
  assert.throws(() => assertTripBudget({ ...parsed, costs: [{ label: "Transport", amount: 100 }] }, preferences));
  assert.throws(() => parseItinerary({ ...plan, days: [{ ...visitDay, visits: [{ ...visitDay.visits[0], sourceIds: [] }] }, visitDay] }, 2), /source/);
  assert.equal(parseItinerary({ ...plan, days: [{ ...visitDay, visits: [{ ...visitDay.visits[0], ticketPrice: null, sourceIds: [] }] }, visitDay] }, 2).days[0].visits[0].ticketPrice, null);
});

test("ticket arithmetic increases the allowance without discounting researched prices or bypassing budget", async () => {
  const { reconcileTicketAllowance, assertTripBudget } = await import("../lib/trip-planning.ts");
  const ticketPlan = { ...plan, costs: [{ label: "Transport", amount: 19000 }, { label: "Accommodation", amount: 1000 }, { label: "Food", amount: 1000 }, { label: "Entry tickets & buffer", amount: 10 }], days: [{ ...day, visits: [{ place: "Fort", arrival: "10 AM", ticketPrice: 500, ticketNote: "Per adult", sourceIds: [1] }] }, day] };
  const result = reconcileTicketAllowance(ticketPlan, 2);
  assert.equal(result.costs[3].amount, 1000);
  assert.equal(result.days[0].visits[0].ticketPrice, 500);
  assert.throws(() => assertTripBudget(result, { ...preferences, budget: 20000, budgetBasis: "total" }));
});
