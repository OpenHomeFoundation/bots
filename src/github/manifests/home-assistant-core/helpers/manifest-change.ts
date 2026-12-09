import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";

/** Lists the integrations without a quality scale, so a first tier changes it. */
const HASSFEST_LIST = "script/hassfest/quality_scale.py";

const MANIFEST = /^homeassistant\/components\/([^/]+)\/manifest\.json$/;

/** A top-level manifest key, indented by two spaces. */
const TOP_LEVEL_KEY = /^ {2}"(\w+)":/;

/** A PR's change to the quality scale tier in an existing integration's manifest. */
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
 * The top-level keys a manifest patch changes, `?` for lines it can't place,
 * and the tier it sets and replaces. A line before a new last key gains a
 * comma, which is not a change.
 */
export function changedKeys(patch: string): {
  keys: Set<string>;
  tier?: string;
  previous?: string;
} {
  const lines = new Map<string, { "+": string[]; "-": string[] }>();
  let key: string | undefined;
  let tier: string | undefined;
  let previous: string | undefined;
  for (const line of patch.split("\n")) {
    if (line.startsWith("@@")) {
      key = undefined;
      continue;
    }
    const own = TOP_LEVEL_KEY.exec(line.slice(1))?.[1];
    if (own) key = own;
    const sign = line[0];
    if (sign !== "+" && sign !== "-") continue;

    const content = line.slice(1).trim().replace(/,$/, "");
    const changed = lines.get(key ?? "?") ?? { "+": [], "-": [] };
    changed[sign].push(content);
    lines.set(key ?? "?", changed);

    const scale = /^"quality_scale":\s*"([^"]+)"$/.exec(content);
    if (scale && sign === "+") tier = scale[1];
    else if (scale) previous = scale[1];
  }
  const keys = new Set<string>();
  for (const [name, changed] of lines) {
    if (changed["+"].sort().join("\n") !== changed["-"].sort().join("\n")) keys.add(name);
  }
  return { keys, tier, previous };
}

/**
 * The quality scale tier the PR sets in an existing integration's manifest,
 * if any. A new integration's manifest is not a change.
 */
export function tierChange(files: ListPullRequestFiles): TierChange | undefined {
  const manifests = files.flatMap((file) => {
    const match = MANIFEST.exec(file.filename);
    if (!match || file.status !== "modified") return [];
    return [{ file, domain: match[1], ...changedKeys(file.patch ?? "") }];
  });
  const first = manifests.find((m) => m.tier && m.keys.has("quality_scale"));
  if (!first?.tier) return undefined;

  const companion = (filename: string) =>
    filename === HASSFEST_LIST && first.previous === undefined;
  const standalone =
    manifests.length === 1 &&
    first.keys.size === 1 &&
    files.every((f) => f === first.file || companion(f.filename));
  return { domain: first.domain, tier: first.tier, previous: first.previous, standalone };
}
