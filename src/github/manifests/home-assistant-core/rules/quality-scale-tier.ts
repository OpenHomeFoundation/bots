import { EventType } from "../../../engine/event.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import { tierChange } from "../helpers/quality-scale-title.js";
import { isReleasePR } from "../helpers/release-pr.js";

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_REOPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome> {
  if (await isReleasePR(ctx.target)) {
    return { status: "skip", message: "Not checked on release PRs." };
  }

  const change = tierChange(await ctx.target.files());
  if (!change) return { status: "skip", message: "No quality scale tier change." };
  if (change.standalone) {
    return { status: "pass", message: "The quality scale tier change stands alone." };
  }
  return {
    status: "fail",
    message:
      "Change only the quality scale tier in this PR, and move the other changes to a separate PR.",
  };
}

export const qualityScaleTier = check({
  id: "quality-scale-tier",
  title: "Quality scale",
  waivableBy: "member",
  description:
    "Fails PRs that change an integration's quality scale tier along with anything else; " +
    "a first tier may also update the hassfest list",
  events: [
    EventType.PULL_REQUEST_OPENED,
    EventType.PULL_REQUEST_REOPENED,
    EventType.PULL_REQUEST_EDITED,
    EventType.PULL_REQUEST_SYNCHRONIZE,
    EventType.ON_DEMAND,
  ],
  evaluate,
});
