import type { Octokit } from "@octokit/rest";
import type { Rule } from "../engine/types.js";

/** One issue or pull request of the repository a sweep was asked about. */
export interface StaleItem {
  kind: "pull_request" | "issue";
  number: number;
}

export interface SweepContext {
  github: Octokit;
  repo: { owner: string; name: string; fullName: string };
  /** The repository's `releaseBranches`; empty when it declares none. */
  releaseBranches: readonly string[];
}

/**
 * Finds the items whose state on GitHub no longer matches what the bot left
 * there, for changes no webhook announces. The scheduler asks every
 * `intervalMs` and re-evaluates what comes back (see sweep.service.ts).
 *
 * A sweep keeps no state: it reads what the rules wrote (a label, a comment)
 * and compares it with the facts, so an item it keeps returning is one the
 * evaluation did not fix. Leave out what an evaluation cannot fix (a locked
 * item): it would use up the run's evaluations every time. Read in bulk — a
 * call per item costs more than the evaluations it saves.
 */
export interface Sweep {
  /** Identifies the sweep in logs and as the `sweep:<name>` job. */
  name: string;
  description: string;
  intervalMs: number;
  /**
   * The sweep runs on a repository that has at least one of these rules
   * enabled, and on every repository when there are none.
   */
  rules?: readonly Rule[];
  stale(context: SweepContext): Promise<StaleItem[]>;
}
