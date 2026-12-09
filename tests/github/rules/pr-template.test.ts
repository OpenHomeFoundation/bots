import { describe, expect, it } from "vitest";
import { EventType } from "../../../src/github/engine/event.js";
import type { Rule } from "../../../src/github/engine/types.js";
import { homeAssistantCore } from "../../../src/github/manifests/home-assistant-core/index.js";
import { corePRTemplate } from "../../../src/github/manifests/home-assistant-core/pr-template.js";
import {
  definePRTemplate,
  type PRTemplateSection,
  parseSections,
  prTemplate,
} from "../../../src/github/rules/pr-template.js";
import { createMockContext, runRule } from "../helpers/mock-context.js";
import { loadPRTemplate, renderPRTemplate } from "../manifests/pr-template.js";

const CORE_TEMPLATE = loadPRTemplate("home-assistant-core");
const BUGFIX = "Bugfix (non-breaking change which fixes an issue)";

// Core's own rule, so its policy is tested as the manifest wires it.
const coreRule = homeAssistantCore.rules.find((rule) => rule.name === "pr-template") as Rule;

function filledCoreBody(): string {
  return renderPRTemplate(CORE_TEMPLATE, {
    check: [BUGFIX],
    sections: { "Proposed change": "Fix the thing that was broken." },
  });
}

function run(pull_request: Record<string, unknown>, rule = coreRule) {
  const context = createMockContext({
    eventType: EventType.PULL_REQUEST_OPENED,
    payload: { pull_request },
  });
  return runRule(rule, context);
}

describe("pr-template", () => {
  it("passes a filled-in core template", async () => {
    const result = await run({ body: filledCoreBody() });
    expect(result?.section).toMatchObject({ id: "pr-template", status: "pass" });
  });

  it("fails and names a deleted section", async () => {
    const body = filledCoreBody().replace("## Checklist", "");
    const result = await run({ body });
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("The **Checklist** section is missing.");
    expect(result?.section?.message).not.toContain("Type of change");
  });

  it("requires every listed section", async () => {
    const body = filledCoreBody().replace("## Additional information", "");
    const result = await run({ body });
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain(
      "The **Additional information** section is missing.",
    );
  });

  it("passes when an optional section is removed", async () => {
    const body = filledCoreBody().replace("## Breaking change", "");
    const result = await run({ body });
    expect(result?.section?.status).toBe("pass");
  });

  it("fails an untouched template", async () => {
    const result = await run({ body: CORE_TEMPLATE });
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("The **Proposed change** section is empty.");
  });

  it("passes when Proposed change is written under a subheading", async () => {
    const body = filledCoreBody().replace(
      "Fix the thing that was broken.",
      "### Details\nFix the thing that was broken.",
    );
    const result = await run({ body });
    expect(result?.section?.status).toBe("pass");
  });

  it("asks to keep one copy of a section that is there more than once", async () => {
    const body = `${CORE_TEMPLATE}\n${filledCoreBody()}`;
    const result = await run({ body });
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain(
      "The **Proposed change** section is there more than once: please keep one.",
    );
    expect(result?.section?.message).not.toContain("is empty");
    for (const heading of ["Breaking change", "Type of change", "Checklist"]) {
      expect(result?.section?.message).toContain(
        `The **${heading}** section is there more than once`,
      );
    }
  });

  it("lists every missing section", async () => {
    const result = await run({ body: "Just a one-line description." });
    expect(result?.section?.status).toBe("fail");
    for (const heading of [
      "Proposed change",
      "Type of change",
      "Additional information",
      "Checklist",
    ]) {
      expect(result?.section?.message).toContain(`The **${heading}** section is missing.`);
    }
    expect(result?.section?.message).not.toContain("Breaking change");
  });

  it("fails on an empty body", async () => {
    const result = await run({ body: null });
    expect(result?.section?.status).toBe("fail");
  });

  it("sits out PRs opened by automation and release PRs", () => {
    expect(coreRule.allowBots).toBe(false);
    expect(coreRule.allowReleasePRs).toBeUndefined();
  });

  it("takes its policy as sections of the template, never as heading text", () => {
    // @ts-expect-error -- a heading is not a section
    const headings: PRTemplateSection[] = ["Proposed change"];
    expect(() => prTemplate({ template: corePRTemplate, requireContent: headings })).toThrow();
  });

  it("refuses a policy for a section of another template", () => {
    const lookAlike = { heading: "Proposed change" };
    expect(() => prTemplate({ template: corePRTemplate, requireContent: [lookAlike] })).toThrow(
      '"Proposed change" is not a section of the template',
    );
  });
});

