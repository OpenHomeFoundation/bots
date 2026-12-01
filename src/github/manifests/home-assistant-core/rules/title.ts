import { EventType } from "../../../engine/event.js";
import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import { fetchIntegrationManifest } from "../../../helpers/integration-manifest.js";
import { tierChange } from "../helpers/manifest-change.js";
import { isReleasePR } from "../helpers/release-pr.js";

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_REOPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

/** `domain:`, `fix(scope):`, `[domain]`, `Brand Name - `. */
const PREFIX = /^(?:\[[^\]]+\]|[\w./-]+(?:\([^)]*\))?!?:(?=\s)|(?:\S+ ){1,2}[-–—] )/;

/** GitHub cuts longer commit subjects off with `…` and moves the rest to the description. */
const MAX_LENGTH = 72;

/** What is wrong with a title's form, whatever the PR does. */
function styleProblems(title: string): string[] {
  const text = title.trim();
  const problems: string[] = [];
  if (PREFIX.test(text)) {
    problems.push("Remove the prefix from the title.");
  } else if (/^\p{Ll}/u.test(text)) {
    problems.push("Start the title with a capital letter.");
  }
  if (/[^.]\.$/.test(text)) problems.push("Remove the dot at the end of the title.");
  const length = [...text].length;
  if (text.endsWith("…")) {
    problems.push(`Shorten the title to at most ${MAX_LENGTH} characters: it was cut off.`);
  } else if (length > MAX_LENGTH) {
    problems.push(`Shorten the title to at most ${MAX_LENGTH} characters: it has ${length}.`);
  }
  if (/#\d+/.test(text)) {
    problems.push("Move the issue or pull request number from the title to the description.");
  }
  return problems;
}

/**
 * `Set quality scale to <tier> in <integration>` for a PR that changes nothing
 * but the tier, with the name the integration has on dev. The "Manifest" check
 * flags a tier change that doesn't stand alone, which has no expected title.
 */
async function qualityScaleTitle(
  files: ListPullRequestFiles,
): Promise<{ suggestion: string; matches: (title: string) => boolean } | undefined> {
  const change = tierChange(files);
  if (!change?.standalone) return undefined;
  const text = `Set quality scale to ${change.tier} in`;
  const name = (await fetchIntegrationManifest(change.domain))?.name;
  return {
    matches: (title) => (name ? title === `${text} ${name}` : title.startsWith(`${text} `)),
    suggestion: `${text} ${name ?? change.domain}`,
  };
}

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome> {
  const pr = ctx.target;
  if (await isReleasePR(pr)) {
    return { status: "skip", message: "Not checked on release PRs." };
  }

  const title = (await pr.title()).trim();
  if (/^revert\b/i.test(title)) return { status: "skip", message: "Not checked on reverts." };

  const qualityScale = await qualityScaleTitle(await pr.files());
  if (qualityScale && !qualityScale.matches(title)) {
    return { status: "fail", message: `Rename this PR to \`${qualityScale.suggestion}\`.` };
  }

  const problems = styleProblems(title);
  return problems.length > 0
    ? { status: "fail", message: problems.join("\n") }
    : { status: "pass", message: "The title is clear." };
}

export const title = check({
  id: "title",
  title: "PR title",
  description:
    "Fails quality scale changes that aren't titled in the usual form, " +
    "and any title with a prefix, a lowercase first letter, a trailing dot, an issue number or more than 72 characters.",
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
