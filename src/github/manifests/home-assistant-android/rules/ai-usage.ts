import { EventType } from "../../../engine/event.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import { androidPRTemplate } from "../pr-template.js";

const SECTION = androidPRTemplate.sections.checklist;

/** When android's PR template got its AI boxes (home-assistant/android#7222). */
const AI_BOXES_SINCE = "2026-07-22T06:12:45Z";

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_REOPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome> {
  const { text, checkboxes } = androidPRTemplate.read(await ctx.target.body()).checklist;
  // The PR description check reports the missing section.
  if (text === undefined) {
    return {
      status: "skip",
      message: `Not checked: the **${SECTION.heading}** section is missing.`,
    };
  }

  const { aiPolicy, aiNotUsed, aiAssisted, aiGenerated } = checkboxes;
  const picked = [aiNotUsed, aiAssisted, aiGenerated].filter((box) => box.ticked);
  const where = `in the **${SECTION.heading}** section of the PR description`;

  // A description from an earlier template has no AI boxes to check.
  const untouched = !aiPolicy.ticked && picked.length === 0;
  if (untouched && (await ctx.target.createdAt()) < AI_BOXES_SINCE) {
    return {
      status: "skip",
      message: "Not checked: this PR was opened before the template asked about AI usage.",
    };
  }

  const problems: string[] = [];
  if (!aiPolicy.ticked) {
    problems.push(`Please read the AI policy and check its box ${where}.`);
  }
  if (picked.length === 0) {
    problems.push(`Please check the box that describes AI usage ${where}.`);
  } else if (picked.length > 1) {
    problems.push(`Please check exactly one of the boxes that describe AI usage ${where}.`);
  }

  return problems.length > 0
    ? { status: "fail", message: problems.join("\n") }
    : { status: "pass", message: picked[0].text };
}

export const aiUsage = check({
  id: "ai-usage",
  title: "AI usage",
  description: "Requires exactly one of the AI usage boxes of the PR description to be checked.",
  allowBots: false,
  events: [
    EventType.PULL_REQUEST_OPENED,
    EventType.PULL_REQUEST_REOPENED,
    EventType.PULL_REQUEST_EDITED,
    EventType.PULL_REQUEST_SYNCHRONIZE,
    EventType.ON_DEMAND,
  ],
  evaluate,
});