// A template whose heading and box were reworded: the earlier wordings are aliases.
const template = definePRTemplate({
  summary: {
    heading: "Summary",
    aliases: ["Description"],
    checkboxes: {
      cleanup: { text: "Tidying", aliases: ["Cleanup (old wording)"], data: { label: "cleanup" } },
      newThing: { text: "New [thing](https://example.com/thing) (which adds something)" },
    },
  },
  testing: { heading: "Testing", optional: true },
});

describe("pr-template with aliases", () => {
  const rule = prTemplate({ template, requireContent: [template.sections.summary] });

  it("passes a PR written with the earlier wording", async () => {
    const result = await run({ body: "## Description\nold shape" }, rule);
    expect(result?.section?.status).toBe("pass");
  });

  it("applies a policy to the section under either heading", async () => {
    const result = await run({ body: "## Description\n<!-- say what changed -->" }, rule);
    expect(result?.section?.message).toContain("The **Summary** section is empty.");
  });

  it("counts a section under both headings as there more than once", async () => {
    const result = await run({ body: "## Description\nold\n## Summary\nnew" }, rule);
    expect(result?.section?.message).toContain("The **Summary** section is there more than once");
  });

  it("names the current heading when the section is missing", async () => {
    const result = await run({ body: "Just text." }, rule);
    expect(result?.section?.message).toContain("The **Summary** section is missing.");
    expect(result?.section?.message).not.toContain("Description");
    expect(result?.section?.message).not.toContain("Testing");
  });
});

