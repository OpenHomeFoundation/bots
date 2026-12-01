import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";
import { fetchIntegrationManifest } from "../../../helpers/integration-manifest.js";

/** Lists the integrations without a quality scale, so a first tier changes it. */
const HASSFEST_LIST = "script/hassfest/quality_scale.py";

const COMPONENT_FILE = /^homeassistant\/components\/([^/]+)\/([^/]+)$/;

type ChangedFile = ListPullRequestFiles[0];

/** The title a quality scale PR should have. */
export interface QualityScaleTitle {
  suggestion: string;
  matches: (title: string) => boolean;
}

/** A PR's change to an integration's tier in its existing `manifest.json`. */
export interface TierChange {
  domain: string;
  tier: string;
  /** The tier it replaces; absent for a first tier. */
  previous?: string;
  /**
   * Whether the PR changes nothing else: no other manifest setting and no
   * other file, apart from the hassfest list for a first tier.
   */
  standalone: boolean;
}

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

function component(file: ChangedFile): { domain: string; path: string } | undefined {
  const match = COMPONENT_FILE.exec(file.filename);
  return match ? { domain: match[1], path: match[2] } : undefined;
}

/**
 * The tier the PR sets in an existing integration's manifest, if any. A new
 * integration's manifest is not a tier change.
 */
export function tierChange(files: ListPullRequestFiles): TierChange | undefined {
  const changes: { file: ChangedFile; change: TierChange; other: boolean }[] = [];
  for (const file of files) {
    const path = component(file);
    if (path?.path !== "manifest.json" || file.status !== "modified") continue;
    const { tier, previous, other } = manifestChange(file.patch ?? "");
    if (tier) {
      const change = { domain: path.domain, tier, previous, standalone: false };
      changes.push({ file, change, other });
    }
  }
  const [first] = changes;
  if (!first) return undefined;

  const allowed = (f: ChangedFile) =>
    f === first.file || (f.filename === HASSFEST_LIST && first.change.previous === undefined);
  const standalone = changes.length === 1 && !first.other && files.every(allowed);
  return { ...first.change, standalone };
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
 * The title of a PR that changes nothing but one integration's quality scale:
 * a standalone tier change, or its `quality_scale.yaml` (with the hassfest
 * list when the file is new). Anything else has no expected title; the
 * "Quality scale" check flags a tier change that doesn't stand alone.
 */
export async function qualityScaleTitle(
  files: ListPullRequestFiles,
): Promise<QualityScaleTitle | undefined> {
  const tier = tierChange(files);
  if (tier) {
    return tier.standalone
      ? namedTitle(`Set quality scale to ${tier.tier} in`, tier.domain)
      : undefined;
  }

  const rules = files.filter((f) => component(f)?.path === "quality_scale.yaml");
  if (rules.length !== 1) return undefined;
  const [file] = rules;
  const domain = component(file)?.domain ?? "";
  if (files.some((f) => f !== file && f.filename !== HASSFEST_LIST)) return undefined;
  if (file.status === "added") return namedTitle("Add quality scale file to", domain);
  if (file.status === "modified") return namedTitle("Update quality scale rules in", domain);
  return undefined;
}
