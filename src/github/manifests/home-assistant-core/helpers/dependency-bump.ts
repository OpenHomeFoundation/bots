import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";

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

/** Files a bump touches without changing any code. */
const BUMP_FILES = new Set([...REQUIREMENT_FILES, "package_constraints.txt"]);

/**
 * A changed line listing pins, as in `manifest.json` or `pyproject.toml`:
 * `"pkg==1.0",`, `"requirements": ["pkg==1.0"]` or `extra = ["pkg==1.0"]`.
 */
const LISTED_PINS =
  /^[+-]\s*(?:"requirements":\s*\[|[\w-]+\s*=\s*\[)?\s*(?:"[^"]*==[^"]*",?\s*)+(?:\],?)?\s*$/;

const PIN = /^([+-])([A-Za-z0-9][A-Za-z0-9._-]*)(?:\[[^\]]*\])?==([^\s;#]+)\s*$/;

function basename(path: string): string {
  return path.split("/").pop() ?? path;
}

/** PEP 503 name normalization. */
function normalize(name: string): string {
  return name.toLowerCase().replace(/[-_.]+/g, "-");
}

export interface Bump {
  name: string;
  version: string;
  /** The version it moves from; absent when the requirement files disagree. */
  previous?: string;
}

/**
 * The single package whose pin the PR moves from one version to another, or
 * undefined when it adds, removes or replaces packages, or bumps several.
 */
export function singleBump(files: ListPullRequestFiles): Bump | undefined {
  const added = new Map<string, Bump>();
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
        const versions = removed.get(key) ?? new Set<string>();
        versions.add(version);
        removed.set(key, versions);
      }
    }
  }
  if (added.size !== 1 || removed.size !== 1) return undefined;
  const [[key, bump]] = added;
  const old = removed.get(key);
  if (!old || old.has(bump.version)) return undefined;
  return old.size === 1 ? { ...bump, previous: [...old][0] } : bump;
}

const PLAIN_VERSION = /^\d+(?:\.\d+)*$/;

/**
 * Whether the bump moves to a newer version, compared number by number;
 * undefined unless both versions are plain dotted numbers, like `1.10.2`.
 */
export function isUpgrade({ previous, version }: Bump): boolean | undefined {
  if (!previous || !PLAIN_VERSION.test(previous) || !PLAIN_VERSION.test(version)) return;
  const from = previous.split(".").map(Number);
  const to = version.split(".").map(Number);
  for (let i = 0; i < Math.max(from.length, to.length); i++) {
    const delta = (to[i] ?? 0) - (from[i] ?? 0);
    if (delta !== 0) return delta > 0;
  }
  return undefined;
}

/** Whether the PR changes tests. */
export function touchesTests(files: ListPullRequestFiles): boolean {
  return files.some((f) => f.filename.startsWith("tests/"));
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Matches a line restating one of the versions, quoted or pinned: `"1.2.3"`
 * or `==1.2.3`, as in a generated `FRONTEND_VERSION` or a script's pin.
 */
function versionPattern(versions: string[]): RegExp | undefined {
  if (versions.length === 0) return;
  const alternatives = versions.map(escapeRegExp).join("|");
  return new RegExp(`(?:"|==)(?:${alternatives})(?![\\w.])`);
}

/** Whether a diff changes nothing but pins; false when GitHub omits a large diff. */
function onlyPins(patch: string | undefined, version: RegExp | undefined): boolean {
  if (patch === undefined) return false;
  return patch
    .split("\n")
    .filter((line) => /^[+-]/.test(line))
    .every((line) => LISTED_PINS.test(line) || version?.test(line));
}

/**
 * Whether the PR changes more than pins and tests. In any other file, such as
 * `manifest.json` or a generated version file, a change counts as code unless
 * every changed line is a pin or restates the bump's old or new version.
 */
export function touchesCode(files: ListPullRequestFiles, bump?: Bump): boolean {
  const versions = bump ? [bump.version, ...(bump.previous ? [bump.previous] : [])] : [];
  const version = versionPattern(versions);
  return files.some((f) => {
    if (f.filename.startsWith("tests/") || BUMP_FILES.has(basename(f.filename))) return false;
    return !onlyPins(f.patch, version);
  });
}
