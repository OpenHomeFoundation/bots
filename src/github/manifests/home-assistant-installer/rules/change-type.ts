import { EventType } from "../../../engine/event.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import type { Effect } from "../../../engine/types.js";
import { installerPRTemplate } from "../pr-template.js";

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome> {
  const { text, checkboxes } = installerPRTemplate.read(await ctx.target.body()).typeOfChange;
  // The PR description check reports the missing section; labels stay as they are.
  if (text === undefined) {
    return { status: "skip", message: "Not checked: the **Type of Change** section is missing." };
  }

  const boxes = Object.values(checkboxes);
  const ticked = boxes.filter((box) => box.ticked);
  if (ticked.length === 0) {
    return {
      status: "fail",
      message: "Please check at least one **Type of Change** box in the PR description.",
    };
  }

  const current = await ctx.target.labels();
  const picked = ticked.map((box) => box.data.label);
  const stale = boxes
    .filter((box) => !box.ticked && current.includes(box.data.label))
    .map((box) => box.data.label);

  const effects: Effect[] = [{ type: "addLabels", labels: picked }];
  if (stale.length > 0) effects.push({ type: "removeLabels", labels: stale });
  return {
    status: "pass",
    message: `Type of change: ${picked.map((label) => `\`${label}\``).join(", ")}`,
    effects,
  };
}

export const changeType = check({
  id: "type-of-change",
  title: "Type of change",
  description:
    "Requires a checked type of change in the PR description, and keeps the PR's change type " +
    "labels in sync with it.",
  allowBots: false,
  events: [
    EventType.PULL_REQUEST_OPENED,
    EventType.PULL_REQUEST_EDITED,
    EventType.PULL_REQUEST_SYNCHRONIZE,
    EventType.ON_DEMAND,
  ],
  evaluate,
});
