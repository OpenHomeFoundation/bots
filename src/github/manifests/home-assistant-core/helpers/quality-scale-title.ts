import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";
import { fetchIntegrationManifest } from "../../../helpers/integration-manifest.js";

/** Lists the integrations without a quality scale, so adding one changes it. */
const HASSFEST_LIST = "script/hassfest/quality_scale.py";

const QUALITY_SCALE_FILE =
  /^homeassistant\/components\/([^/]+)\/(manifest\.json|quality_scale\.yaml)$/;

/** What a quality scale PR's title should be, or why the PR itself is wrong. */
export type QualityScaleTitle =
  | { suggestion: string; matches: (title: string) => boolean }
  | { problem: string };

/**
 * The tier a manifest patch sets, the one it replaces, and whether it changes
 * anything else. A line before a new last key gains a comma, which is not a change.
 */
export function manifestChange(patch: string): {
  tier?: string;
  previous?: string;
  other: boolean;
} {
  const changed = { "+": [] as string[], "-": [] as string[] };
  let tier: string | undefined;
  let previous: string | undefined;
  for (const line of patch.split("\n")) {
    const sign = line[0];
    if (sign !== "+" && sign !== "-") continue;
    const content = line.slice(1).trim().replace(/,$/, "");
    const scale = /^"quality_scale":\s*"([^"]+)"$/.exec(content);
    if (!scale) changed[sign].push(content);
    else if (sign === "+") tier = scale[1];
    else previous = scale[1];
  }
  const other = changed["+"].sort().join("\n") !== changed["-"].sort().join("\n");
  return { tier, previous, other };
}

/** `<text> <integration>`, with the name the integration has on dev. */
async function namedTitle(text: string, domain: string): Promise<QualityScaleTitle> {
  const name = (await fetchIntegrationManifest(domain))?.name;
  return {
    matches: (title) => (name ? title === `${text} ${name}` : title.startsWith(`${text} `)),
    suggestion: `${text} ${name ?? domain}`,
  };
}

/**
 * For a PR that changes nothing but one integration's quality scale: its
 * tier in `manifest.json`, or its `quality_scale.yaml`, but not both.
 */
export async function qualityScaleTitle(
  files: ListPullRequestFiles,
): Promise<QualityScaleTitle | undefined> {
  const domains = new Set<string>();
  let manifest: ListPullRequestFiles[0] | undefined;
  let rules: ListPullRequestFiles[0] | undefined;
  let hassfest = false;
  for (const file of files) {
    if (file.filename === HASSFEST_LIST) {
      hassfest = true;
      continue;
    }
    const match = QUALITY_SCALE_FILE.exec(file.filename);
    if (!match) return;
    domains.add(match[1]);
    if (match[2] === "manifest.json") manifest = file;
    else rules = file;
  }
  const [domain] = domains;
  if (domain === undefined || domains.size > 1) return;

  if (manifest) {
    if (manifest.status !== "modified") return;
    const { tier, previous, other } = manifestChange(manifest.patch ?? "");
    if (!tier) return;
    // A tier change stands alone: rules and other settings go in separate PRs.
    // Only a first tier may take the integration off the hassfest list.
    if (other || rules || (previous && hassfest)) {
      return {
        problem:
          "Change only the quality scale tier in this PR, " +
          "and move the other changes to a separate PR.",
      };
    }
    return namedTitle(`Set quality scale to ${tier} in`, domain);
  }
  if (rules?.status === "added") return namedTitle("Add quality scale file to", domain);
  if (rules?.status === "modified") return namedTitle("Update quality scale rules in", domain);
  return undefined;
}
