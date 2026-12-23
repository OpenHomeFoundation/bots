import type { PullRequest } from "../../../engine/model/pull-request.js";
import { MAX_INTEGRATION_LABELS } from "../../../helpers/integration-domains.js";
import { corePRTemplate } from "../pr-template.js";
import { ParsedPath } from "./parse-path.js";

/**
 * The one integration a PR is about, or undefined for refactors, dependency
 * upgrades and tree-wide changes. A feature or fix may need changes in a few
 * other integrations; its target is the one with the most changed lines.
 */
export async function targetIntegration(pr: PullRequest): Promise<string | undefined> {
  const changes = new Map<string, number>();
  for (const file of await pr.files()) {
    const { component } = new ParsedPath(file);
    if (component) changes.set(component, (changes.get(component) ?? 0) + file.changes);
  }
  if (changes.size > MAX_INTEGRATION_LABELS) return undefined;

  if (changes.size > 1) {
    const { dependency, codeQuality } = corePRTemplate.read(await pr.body()).typeOfChange
      .checkboxes;
    if (dependency.ticked || codeQuality.ticked) return undefined;
  }

  return [...changes].sort(([, a], [, b]) => b - a)[0]?.[0];
}
