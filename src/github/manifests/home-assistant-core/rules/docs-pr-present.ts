import { slugOf } from "../../../../util/item-ref.js";
import { EventType } from "../../../engine/event.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import { HomeAssistantRepository } from "../../home-assistant-org.js";
import { addsNewIntegration } from "../helpers/new-integration.js";
import { addsNewPlatform } from "../helpers/new-platform.js";
import { parseFiles } from "../helpers/parse-path.js";
import { CoreLabel } from "../labels.js";
import { corePRTemplate } from "../pr-template.js";

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_REOPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.PULL_REQUEST_LABELED
  | EventType.PULL_REQUEST_UNLABELED
  | EventType.ON_DEMAND;

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome | undefined> {
  if ("label" in ctx.event && ctx.event.label !== CoreLabel.DOCS_MISSING) return;

  const description = corePRTemplate.read(await ctx.target.body());

  // Derived from the PR itself, never from the labels other rules maintain:
  // those change in the same dispatch, too late to read here.
  const parsed = await parseFiles(await ctx.target.files());
  const hasNewIntegrationOrPlatform =
    description.typeOfChange.checkboxes.newIntegration.ticked ||
    addsNewIntegration(parsed) ||
    addsNewPlatform(parsed);
  const hasDocsMissingLabel = (await ctx.target.labels()).includes(CoreLabel.DOCS_MISSING);
  const docsApplies = hasNewIntegrationOrPlatform || hasDocsMissingLabel;

  // Skip when there's no signal that docs are needed.
  if (!docsApplies) {
    return {
      status: "skip",
      message: "Not a new integration or platform — no documentation PR required.",
    };
  }

  const { additionalInformation } = corePRTemplate.sections;
  // The PR description check reports the missing section.
  if (description.additionalInformation.text === undefined && !hasDocsMissingLabel) {
    return {
      status: "skip",
      message: `Not checked: the **${additionalInformation.heading}** section is missing.`,
    };
  }
  const linked = description.additionalInformation.links.some(
    (link) => slugOf(link) === HomeAssistantRepository.HOME_ASSISTANT_IO,
  );
  if (linked && !hasDocsMissingLabel) return { status: "pass", message: "Documentation PR linked" };
  return {
    status: "fail",
    message: linked
      ? "Missing documentation PR"
      : `Missing documentation PR: link it in the **${additionalInformation.heading}** section.`,
  };
}

export const docsPrPresent = check({
  id: "docs-missing",
  title: "Documentation",
  description:
    "Checks new integrations and platforms link a documentation PR under Additional information",
  events: [
    EventType.PULL_REQUEST_OPENED,
    EventType.PULL_REQUEST_REOPENED,
    EventType.PULL_REQUEST_EDITED,
    EventType.PULL_REQUEST_SYNCHRONIZE,
    EventType.PULL_REQUEST_LABELED,
    EventType.PULL_REQUEST_UNLABELED,
    EventType.ON_DEMAND,
  ],
  evaluate,
});
