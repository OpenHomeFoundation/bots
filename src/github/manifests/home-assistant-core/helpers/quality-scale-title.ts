import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";
import { fetchIntegrationManifest } from "../../../helpers/integration-manifest.js";
import { tierChange } from "./manifest-change.js";

/** The title a quality scale PR should have. */
export interface QualityScaleTitle {
  suggestion: string;
  matches: (title: string) => boolean;
}

/**
 * `Set quality scale to <tier> in <integration>` for a PR that changes nothing
 * but the tier, with the name the integration has on dev. The "Manifest" check
 * flags a tier change that doesn't stand alone, which has no expected title.
 */
export async function qualityScaleTitle(
  files: ListPullRequestFiles,
): Promise<QualityScaleTitle | undefined> {
  const change = tierChange(files);
  if (!change?.standalone) return undefined;
  const text = `Set quality scale to ${change.tier} in`;
  const name = (await fetchIntegrationManifest(change.domain))?.name;
  return {
    matches: (title) => (name ? title === `${text} ${name}` : title.startsWith(`${text} `)),
    suggestion: `${text} ${name ?? change.domain}`,
  };
}
