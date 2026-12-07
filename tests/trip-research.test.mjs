import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

// Substitute provider/cache boundaries so these tests consume no API credits.
const cacheStub = `
const cache = new Map();
export function unstable_cache(fn, keys, options) {
 return async () => {
  const key = JSON.stringify(keys);
  if (!cache.has(key)) { const pending = fn(); cache.set(key, {pending, tags:options.tags}); pending.catch(()=>cache.delete(key)); }
  return cache.get(key).pending;
 };
}
export function updateTag(tag) { for (const [key,value] of cache) if (value.tags.includes(tag)) cache.delete(key); }
`;
const dataModule = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
registerHooks({ resolve(specifier, context, next) {
  if (specifier === "server-only") return { url: dataModule("export {};"), shortCircuit: true };
  if (specifier === "next/cache") return { url: dataModule(cacheStub), shortCircuit: true };
  if (specifier === "@/lib/ai/groq") return { url: dataModule("export async function chatJSON() { return globalThis.tripTestCompletion(); }"), shortCircuit: true };
  if (specifier.startsWith("@/")) return next(pathToFileURL(path.join(process.cwd(), `${specifier.slice(2)}.ts`)).href, context);
  return next(specifier, context);
}});
const { generateTripItinerary } = await import("../lib/ai/trip-planner.ts");
const preferences = { destinations: "City", origin: "Home", startDate: "", month: "", days: 1, travellers: 1, budget: 1000, budgetBasis: "total", transport: ["Train"], pace: "balanced", interests: [], notes: "" };
const plan = { title: "Trip", summary: "One day", route: "Home to City and back", tips: [], costs: ["Transport", "Accommodation", "Food", "Entry tickets & buffer"].map((label) => ({ label, amount: 100 })), days: [{ title: "Visit", location: "City", arrival: "9 AM", stay: "Return home", visits: [{ place: "Park", arrival: "10 AM", ticketPrice: null, ticketNote: "Confirm price", sourceIds: [] }], sourceIds: [] }] };
process.env.TAVILY_API_KEY = "test-not-a-real-key";
process.env.GROQ_API_KEY = "test-not-a-real-key";
const response = () => Response.json({ results: [{ title: "Tourism", url: "https://example.com/tourism", content: "Visitor information" }], usage: { credits: 1 } });

test("model failure retries reuse one basic search instead of purchasing research again", async (t) => {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (_url, options) => { requests.push(JSON.parse(options.body)); return response(); });
  globalThis.tripTestCompletion = () => ({ ...plan, costs: plan.costs.map((cost) => ({ ...cost, amount: 1000 })) });
  await assert.rejects(generateTripItinerary(preferences, "retry-user"), /budget/);
  globalThis.tripTestCompletion = () => plan;
  await generateTripItinerary(preferences, "retry-user");
  assert.equal(requests.length, 1);
  assert.equal(requests[0].search_depth, "basic");
  assert.equal(requests[0].auto_parameters, false);
  assert.equal(requests[0].include_usage, true);
});

test("simultaneous identical requests share research while different users stay isolated", async (t) => {
  let calls = 0;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  t.mock.method(globalThis, "fetch", async () => { calls++; await gate; return response(); });
  globalThis.tripTestCompletion = () => plan;
  const a = generateTripItinerary(preferences, "concurrent-user");
  const b = generateTripItinerary(preferences, "concurrent-user");
  release();
  await Promise.all([a, b]);
  assert.equal(calls, 1);
  await generateTripItinerary(preferences, "different-user");
  assert.equal(calls, 2);
});

test("explicit research refresh makes exactly one new search", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => { calls++; return response(); });
  globalThis.tripTestCompletion = () => plan;
  await generateTripItinerary(preferences, "refresh-user");
  await generateTripItinerary(preferences, "refresh-user", undefined, undefined, true);
  await generateTripItinerary(preferences, "refresh-user");
  assert.equal(calls, 2);
});

test("24-hour expiry performs one blocking refresh, not a background and foreground search", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => { calls++; return response(); });
  globalThis.tripTestCompletion = () => plan;
  await generateTripItinerary(preferences, "expired-user");
  const later = Date.now() + 86400001;
  t.mock.method(Date, "now", () => later);
  await generateTripItinerary(preferences, "expired-user");
  assert.equal(calls, 2);
});
