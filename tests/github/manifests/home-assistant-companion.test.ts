import { describe, expect, it } from "vitest";
import { EventType } from "../../../src/github/engine/event.js";
import type { Rule } from "../../../src/github/engine/types.js";
import { registryConfig } from "../../../src/github/manifests/index.js";
import { createMockContext, runRule } from "../helpers/mock-context.js";
import { loadPRTemplate, renderPRTemplate } from "./pr-template.js";

const TEMPLATE = loadPRTemplate("home-assistant-companion");

const names = (items: readonly { name: string }[]) => items.map((item) => item.name);

describe("home-assistant/companion.home-assistant", () => {
  const config = registryConfig.repositories["home-assistant/companion.home-assistant"];

  it("runs a dashboard and the rules for PRs that belong together", () => {
    expect(config.dashboard).toBe(true);
    expect(names(config.rules)).toEqual(
      expect.arrayContaining(["belongs-together", "poke-linked", "follow-parent"]),
    );
    expect(names(config.commands)).toEqual(["update", "ignore", "unignore"]);
  });

  it("surfaces merge conflicts", () => {
    expect(names(config.rules)).toContain("merge-conflict");
  });

  it.each([
    ["do not merge", "blocking-label-do-not-merge"],
    ["waiting for release", "blocking-label-waiting-for-release"],
  ])("holds PRs labelled `%s`", async (label, id) => {
    const blockingLabels = config.rules.find((rule) => rule.name === "blocking-labels") as Rule;
    const run = (labels: string[]) =>
      runRule(
        blockingLabels,
        createMockContext({
          eventType: EventType.PULL_REQUEST_SYNCHRONIZE,
          payload: { pull_request: { labels: labels.map((name) => ({ name })) } },
        }),
      );

    const statusOf = async (labels: string[]) =>
      (await run(labels))?.sections.find((section) => section.id === id)?.status;

    expect(await statusOf([label])).toBe("pending");
    expect(await statusOf([])).toBe("skip");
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

    it("passes a filled-in template", async () => {
      const body = renderPRTemplate(TEMPLATE, {
        sections: { "Proposed change": "Document the new widget." },
      });

      expect((await run(body))?.section).toMatchObject({ id: "pr-template", status: "pass" });
    });

    it("fails an empty proposed change", async () => {
      const result = await run(TEMPLATE);

      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("**Proposed change** section is empty");
    });

    it("fails a description without the checklist", async () => {
      const result = await run("## Proposed change\n\nDocument the new widget.");

      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("**Checklist** section is missing");
    });
  });
});
