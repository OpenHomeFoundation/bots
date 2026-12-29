import { describe, expect, it } from "vitest";
import { EventType } from "../../../src/github/engine/event.js";
import type { Rule } from "../../../src/github/engine/types.js";
import { registryConfig } from "../../../src/github/manifests/index.js";
import { createMockContext, runRule } from "../helpers/mock-context.js";
import { loadPRTemplate, renderPRTemplate } from "./pr-template.js";

const TEMPLATE = loadPRTemplate("home-assistant-installer");
const BUGFIX = "Bug fix (non-breaking change that fixes an issue)";
const BREAKING =
  "Breaking change (fix or feature that would cause existing functionality to change)";

describe("home-assistant/installer", () => {
  const config = registryConfig.repositories["home-assistant/installer"];
  const run = (name: string, body: string, labels: string[] = []) =>
    runRule(
      config.rules.find((rule) => rule.name === name) as Rule,
      createMockContext({
        eventType: EventType.PULL_REQUEST_EDITED,
        payload: { pull_request: { body, labels: labels.map((label) => ({ name: label })) } },
      }),
    );

  it("checks the CLA on a quiet dashboard", () => {
    expect(config.dashboard).toBe("quiet");
    expect(config.rules.map((rule) => rule.name)).toContain("cla");
  });

  describe("PR description", () => {
    const filled = renderPRTemplate(TEMPLATE, { sections: { Description: "Fix the widget." } });

    it("passes a filled-in template", async () => {
      expect((await run("pr-template", filled))?.section?.status).toBe("pass");
    });

    it("fails an empty description section", async () => {
      const result = await run("pr-template", TEMPLATE);

      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("**Description** section is empty");
    });

    it("fails a description without the template", async () => {
      expect((await run("pr-template", "Fix the widget."))?.section?.status).toBe("fail");
    });
  });

  describe("type of change", () => {
    const ticked = (...check: string[]) => renderPRTemplate(TEMPLATE, { check });

    it("labels every checked type", async () => {
      const result = await run("type-of-change", ticked(BUGFIX, BREAKING));

      expect(result?.section?.status).toBe("pass");
      expect(result?.labels).toEqual(["bugfix", "breaking-change"]);
    });

    it("removes the labels of unchecked types, and no others", async () => {
      const result = await run("type-of-change", ticked(BUGFIX), ["new-feature", "rust"]);

      expect(result?.labels).toEqual(["bugfix"]);
      expect(result?.removeLabels).toEqual(["new-feature"]);
    });

    it("labels CI changes", async () => {
      expect((await run("type-of-change", ticked("CI/CD changes")))?.labels).toEqual(["ci"]);
    });

    it("fails when no type is checked, and keeps the labels", async () => {
      const result = await run("type-of-change", TEMPLATE, ["bugfix"]);

      expect(result?.section?.status).toBe("fail");
      expect(result?.removeLabels).toBeUndefined();
    });

    it("leaves a description without the section to the PR description check", async () => {
      const result = await run("type-of-change", "Fix the widget.", ["bugfix"]);

      expect(result?.section?.status).toBe("skip");
      expect(result?.removeLabels).toBeUndefined();
    });
  });
});
