import type { EventType } from "../../../engine/event.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { NEW_INTEGRATION_LABEL, pickedTypeLabels } from "./change-type.js";
import type { ParsedPath } from "./parse-path.js";

// A virtual integration may consist of a manifest alone.
const INTEGRATION_ROOT_FILES = new Set(["__init__.py", "manifest.json"]);

/** Domains of the integrations the PR adds. */
export function newIntegrationDomains(parsed: ParsedPath[]): Set<string> {
  return new Set(
    parsed.flatMap((f) =>
      f.type === "component" &&
      f.status === "added" &&
      f.component &&
      INTEGRATION_ROOT_FILES.has(f.filename) &&
      // A subpackage of an existing integration has an `__init__.py` too.
      f.path === `homeassistant/components/${f.component}/${f.filename}`
        ? [f.component]
        : [],
    ),
  );
}

export function addsNewIntegration(parsed: ParsedPath[]): boolean {
  return newIntegrationDomains(parsed).size > 0;
}

/** Whether a PR is adding a new integration */
export async function isNewIntegrationPR(
  ctx: RuleContext<EventType>,
  parsed: ParsedPath[],
): Promise<boolean> {
  return (
    (await ctx.target.labels()).includes(NEW_INTEGRATION_LABEL) ||
    pickedTypeLabels(await ctx.target.body()).includes(NEW_INTEGRATION_LABEL) ||
    addsNewIntegration(parsed)
  );
}
