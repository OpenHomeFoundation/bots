/**
 * When each item's latest full evaluation started, by `owner/repo#number`.
 * Lets the scheduler leave out an item somebody else evaluated after a sweep
 * flagged it (another sweep, an `evaluate` effect, `@<slug> update`).
 *
 * Only on-demand dispatches count: a webhook dispatch runs just the rules
 * subscribed to its event.
 */
const startedAt = new Map<string, number>();

/** Far longer than the minutes between a sweep's listing and its last evaluation. */
const RETENTION_MS = 60 * 60 * 1000;

export function recordEvaluation(key: string, at: number): void {
  // Re-inserting keeps the map ordered by time, oldest first.
  startedAt.delete(key);
  startedAt.set(key, at);
  for (const [oldest, time] of startedAt) {
    if (time > at - RETENTION_MS) break;
    startedAt.delete(oldest);
  }
}

export function evaluatedSince(key: string, since: number): boolean {
  return (startedAt.get(key) ?? Number.NEGATIVE_INFINITY) >= since;
}

/** Test hook: forget every evaluation so cases don't see each other's. */
export function resetEvaluations(): void {
  startedAt.clear();
}
