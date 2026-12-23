import { EventType } from "../../../engine/event.js";
import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";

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
 * Requirement files whose diff carries the `pkg==version` pins. Not
 * `package_constraints.txt`: a real bump repeats its pin in these, and a pin
 * found only there constrains an indirect dependency.
 */
const REQUIREMENT_FILES = new Set([
  "requirements.txt",
  "requirements_all.txt",
  "requirements_docs.txt",
  "requirements_test.txt",
  "requirements_test_all.txt",
]);

/** Files a bump may change freely. */
const BUMP_FILES = new Set([...REQUIREMENT_FILES, "package_constraints.txt"]);

/** A changed requirement line: `-pkg==1.0` or `+pkg[extra]==1.1`. */
const PIN = /^([+-])([A-Za-z0-9][A-Za-z0-9._-]*)(?:\[[^\]]*\])?==([^\s;#]+)\s*$/;

/**
 * A changed line listing pins, as in `manifest.json` or `pyproject.toml`:
 * `"pkg==1.0",`, `"requirements": ["pkg==1.0"]` or `extra = ["pkg==1.0"]`.
 */
const LISTED_PINS =
  /^[+-]\s*(?:"requirements":\s*\[|[\w-]+\s*=\s*\[)?\s*(?:"[^"]*==[^"]*",?\s*)+(?:\],?)?\s*$/;

interface Bump {
  name: string;
  version: string;
  previous: string;
}

function basename(path: string): string {
  return path.split("/").pop() ?? path;
}

/** PEP 503 name normalization. */
function normalize(name: string): string {
  return name.toLowerCase().replace(/[-_.]+/g, "-");
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The single package whose pin the requirement files move from one version to
 * another, or undefined when they add, remove or replace packages, or move
 * several, or disagree.
 */
function singleBump(files: ListPullRequestFiles): Bump | undefined {
  const added = new Map<string, { name: string; version: string }>();
  const removed = new Map<string, Set<string>>();
  for (const file of files) {
    if (!REQUIREMENT_FILES.has(basename(file.filename))) continue;
    for (const line of (file.patch ?? "").split("\n")) {
      const match = PIN.exec(line);
      if (!match) continue;
      const [, sign, name, version] = match;
      const key = normalize(name);
      if (sign === "+") {
        const prior = added.get(key);
        if (prior && prior.version !== version) return undefined;
        if (!prior) added.set(key, { name, version });
      } else {
        removed.set(key, (removed.get(key) ?? new Set()).add(version));
      }
    }
  }
  if (added.size !== 1 || removed.size !== 1) return undefined;
  const [[key, bump]] = added;
  const old = removed.get(key);
  if (old?.size !== 1 || old.has(bump.version)) return undefined;
  return { ...bump, previous: [...old][0] };
}

/**
 * Whether the PR changes nothing but the bump: requirement files,
 * `package_constraints.txt`, and elsewhere only lines that list pins or
 * restate the old or new version (`"1.2.3"` or `==1.2.3`), such as the
 * frontend's generated `FRONTEND_VERSION`. Tests count as other changes, and
 * so does a file whose diff GitHub omits.
 */
function onlyBumps(files: ListPullRequestFiles, bump: Bump): boolean {
  const versions = [bump.version, bump.previous].map(escapeRegExp).join("|");
  const restates = new RegExp(`(?:"|==)(?:${versions})(?![\\w.])`);
  return files.every((file) => {
    if (BUMP_FILES.has(basename(file.filename))) return true;
    if (file.patch === undefined) return false;
    return file.patch
      .split("\n")
      .filter((line) => /^[+-]/.test(line))
      .every((line) => LISTED_PINS.test(line) || restates.test(line));
  });
}

/** Whether the release number goes down; pre- and post-release suffixes are ignored. */
function isDowngrade({ previous, version }: Bump): boolean {
  const release = (text: string) => /^\d+(?:\.\d+)*/.exec(text)?.[0] ?? "";
  return release(version).localeCompare(release(previous), "en", { numeric: true }) < 0;
}

/**
 * `Bump <package> to <version>`, or `Downgrade` when the version goes down, for
 * a PR that does nothing but move one pin. Either verb is accepted.
 */
function bumpTitle(
  files: ListPullRequestFiles,
): { suggestion: string; matches: (title: string) => boolean } | undefined {
  const bump = singleBump(files);
  if (!bump || !onlyBumps(files, bump)) return undefined;
  const { name, version } = bump;
  const titles = [`Bump ${name} to ${version}`, `Downgrade ${name} to ${version}`];
  return {
    suggestion: titles[isDowngrade(bump) ? 1 : 0],
    matches: (title) => titles.includes(title),
  };
}

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome> {
  const pr = ctx.target;
  const title = (await pr.title()).trim();
  if (/^revert\b/i.test(title)) return { status: "skip", message: "Not checked on reverts." };

  const bump = bumpTitle(await pr.files());
  if (bump) {
    // The style checks must not reject the title asked for here, such as for its length.
    return bump.matches(title)
      ? { status: "pass", message: "The title is clear." }
      : {
          status: "fail",
          message: `Rename this PR to \`${bump.suggestion}\` and explain why the bump is needed in the description.`,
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
    "Fails single dependency bumps not titled `Bump <package> to <version>`, " +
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
