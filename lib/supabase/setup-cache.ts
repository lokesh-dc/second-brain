// Only a routing preference is cached. Identity and database permissions are
// still verified on every request. Cold server instances simply read the DB.
const completed = new Map<string, number>();
const TTL_MS = 60_000;
const MAX_USERS = 1000;

export function hasRecentSetupCheck(userId: string, now = Date.now()): boolean {
  const expires = completed.get(userId);
  if (!expires) return false;
  if (expires <= now) { completed.delete(userId); return false; }
  return true;
}

export function rememberCompletedSetup(userId: string, now = Date.now()): void {
  completed.delete(userId);
  if (completed.size >= MAX_USERS) completed.delete(completed.keys().next().value!);
  completed.set(userId, now + TTL_MS);
}
