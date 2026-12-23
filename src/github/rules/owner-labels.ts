import { EventType } from "../engine/event.js";
import { matchCodeOwners } from "../engine/model/codeowners.js";
import type { RuleContext } from "../engine/model/rule-context.js";
import { on } from "../engine/rule.js";
import type { Effect, Rule, RuleOutput } from "../engine/types.js";

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

/** @param labels The label for each owner, keyed by the owner as CODEOWNERS writes it (`@org/team`). */
export function ownerLabels(labels: Record<string, string>): Rule {
  const pairs = Object.entries(labels)
    .map(([owner, label]) => `\`${label}\` for ${owner}`)
    .join(", ");

  async function evaluate(ctx: RuleContext<HandledEvent>): Promise<RuleOutput | undefined> {
    // The rule is only registered on repos that have a CODEOWNERS file, so a
    // missing one is a misconfiguration — surface it instead of no-opping.
    const codeowners = await ctx.codeowners();
    if (!codeowners) {
      throw new Error(`No CODEOWNERS file in ${ctx.repo.fullName}`);
    }

    const files = await ctx.target.files();
    const owners = new Set(files.flatMap((f) => matchCodeOwners(f.filename, codeowners)?.owners));
    const current = await ctx.target.labels();

    const toAdd: string[] = [];
    const toRemove: string[] = [];
    for (const [owner, label] of Object.entries(labels)) {
      if (owners.has(owner)) {
        toAdd.push(label);
      } else if (current.includes(label)) {
        toRemove.push(label);
      }
    }

    const effects: Effect[] = [];
    if (toAdd.length > 0) effects.push({ type: "addLabels", labels: toAdd });
    if (toRemove.length > 0) effects.push({ type: "removeLabels", labels: toRemove });
    return effects.length > 0 ? { effects } : undefined;
  }

  return {
    name: "owner-labels",
    description: `Labels PRs by the code owners of the files they change (${pairs}), and removes a label once it no longer applies.`,
    events: on(
      [
        EventType.PULL_REQUEST_OPENED,
        EventType.PULL_REQUEST_EDITED,
        EventType.PULL_REQUEST_SYNCHRONIZE,
        EventType.ON_DEMAND,
      ],
      evaluate,
    ),
  };
}
