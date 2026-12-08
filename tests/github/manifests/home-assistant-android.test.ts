import { describe, expect, it } from "vitest";
import { EventType } from "../../../src/github/engine/event.js";
import type { Rule } from "../../../src/github/engine/types.js";
import { registryConfig } from "../../../src/github/manifests/index.js";
import { createMockContext, runRule } from "../helpers/mock-context.js";
import { loadPRTemplate, renderPRTemplate } from "./pr-template.js";

const TEMPLATE = loadPRTemplate("home-assistant-android");

const names = (items: readonly { name: string }[]) => items.map((item) => item.name);

describe("home-assistant/android", () => {
  const config = registryConfig.repositories["home-assistant/android"];

  it("runs a dashboard and the rules for PRs that belong together", () => {
    expect(config.dashboard).toBe(true);
    expect(names(config.rules)).toEqual(
      expect.arrayContaining(["belongs-together", "poke-linked", "follow-parent"]),
    );
    expect(names(config.commands)).toEqual(["update", "ignore", "unignore"]);
  });

  it("holds PRs until the PRs merged together with them are approved", () => {
    expect(names(config.rules)).toContain("sibling-approval");
  });

  it("surfaces merge conflicts", () => {
    expect(names(config.rules)).toContain("merge-conflict");
  });

  it("requires PRs to target main, and follows stacked PRs", async () => {
    const mergeTarget = config.rules.find((rule) => rule.name === "merge-target") as Rule;
    const run = (ref: string) =>
      runRule(
        mergeTarget,
        createMockContext({
          eventType: EventType.PULL_REQUEST_OPENED,
          payload: { pull_request: { base: { ref } } },
        }),
      );

    expect((await run("main"))?.section?.status).toBe("pass");
    expect((await run("some-branch"))?.section?.status).toBe("fail");
    expect(names(config.rules)).toContain("poke-stacked");
  });

  it("holds PRs that wait for the next stable release", async () => {
    const blockingLabels = config.rules.find((rule) => rule.name === "blocking-labels") as Rule;
    const run = (labels: string[]) =>
      runRule(
        blockingLabels,
        createMockContext({
          eventType: EventType.PULL_REQUEST_SYNCHRONIZE,
          payload: { pull_request: { labels: labels.map((name) => ({ name })) } },
        }),
      );

    expect((await run(["wait next stable release"]))?.section).toMatchObject({
      id: "blocking-label-wait-next-stable-release",
      status: "pending",
    });
    expect((await run([]))?.section?.status).toBe("skip");
  });

  it("requires the AI policy and AI usage boxes", () => {
    expect(names(config.rules)).toContain("ai-usage");
  });

  describe("PR description", () => {
    const rule = config.rules.find((candidate) => candidate.name === "pr-template") as Rule;
    const run = (body: string) =>
      runRule(
        rule,
        createMockContext({
          eventType: EventType.PULL_REQUEST_OPENED,
          payload: { pull_request: { body } },
        }),
      );
    const filled = renderPRTemplate(TEMPLATE, { sections: { Summary: "Fix the widget." } });

    it("passes a filled-in template", async () => {
      expect((await run(filled))?.section).toMatchObject({ id: "pr-template", status: "pass" });
    });

    it("passes without the screenshots section", async () => {
      const body = filled.replace(/## Screenshots[\s\S]*?(?=## Additional information)/, "");

      expect(body).not.toContain("## Screenshots");
      expect((await run(body))?.section?.status).toBe("pass");
    });

    it("fails an empty summary", async () => {
      const result = await run(TEMPLATE);

      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("**Summary** section is empty");
    });

    it("fails a description without the checklist", async () => {
      const result = await run("## Summary\n\nFix the widget.\n\n## Additional information");

      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("**Checklist** section is missing");
    });

    it("passes a description from before the last section was renamed", async () => {
      const body = filled.replace("## Additional information", "## Any other notes");

      expect(body).toContain("## Any other notes");
      expect((await run(body))?.section?.status).toBe("pass");
    });
  });
});
