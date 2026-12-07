import { MERGE_CONFLICT_LABEL, mergeConflict } from "../rules/merge-conflict.js";
import type { StaleItem, Sweep, SweepContext } from "./types.js";

/** How long GitHub gets to compute the states the first listing asked for. */
const SETTLE_MS = 60 * 1000;

/** Set by the stale bot (actions/stale) on a pull request it is about to close. */
const STALE_LABEL = "stale";

const LIST_QUERY = `query($owner: String!, $repo: String!, $cursor: String) {
  repository(owner: $owner, name: $repo) {
    pullRequests(states: OPEN, first: 100, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      nodes { number locked mergeable baseRefName labels(first: 100) { nodes { name } } }
    }
  }
}`;

interface ListedPullRequest {
  number: number;
  locked: boolean;
  mergeable: "MERGEABLE" | "CONFLICTING" | "UNKNOWN";
  baseRefName: string;
  labels: { nodes: ({ name: string } | null)[] };
}

interface ListPage {
  repository: {
    pullRequests: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: (ListedPullRequest | null)[];
    };
  } | null;
}

/** One GraphQL point per 100 open pull requests. */
async function listOpenPullRequests({ github, repo }: SweepContext): Promise<ListedPullRequest[]> {
  const listed: ListedPullRequest[] = [];
  let cursor: string | null = null;
  do {
    const page: ListPage = await github.graphql(LIST_QUERY, {
      owner: repo.owner,
      repo: repo.name,
      cursor,
    });
    const pullRequests = page.repository?.pullRequests;
    for (const pr of pullRequests?.nodes ?? []) if (pr) listed.push(pr);
    cursor = pullRequests?.pageInfo.hasNextPage ? pullRequests.pageInfo.endCursor : null;
  } while (cursor);
  return listed;
}

async function stale(context: SweepContext): Promise<StaleItem[]> {
  let listed = await listOpenPullRequests(context);
  // GitHub drops the computed state on every push to the base branch and
  // only recomputes it once somebody asks.
  if (listed.some((pr) => pr.mergeable === "UNKNOWN")) {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    listed = await listOpenPullRequests(context);
  }

  return listed
    .filter((pr) => {
      // Still unknown: left for the next run.
      if (pr.mergeable === "UNKNOWN") return false;
      // Dispatch skips a locked pull request, so evaluating it changes nothing.
      if (pr.locked) return false;
      // The rule sits a member's pull request into a release branch out, and
      // asking who is a member would cost a call per item.
      if (context.releaseBranches.includes(pr.baseRefName)) return false;
      const labels = pr.labels.nodes.map((label) => label?.name);
      // The bot's write would count as activity and cancel the pending close.
      if (labels.includes(STALE_LABEL)) return false;
      return (pr.mergeable === "CONFLICTING") !== labels.includes(MERGE_CONFLICT_LABEL);
    })
    .map((pr) => ({ kind: "pull_request", number: pr.number }));
}

/**
 * GitHub sends no webhook when a merge to the base branch leaves a pull
 * request conflicting (or resolves its conflict), so the `merge-conflict`
 * rule only caught up on the PR's next event of its own.
 */
export const mergeConflictSweep: Sweep = {
  name: "merge-conflict",
  description: "Pull requests whose `merge-conflict` label disagrees with their mergeability",
  intervalMs: 60 * 60 * 1000,
  rules: [mergeConflict],
  stale,
};
