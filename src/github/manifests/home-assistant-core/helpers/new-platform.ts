import { addsNewIntegration } from "./new-integration.js";
import type { ParsedPath } from "./parse-path.js";

/**
 * Whether the PR adds a platform to an existing integration. Platform files
 * of a brand-new integration are part of that integration.
 */
export function addsNewPlatform(parsed: ParsedPath[]): boolean {
  if (addsNewIntegration(parsed)) return false;
  return parsed.some((f) => f.type === "platform" && f.status === "added");
}
