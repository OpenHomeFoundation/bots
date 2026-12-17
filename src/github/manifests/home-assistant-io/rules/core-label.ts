import { EventType } from "../../../engine/event.js";
import { matchCodeOwners } from "../../../engine/model/codeowners.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { on } from "../../../engine/rule.js";
import type { Rule, RuleOutput } from "../../../engine/types.js";
import { CORE_TEAM } from "../../home-assistant-org.js";
import { IoLabel } from "../labels.js";

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<RuleOutput | undefined> {
  const [codeowners, files] = await Promise.all([ctx.codeowners(), ctx.target.files()]);
  if (
    codeowners &&
    files.some((f) => matchCodeOwners(f.filename, codeowners)?.owners.includes(CORE_TEAM))
  ) {
    return { effects: [{ type: "addLabels", labels: [IoLabel.CORE] }] };
  }
  if ((await ctx.target.labels()).includes(IoLabel.CORE)) {
    return { effects: [{ type: "removeLabels", labels: [IoLabel.CORE] }] };
  }
}

export const coreLabel: Rule = {
  name: "core-label",
  description:
    "Labels docs PRs `core` when they change a page the core team owns, and removes the " +
    "label once they no longer do.",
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
