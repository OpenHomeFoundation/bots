import { EventType } from "../../../engine/event.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import { QualityScale } from "../../../helpers/integration-manifest.js";
import { addedActions } from "../helpers/actions.js";
import { NEW_INTEGRATION_LABEL } from "../helpers/change-type.js";
import { addedLines, fetchResultingIntegrationManifest } from "../helpers/integration-manifest.js";
import { isNewIntegrationPR, newIntegrationDomains } from "../helpers/new-integration.js";
import { type ParsedPath, parseFiles } from "../helpers/parse-path.js";
import { isReleasePR } from "../helpers/release-pr.js";

/**
 * Files outside its own folders that a new integration is expected to change:
 * generated registries, brand metadata, code owners, requirements and typing.
 */
const ALLOWED_OUTSIDE_INTEGRATION: readonly RegExp[] = [
  /^homeassistant\/generated\//,
  /^homeassistant\/brands\/[^/]+\.json$/,
  /^CODEOWNERS$/,
  /^requirements_(all|test_all)\.txt$/,
  /^\.strict-typing$/,
  /^mypy\.ini$/,
];

const SHOWN_PATHS = 5;

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_REOPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_LABELED
  | EventType.PULL_REQUEST_UNLABELED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

/** A config flow step that belongs in a follow-up PR, not the initial one. */
const DEFERRED_FLOW_STEP = /^\s*(?:async\s+)?def\s+async_step_(reauth|reconfigure)\w*\s*\(/;

const CLASS_DEF = /^class\s+(\w+)(.*)/;

/**
 * The reauth/reconfigure steps the source defines. Subentry flows are left
 * out: reconfigure is the only way to edit a subentry.
 */
function deferredSteps(source: string): string[] {
  const subentryFlows = new Set(["ConfigSubentryFlow"]);
  const steps: string[] = [];
  let inSubentryFlow = false;
  for (const line of source.split("\n")) {
    const cls = CLASS_DEF.exec(line);
    if (cls) {
      inSubentryFlow = cls[2].split(/\W+/).some((name) => subentryFlows.has(name));
      if (inSubentryFlow) subentryFlows.add(cls[1]);
      continue;
    }
    const step = DEFERRED_FLOW_STEP.exec(line);
    if (step && !inSubentryFlow) steps.push(step[1]);
  }
  return steps;
}

/**
 * The reauth/reconfigure flows the PR's config flows add. Reads the added
 * lines of the diff; when GitHub omits the patch (large files), falls back to
 * the file at the PR's head commit.
 */
async function deferredFlows(
  ctx: RuleContext<HandledEvent>,
  parsed: ParsedPath[],
): Promise<Set<string>> {
  const found = new Set<string>();
  for (const p of parsed) {
    if (p.type !== "component" || p.filename !== "config_flow.py" || p.status === "removed") {
      continue;
    }
    const source = p.file.patch ? addedLines(p.file.patch) : await ctx.repoFile(p.path);
    if (!source) continue;
    for (const step of deferredSteps(source)) found.add(step);
  }
  return found;
}

/** Matches a module-level `async_migrate_entry` definition. */
const MIGRATE_ENTRY_PATTERN = /^\s*async\s+def\s+async_migrate_entry\b/m;

const REVIEW_PROCESS =
  "[review process](https://developers.home-assistant.io/docs/review-process/#home-assistant-core)";

const LIST = new Intl.ListFormat("en", { type: "conjunction" });

/**
 * Changed files outside the new integrations' own folders that aren't on the
 * allowlist. Internal integrations are exempt: they often add core features
 * that legitimately reach into hassfest, the loader or other integrations.
 */
async function filesOutsideIntegration(
  ctx: RuleContext<HandledEvent>,
  parsed: ParsedPath[],
): Promise<string[]> {
  const domains = newIntegrationDomains(parsed);
  const ownPrefixes = [...domains].flatMap((d) => [
    `homeassistant/components/${d}/`,
    `tests/components/${d}/`,
  ]);
  const outside = parsed
    .map((p) => p.path)
    .filter(
      (path) =>
        !ownPrefixes.some((prefix) => path.startsWith(prefix)) &&
        !ALLOWED_OUTSIDE_INTEGRATION.some((pattern) => pattern.test(path)),
    )
    .sort();
  if (outside.length === 0) return [];

  for (const domain of domains) {
    const manifest = await fetchResultingIntegrationManifest(ctx, domain);
    if (manifest?.quality_scale === QualityScale.INTERNAL) return [];
  }
  return outside;
}

function listPaths(paths: string[]): string {
  const shown = paths
    .slice(0, SHOWN_PATHS)
    .map((p) => `\`${p}\``)
    .join(", ");
  return paths.length > SHOWN_PATHS ? `${shown} and ${paths.length - SHOWN_PATHS} more` : shown;
}

function isAddedInit(p: ParsedPath): boolean {
  return p.type === "component" && p.filename === "__init__.py" && p.status === "added";
}

/**
 * Whether an integration `__init__.py` the PR adds defines `async_migrate_entry`.
 * The patch of an added file is the whole file; when GitHub omits it (large
 * files) the file is read at the head commit instead.
 */
async function definesMigrateEntry(
  ctx: RuleContext<HandledEvent>,
  parsed: ParsedPath[],
): Promise<boolean> {
  for (const init of parsed.filter(isAddedInit)) {
    const content = init.file.patch ? addedLines(init.file.patch) : await ctx.repoFile(init.path);
    if (content && MIGRATE_ENTRY_PATTERN.test(content)) return true;
  }
  return false;
}

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome | undefined> {
  if ("label" in ctx.event && ctx.event.label !== NEW_INTEGRATION_LABEL) return;
  if (await isReleasePR(ctx.target)) {
    return { status: "skip", message: "Not checked on release PRs." };
  }

  const files = await ctx.target.files();
  const parsed = await parseFiles(ctx, files);

  if (!(await isNewIntegrationPR(ctx, parsed))) {
    return { status: "skip", message: "Not a new-integration PR." };
  }

  // Changes to existing integrations in the same PR are not the new one's.
  const added = newIntegrationDomains(parsed);
  const own = parsed.filter((p) => p.component && added.has(p.component));

  // The checks below read the new integration's files as one integration.
  if (added.size > 1) {
    const domains = [...added].sort().map((d) => `\`${d}\``);
    return {
      status: "fail",
      message:
        `A PR should only add a single new integration, but this PR adds ${LIST.format(domains)}. ` +
        `Split them into separate PRs. See the ${REVIEW_PROCESS}.`,
    };
  }

  const issues: string[] = [];

  const platforms = own.flatMap((p) => (p.type === "platform" ? [`\`${p.platform}\``] : []));
  if (platforms.length > 1) {
    issues.push(
      `A new integration starts with a single platform, but this PR adds ${LIST.format(platforms.sort())}. ` +
        `Move all but one to follow-up PRs. See the ${REVIEW_PROCESS}.`,
    );
  }

  if (own.some((p) => p.type === "component" && p.filename === "diagnostics.py")) {
    issues.push(
      "Remove `diagnostics.py` — diagnostics should be added in a follow-up PR once the " +
        `integration is merged. See the ${REVIEW_PROCESS}.`,
    );
  }

  if (await definesMigrateEntry(ctx, parsed)) {
    issues.push(
      "Remove `async_migrate_entry` — a new integration has no existing config entries to " +
        "migrate, so it should start at config entry version 1. Migrations from a custom " +
        "integration are not supported by core.",
    );
  }

  const actions = addedActions(own);
  const hasPlatform = own.some((p) => p.type === "platform");
  if (hasPlatform && actions.length > 0) {
    issues.push(
      `Remove the actions (${actions.join(", ")}) — add them in a follow-up PR once the ` +
        `integration and its platform are merged. See the ${REVIEW_PROCESS}.`,
    );
  }

  const flows = [...(await deferredFlows(ctx, own))].sort().map((f) => `\`${f}\``);
  if (flows.length > 0) {
    issues.push(
      `Remove the ${LIST.format(flows)} flow${flows.length > 1 ? "s" : ""} — keep the initial ` +
        `PR minimal and add these in a follow-up PR. See the ${REVIEW_PROCESS}.`,
    );
  }

  const outside = await filesOutsideIntegration(ctx, parsed);
  if (outside.length > 0) {
    issues.push(
      `Revert the changes to ${listPaths(outside)} — a new-integration PR should only change ` +
        "the integration's own folders and the files generated or required for it " +
        "(`homeassistant/generated/`, `CODEOWNERS`, requirements and typing config). Move " +
        `other changes to a separate PR. See the ${REVIEW_PROCESS}.`,
    );
  }

  if (issues.length === 0) {
    return { status: "pass", message: "Validation passed." };
  }
  return { status: "fail", message: issues.join("\n") };
}

export const newIntegrationValidation = check({
  id: "new-integration-validation",
  title: "New integration validation",
  description:
    "Validates new-integration PRs for integration and platform count, diagnostics, config entry " +
    "migrations, actions, reauth/reconfigure flows (which belong in follow-up PRs) and changes " +
    "outside the integration",
  events: [
    EventType.PULL_REQUEST_OPENED,
    EventType.PULL_REQUEST_REOPENED,
    EventType.PULL_REQUEST_EDITED,
    EventType.PULL_REQUEST_LABELED,
    EventType.PULL_REQUEST_UNLABELED,
    EventType.PULL_REQUEST_SYNCHRONIZE,
    EventType.ON_DEMAND,
  ],
  evaluate,
});