describe("reading a description", () => {
  it("returns a section's text, under its heading or an alias", () => {
    expect(template.read("## Description\nold shape").summary.text).toBe("old shape");
    expect(template.read("## Summary\nnew shape").summary.text).toBe("new shape");
  });

  it("tells a missing section from an empty one", () => {
    expect(template.read("## Summary\nnew shape").testing.text).toBeUndefined();
    expect(template.read("## Testing\n<!-- how? -->").testing.text).toBe("");
    expect(template.read(null).summary.text).toBeUndefined();
  });

  it("returns the links inside a section", () => {
    const body = [
      "## Summary",
      "Follows home-assistant/home-assistant.io#123 and",
      "https://github.com/home-assistant/frontend/pull/7. <!-- not home-assistant/core#1 -->",
      "## Testing",
      "See home-assistant/core#99.",
    ].join("\n");
    expect(template.read(body).summary.links).toEqual([
      { owner: "home-assistant", repo: "home-assistant.io", number: 123 },
      { owner: "home-assistant", repo: "frontend", number: 7 },
    ]);
    expect(template.read("## Summary\nnothing linked").summary.links).toEqual([]);
    expect(template.read("See home-assistant/core#99.").summary.links).toEqual([]);
  });

  it("tells which boxes are ticked", () => {
    const { cleanup, newThing } = template.read(
      "## Summary\n- [x] Tidying\n- [ ] New thing (which adds something)",
    ).summary.checkboxes;
    expect(cleanup.ticked).toBe(true);
    expect(newThing.ticked).toBe(false);
    expect(template.read(null).summary.checkboxes.cleanup.ticked).toBe(false);
  });

  it("matches a box by its whole text, ignoring links, emphasis, spacing and case", () => {
    const ticked = (box: string) =>
      template.read(`## Summary\n${box}`).summary.checkboxes.newThing.ticked;
    expect(ticked("- [x] New thing (which adds something)")).toBe(true);
    expect(ticked("- [x]  **new** [thing][ref]  (which adds something)")).toBe(true);
    expect(ticked("- [x] New thing")).toBe(false);
    expect(ticked("- [x] New thing (which adds something) and more")).toBe(false);
  });

  it("does not count a struck-through box", () => {
    const { cleanup } = template.read("## Summary\n- [x] ~~Tidying~~").summary.checkboxes;
    expect(cleanup.ticked).toBe(false);
  });

  it("matches a box under an earlier wording", () => {
    const { cleanup } = template.read("## Summary\n- [x] Cleanup (old wording)").summary.checkboxes;
    expect(cleanup.ticked).toBe(true);
  });

  it("counts a box inside its section only", () => {
    const body = "## Summary\n- [ ] Tidying\n## Testing\n- [x] Tidying";
    expect(template.read(body).summary.checkboxes.cleanup.ticked).toBe(false);
    expect(template.read(body.replace("[ ]", "[x]")).summary.checkboxes.cleanup.ticked).toBe(true);
  });

  it("counts no box when its section is gone", () => {
    const body = "## Testing\n- [x] Tidying";
    expect(template.read(body).summary.checkboxes.cleanup.ticked).toBe(false);
  });

  it("hands a box's data to the rule", () => {
    const { checkboxes } = template.read("- [x] Tidying").summary;
    expect(checkboxes.cleanup.data.label).toBe("cleanup");
    expect(template.read(null).testing.checkboxes).toEqual({});
  });

  it("reads a filled-in core template", () => {
    const body = filledCoreBody()
      .replace("- [ ] New integration", "- [x] New integration")
      .replace(
        /^(- Link to documentation pull request:).*$/m,
        "$1 home-assistant/home-assistant.io#123",
      );
    const description = corePRTemplate.read(body);
    expect(description.proposedChange.text).toBe("Fix the thing that was broken.");
    expect(description.breakingChange.text).toBe("");
    expect(description.additionalInformation.links).toEqual([
      { owner: "home-assistant", repo: "home-assistant.io", number: 123 },
    ]);
    const ticked = Object.values(description.typeOfChange.checkboxes).filter((box) => box.ticked);
    expect(ticked.map((box) => box.data.label)).toEqual(["bugfix", "new-integration"]);
  });

  it("only knows the sections and boxes the template names", () => {
    const description = corePRTemplate.read(null);
    // @ts-expect-error -- the template has no such section
    expect(description.summary).toBeUndefined();
    // @ts-expect-error -- and no such box
    expect(description.typeOfChange.checkboxes.cleanup).toBeUndefined();
    // @ts-expect-error -- nor any box in a section that lists none
    expect(description.proposedChange.checkboxes.cleanup).toBeUndefined();
  });

  it("only takes the options a section and a box have", () => {
    // @ts-expect-error -- `optinal` is not an option
    definePRTemplate({ summary: { heading: "Summary", optinal: true } });
    definePRTemplate({
      // @ts-expect-error -- neither is `alias`
      summary: { heading: "Summary", checkboxes: { cleanup: { text: "Tidying", alias: [] } } },
    });
  });
});

