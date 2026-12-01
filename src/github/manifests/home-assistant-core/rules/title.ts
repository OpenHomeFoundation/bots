import { EventType } from "../../../engine/event.js";
import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import { pickedTypeLabels } from "../helpers/change-type.js";
import {
  type Bump,
  isUpgrade,
  singleBump,
  touchesCode,
  touchesTests,
} from "../helpers/dependency-bump.js";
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

/** The title a PR of some shape should have. */
interface Expectation {
  matches: (title: string) => boolean;
  suggestion: string;
  /** Follows "Rename this PR to `…`". */
  advice?: string;
  /** The bot can't tell whether the PR is what its shape suggests. */
  uncertain?: boolean;
}

/** Frontend releases are titled `Update frontend to …`. */
const FRONTEND = "home-assistant-frontend";

/**
 * The titles accepted for a bump: the package as pinned, the new version,
 * `and adjust tests` when tests change. The verb follows the direction of the
 * bump; either is accepted when the versions can't be compared.
 */
function bumpTitles(bump: Bump, tests: boolean): string[] {
  const { name, version } = bump;
  const upgrade = isUpgrade(bump);
  const suffix = tests ? " and adjust tests" : "";
  const titles: string[] = [];
  if (upgrade !== false) {
    if (name === FRONTEND) titles.push(`Update frontend to ${version}${suffix}`);
    titles.push(`Bump ${name} to ${version}${suffix}`);
  }
  if (upgrade !== true) titles.push(`Downgrade ${name} to ${version}${suffix}`);
  return titles;
}

function bumpTitle(files: ListPullRequestFiles, ticked: boolean): Expectation | undefined {
  const bump = singleBump(files);
  if (!bump) return;
  // A bump next to code is often a feature or fix that happens to need it, so
  // it is only flagged when the author says it is a bump, and only as a warning.
  const uncertain = touchesCode(files);
  if (uncertain && !ticked) return;
  const titles = bumpTitles(bump, touchesTests(files));
  return {
    matches: (title) => titles.includes(title),
    suggestion: titles[0],
    advice:
      (uncertain ? " if the bump is its purpose," : "") +
      " and explain why the bump is needed in the description",
    uncertain,
  };
}

async function expectedTitle(
  ctx: RuleContext<HandledEvent>,
  body: string | null,
): Promise<Expectation | undefined> {
  const ticked = pickedTypeLabels(body).includes("dependency");
  return bumpTitle(await ctx.target.files(), ticked);
}

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome> {
  const pr = ctx.target;
  if (await isReleasePR(pr)) {
    return { status: "skip", message: "Not checked on release PRs." };
  }

  const title = (await pr.title()).trim();
  if (/^revert\b/i.test(title)) return { status: "skip", message: "Not checked on reverts." };

  const expected = await expectedTitle(ctx, await pr.body());
  if (expected && !expected.matches(title)) {
    return {
      status: expected.uncertain ? "warn" : "fail",
      message: `Rename this PR to \`${expected.suggestion}\`${expected.advice ?? ""}.`,
    };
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
    "Fails dependency bumps that aren't titled in the usual form, " +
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
