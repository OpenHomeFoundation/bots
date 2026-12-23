import { EventType } from "../engine/event.js";
import type { RuleContext } from "../engine/model/rule-context.js";
import { on } from "../engine/rule.js";
import type { Rule, RuleOutput } from "../engine/types.js";

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_CLOSED
  | EventType.PULL_REQUEST_REOPENED;

/** How many branches of a stack are followed before giving up. */
const MAX_STACK_BRANCHES = 10;

/**
 * Pokes the PRs stacked on this one when it opens, closes, reopens or changes
 * its target, so their merge target check sees the stack as it is now.
 */
export function pokeStacked(config: { base: string }): Rule {
  async function evaluate(ctx: RuleContext<HandledEvent>): Promise<RuleOutput> {
    if (ctx.event.type === EventType.PULL_REQUEST_EDITED && !ctx.event.previousBaseRef) return {};

    // Most PRs target the base branch; a PR from it has no stack above it.
    const seen = new Set([config.base]);
    const branches = [await ctx.target.headBranch()];
    const stacked = new Set<number>();
    for (const branch of branches) {
      if (!branch || seen.has(branch) || seen.size > MAX_STACK_BRANCHES) continue;
      seen.add(branch);
      for (const pr of await ctx.openPullRequestsInto(branch)) {
        stacked.add(pr.number);
        branches.push(pr.headBranch);
      }
    }

    return {
      effects: [...stacked].map((number) => ({
        type: "evaluate",
        target: { owner: ctx.repo.owner, repo: ctx.repo.name, number },
      })),
    };
  }

  return {
    name: "poke-stacked",
    description: "Pokes the PRs stacked on this one, so they see its changes",
    events: on(
      [
        EventType.PULL_REQUEST_OPENED,
        EventType.PULL_REQUEST_EDITED,
        EventType.PULL_REQUEST_CLOSED,
        EventType.PULL_REQUEST_REOPENED,
      ],
      evaluate,
    ),
  };
}
