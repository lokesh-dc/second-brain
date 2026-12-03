/** A conservative identity key: keep meaningful words such as bank and card names. */
export function entityMatchKey(name: string): string {
  let key = name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
  // Payment and repayment describe actions on a card, not different cards.
  if (/\bcredit card\b/.test(key)) {
    key = key.replace(/\b(?:payment|payments|repayment|repayments|bill)\b/g, " ").trim().replace(/\s+/g, " ");
  }
  return key;
}

export function findMatchingEntity<T extends { name: string; type: string | null }>(
  entity: { name: string; type: string },
  candidates: T[],
): T | undefined {
  const key = entityMatchKey(entity.name);
  if (!key) return undefined;
  const matches = candidates.filter((candidate) =>
    candidate.type?.toLowerCase() === entity.type.toLowerCase() && entityMatchKey(candidate.name) === key,
  );
  // Do not guess when the existing data already contains duplicate identities.
  return matches.length === 1 ? matches[0] : undefined;
}

const GENERIC_WORDS = new Set(["the", "and", "for", "with", "card", "credit", "payment", "payments", "repayment", "repayments", "bill", "spent", "paid"]);

/** Rank entities using distinctive words already typed, including partial names. */
export function suggestEntities<T extends { name: string }>(text: string, entities: T[], limit = 4): T[] {
  const tokens = entityMatchKey(text).split(" ").filter((word) => word.length >= 3 && !GENERIC_WORDS.has(word) && !/^\d+$/.test(word));
  if (!tokens.length) return [];
  return entities.flatMap((entity) => {
    const words = entityMatchKey(entity.name).split(" ").filter((word) => word.length >= 3 && !GENERIC_WORDS.has(word) && !/^\d+$/.test(word));
    const score = words.reduce((total, word) => total + (tokens.some((token) => token === word) ? 2 : tokens.some((token) => word.startsWith(token)) ? 1 : 0), 0);
    return score ? [{ entity, score }] : [];
  }).sort((a, b) => b.score - a.score || a.entity.name.localeCompare(b.entity.name)).slice(0, limit).map(({ entity }) => entity);
}
