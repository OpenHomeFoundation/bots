import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";
import { fetchIntegrationManifest } from "../../../helpers/integration-manifest.js";
import { manifestChange } from "./manifest-change.js";

/** Lists the integrations without a quality scale, so a new quality scale file changes it. */
const HASSFEST_LIST = "script/hassfest/quality_scale.py";

const COMPONENT_FILE = /^homeassistant\/components\/([^/]+)\/([^/]+)$/;

type ChangedFile = ListPullRequestFiles[0];

/** The title a quality scale PR should have. */
export interface QualityScaleTitle {
  suggestion: string;
  matches: (title: string) => boolean;
}

function component(file: ChangedFile): { domain: string; path: string } | undefined {
  const match = COMPONENT_FILE.exec(file.filename);
  return match ? { domain: match[1], path: match[2] } : undefined;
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
 * list when the file is new). Anything else has no expected title.
 */
export async function qualityScaleTitle(
  files: ListPullRequestFiles,
): Promise<QualityScaleTitle | undefined> {
  const change = manifestChange(files);
  if (change) {
    // The "Manifest" check flags a change that doesn't stand alone.
    return change.standalone && change.kinds[0] === "tier"
      ? namedTitle(`Set quality scale to ${change.tier} in`, change.domain)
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
