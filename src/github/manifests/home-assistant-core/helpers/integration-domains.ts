import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";
import { ParsedPath } from "./parse-path.js";

/** Unique integration domains derived from a PR's changed file paths. */
export function domainsFromFiles(files: ListPullRequestFiles): string[] {
  const domains = new Set<string>();
  for (const file of files) {
    const { component } = new ParsedPath(file);
    if (component) domains.add(component);
  }
  return [...domains];
}
