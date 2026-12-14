import { describe, expect, it } from "vitest";
import { EventType } from "../../../../../src/github/engine/event.js";
import { aiUsage } from "../../../../../src/github/manifests/home-assistant-android/rules/ai-usage.js";
import { createMockContext, runRule } from "../../../helpers/mock-context.js";
import { loadPRTemplate, renderPRTemplate } from "../../pr-template.js";

const TEMPLATE = loadPRTemplate("home-assistant-android");
const NOT_USED = "I have not used AI for this contribution.";
const ASSISTED = "AI assistance was used for this contribution.";
const GENERATED =
  "AI fully generated the code for this contribution, but I've reviewed and understood it before submitting and will respond without AI during review.";
const AI_POLICY =
  "I have read the [Open Home Foundation AI Policy](https://contributors.home-assistant.io/start/ai-policy/).";

function run(body: string, createdAt = "2026-12-01T00:00:00Z") {
  const context = createMockContext({
    eventType: EventType.PULL_REQUEST_OPENED,
    payload: { pull_request: { body, created_at: createdAt } },
  });
  return runRule(aiUsage, context);
}

describe("android ai-usage", () => {
  it.each([NOT_USED, ASSISTED, GENERATED])(
    "passes when the AI policy and only '%s' are checked",
    async (box) => {
      const result = await run(renderPRTemplate(TEMPLATE, { check: [AI_POLICY, box] }));

      expect(result?.section).toMatchObject({ id: "ai-usage", status: "pass", message: box });
    },
  );

  it("fails when the AI policy box is not checked", async () => {
    const result = await run(renderPRTemplate(TEMPLATE, { check: [NOT_USED] }));

    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("read the AI policy");
    expect(result?.section?.message).not.toContain("describes AI usage");
  });

  it("fails when no AI usage box is checked", async () => {
    const result = await run(renderPRTemplate(TEMPLATE, { check: [AI_POLICY] }));

    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("check the box that describes AI usage");
    expect(result?.section?.message).not.toContain("read the AI policy");
  });

  it("fails when more than one AI usage box is checked", async () => {
    const result = await run(
      renderPRTemplate(TEMPLATE, { check: [AI_POLICY, NOT_USED, ASSISTED] }),
    );

    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("exactly one");
  });

  it("reports both problems on an untouched template", async () => {
    const result = await run(TEMPLATE);

    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("read the AI policy");
    expect(result?.section?.message).toContain("check the box that describes AI usage");
  });

  it("ignores a checked box outside the checklist", async () => {
    const result = await run(
      `## Summary\n\n- [x] ${NOT_USED}\n\n## Checklist\n\n- [ ] ${NOT_USED}`,
    );

    expect(result?.section?.status).toBe("fail");
  });

  it("leaves a missing checklist to the PR description check", async () => {
    const result = await run("## Summary\n\nFix the thing that was broken.");

    expect(result?.section?.status).toBe("skip");
  });

  describe("on a PR opened before the template had AI boxes", () => {
    const BEFORE = "2026-07-11T09:00:00Z";

    it("is skipped while no AI box is checked", async () => {
      const result = await run("## Summary\n\nFix it.\n\n## Checklist\n\n- [x] Tested.", BEFORE);

      expect(result?.section?.status).toBe("skip");
      expect(result?.section?.message).toContain("opened before the template asked");
    });

    it("is checked once the description has an AI box checked", async () => {
      const result = await run(renderPRTemplate(TEMPLATE, { check: [AI_POLICY] }), BEFORE);

      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("check the box that describes AI usage");
    });
  });

  it("is excluded from bot senders by the dispatcher", () => {
    expect(aiUsage.allowBots).toBe(false);
  });
});
