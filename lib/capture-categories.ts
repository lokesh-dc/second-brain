const CATEGORY_KEYWORDS: { name: string; words: string[] }[] = [
  { name: "Travel", words: ["trip", "travel", "flight", "hotel", "hostel", "bus", "train", "taxi", "cab", "vacation", "holiday", "stay", "check-in", "checkin", "airport", "station"] },
  { name: "Expenses", words: ["spent", "paid", "bought", "pay", "fare", "cost", "bill", "rent", "fee", "ticket", "price", "purchase", "ordered", "₹", "rs", "rs."] },
  { name: "Reading", words: ["read", "reading", "book", "novel", "article", "blog"] },
  { name: "Ideas", words: ["idea", "thought", "startup", "plan", "someday", "what if"] },
  { name: "Shopping", words: ["shopping", "amazon", "flipkart", "shoes", "clothes", "shirt", "order"] },
  { name: "Health", words: ["gym", "run", "running", "doctor", "workout", "yoga", "sleep", "weight", "health"] },
  { name: "Media", words: ["movie", "watched", "song", "show", "series", "game", "anime", "podcast"] },
];

// A journal project or a single routine activity is not necessarily a reflection.
export function isDailyReflection(text: string): boolean {
  return /\b(?:feeling|felt|feel|grateful|gratitude|my day|how my day|today was|yesterday was|good day|bad day|daily reflection|dear diary)\b/i.test(text);
}

function includesTerm(text: string, term: string): boolean {
  if (term === "₹") return text.includes(term);
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "iu").test(text);
}

export function guessCategories(text: string): string[] {
  if (isDailyReflection(text)) return ["Journal"];
  return CATEGORY_KEYWORDS.filter(({ words }) => words.some((word) => includesTerm(text, word)))
    .map(({ name }) => name).slice(0, 2);
}