describe("parseSections", () => {
  it("matches headings regardless of case, level and trailing colon", () => {
    const sections = parseSections("# PROPOSED CHANGE:\nhello\n# checklist\n- [x] done");
    expect(sections.get("proposed change")).toBe("hello");
    expect(sections.get("checklist")).toBe("- [x] done");
    expect(parseSections("### Checklist").has("checklist")).toBe(true);
  });

  it("counts text under a subheading as the parent section's content", () => {
    const sections = parseSections(
      "## Proposed change\n### Details\nthe change\n## Type of change\n- [x] Bugfix",
    );
    expect(sections.get("proposed change")).toBe("the change");
    expect(sections.get("details")).toBe("the change");
    expect(sections.get("type of change")).toBe("- [x] Bugfix");
  });

  it("does not count a bare subheading as content", () => {
    const sections = parseSections("## Proposed change\n### Details\n\n## Checklist");
    expect(sections.get("proposed change")).toBe("");
  });

  it("ignores headings inside template comments", () => {
    const sections = parseSections("<!--\n## Hidden\n-->\n## Shown\ntext");
    expect(sections.has("hidden")).toBe(false);
    expect(sections.get("shown")).toBe("text");
  });

  it("ignores headings inside fenced code blocks", () => {
    const sections = parseSections("## Proposed change\n```yaml\n# Example config\n```");
    expect(sections.has("example config")).toBe(false);
    expect(sections.get("proposed change")).toContain("# Example config");
  });

  it("reads a traceback inside a code block as code", () => {
    const sections = parseSections(
      "## Proposed change\n```\n    foo(bar)\n    ~~~^^^^^\n~~~~~~^^^^^\n# not a heading\n```\n## Checklist\ndone",
    );
    expect(sections.has("not a heading")).toBe(false);
    expect(sections.get("checklist")).toBe("done");
  });

  it("ends a code block at a fence of its own kind and length", () => {
    const sections = parseSections(
      "## Proposed change\n````md\n```\n# inside\n```\n````\n## Checklist\ndone",
    );
    expect(sections.has("inside")).toBe(false);
    expect(sections.get("checklist")).toBe("done");
  });

  it.each([
    ["a backtick fence with a backtick after it", "``` a ``` b\n# Real\ntext"],
    ["a fence indented as code", "    ```\n# Real\ntext"],
  ])("does not open a code block at %s", (_, body) => {
    expect(parseSections(body).get("real")).toBe("text");
  });

  it.each([
    ["a tilde fence", "~~~\n# inside\n~~~"],
    ["a fence followed by text, which does not end it", "```\n``` more\n# inside\n```"],
  ])("reads code inside %s", (_, block) => {
    const sections = parseSections(`## Proposed change\n${block}\n## Checklist\ndone`);
    expect(sections.has("inside")).toBe(false);
    expect(sections.get("checklist")).toBe("done");
  });

  it("drops closing hashes from a heading", () => {
    expect(parseSections("## Checklist ##  \ndone").get("checklist")).toBe("done");
  });

  it("reads a heading before a lone carriage return", () => {
    const sections = parseSections("## Proposed change\r\ntext\r\n## Checklist\r");
    expect(sections.get("proposed change")).toBe("text");
    expect(sections.has("checklist")).toBe(true);
  });

  it("reads a heading indented by up to three spaces", () => {
    expect(parseSections("   ## Checklist\ndone").get("checklist")).toBe("done");
    expect(parseSections("    ## Checklist\ndone").has("checklist")).toBe(false);
  });

  it("keeps a comment opener that is never closed", () => {
    expect(parseSections("## Checklist\n<!-- a --> b <!-- c").get("checklist")).toBe("b <!-- c");
  });

  it("stays fast on a crafted body", () => {
    const started = performance.now();
    parseSections("<!--".repeat(16_000));
    parseSections(`## Checklist${" ".repeat(60_000)}x`);
    parseSections(`#${" ".repeat(60_000)}a\rb`);
    parseSections(`${"`".repeat(60_000)}\rx`);
    template.read(`## Summary\n${`- [x] ${"](".repeat(450)}\n`.repeat(70)}`);
    template.read(`## Summary\n- [x] ${"](".repeat(30_000)}`);
    expect(performance.now() - started).toBeLessThan(250);
  });

  it("keeps the first section when a heading repeats", () => {
    const sections = parseSections("## Checklist\nfirst\n## Checklist\nsecond");
    expect(sections.get("checklist")).toBe("first");
  });
});
