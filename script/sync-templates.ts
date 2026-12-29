/**
 * Vendor each manifest repo's live PR template into
 * tests/github/manifests/templates/<name>.md, so scenario bodies render from
 * the real thing (tests/github/manifests/pr-template.ts) and template changes
 * upstream show up as a diff here.
 *
 * Usage: pnpm run sync-templates
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const TEMPLATES_ROOT = "tests/github/manifests/templates";

/** repo slug → where its template lives, and the template file name here (without .md). */
const TEMPLATES: Record<string, { path: string; name: string }> = {
  "home-assistant/android": {
    path: ".github/pull_request_template.md",
    name: "home-assistant-android",
  },
  "home-assistant/companion.home-assistant": {
    path: ".github/pull_request_template.md",
    name: "home-assistant-companion",
  },
  "home-assistant/core": {
    path: ".github/PULL_REQUEST_TEMPLATE.md",
    name: "home-assistant-core",
  },
  "home-assistant/installer": {
    path: ".github/PULL_REQUEST_TEMPLATE.md",
    name: "home-assistant-installer",
  },
};

mkdirSync(TEMPLATES_ROOT, { recursive: true });
for (const [slug, { path, name }] of Object.entries(TEMPLATES)) {
  const url = `https://raw.githubusercontent.com/${slug}/HEAD/${path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const target = join(TEMPLATES_ROOT, `${name}.md`);
  writeFileSync(target, await res.text());
  console.log(`synced ${slug} -> ${target}`);
}
