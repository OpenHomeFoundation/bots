import { describe, expect, it } from "vitest";
import { androidPRTemplate } from "../../../src/github/manifests/home-assistant-android/pr-template.js";
import { companionPRTemplate } from "../../../src/github/manifests/home-assistant-companion/pr-template.js";
import { corePRTemplate } from "../../../src/github/manifests/home-assistant-core/pr-template.js";
import { installerPRTemplate } from "../../../src/github/manifests/home-assistant-installer/pr-template.js";
import { type PRTemplate, parseSections } from "../../../src/github/rules/pr-template.js";
import { extractTasks } from "../../../src/util/pr-body.js";
import { loadPRTemplate } from "./pr-template.js";

// Each hand-written template beside the repo's real one, which the sync job
// keeps current: a reworded heading or box fails here, in the sync job's run.
const TEMPLATES: [string, PRTemplate][] = [
  ["home-assistant-android", androidPRTemplate],
  ["home-assistant-companion", companionPRTemplate],
  ["home-assistant-core", corePRTemplate],
  ["home-assistant-installer", installerPRTemplate],
];

describe.each(TEMPLATES)("the %s PR template", (name, template) => {
  const upstream = loadPRTemplate(name);
  const upstreamSections = parseSections(upstream);
  const withBoxes = Object.entries(template.sections).filter(([, section]) => section.checkboxes);

  /** The names of the boxes the template reads as ticked, as `section.box`. */
  const ticked = (body: string): string[] =>
    Object.entries(template.read(body)).flatMap(([section, { checkboxes }]) =>
      Object.entries<{ ticked: boolean }>(checkboxes)
        .filter(([, box]) => box.ticked)
        .map(([box]) => `${section}.${box}`),
    );

  it("names headings the repo's template has", () => {
    for (const section of Object.values(template.sections)) {
      expect(upstreamSections.has(section.heading.toLowerCase()), section.heading).toBe(true);
    }
  });

  it("reads each box of the repo's template as its own, and only as that", () => {
    const read: string[] = [];
    for (const { description } of extractTasks(upstream)) {
      const line = `- [ ] ${description}`;
      expect(upstream.split(line), line).toHaveLength(2);
      read.push(...ticked(upstream.replace(line, `- [x] ${description}`)));
    }
    const listed = withBoxes.flatMap(([section, { checkboxes }]) =>
      Object.keys(checkboxes ?? {}).map((box) => `${section}.${box}`),
    );
    expect(read).toEqual(listed);
  });

  it("lists every checkbox of a section it lists checkboxes for", () => {
    for (const [, section] of withBoxes) {
      const boxes = extractTasks(upstreamSections.get(section.heading.toLowerCase()) ?? "");
      expect(boxes, section.heading).toHaveLength(Object.keys(section.checkboxes ?? {}).length);
    }
  });
});
