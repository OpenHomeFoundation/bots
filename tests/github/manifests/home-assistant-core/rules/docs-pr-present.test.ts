import { describe, expect, it } from "vitest";
import { dispatch } from "../../../../../src/github/engine/dispatch.js";
import { EventType } from "../../../../../src/github/engine/event.js";
import type { RegistryConfig } from "../../../../../src/github/engine/types.js";
import { docsPrPresent } from "../../../../../src/github/manifests/home-assistant-core/rules/docs-pr-present.js";
import { fileShape } from "../../../../../src/github/manifests/home-assistant-core/rules/file-shape.js";
import {
  createFakeGitHub,
  createMockContext,
  mockPRFiles,
  runRule,
} from "../../../helpers/mock-context.js";

describe("docs-missing handler", () => {
  it("skips when no docs-requiring labels are present", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [{ name: "bugfix" }],
          head: { sha: "abc123" },
          body: "",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({ id: "docs-missing", status: "skip" });
  });

  it("fails when new-integration has no docs link", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [{ name: "new-integration" }],
          head: { sha: "abc123" },
          body: "Added a cool new integration\n## Additional information",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({ id: "docs-missing", status: "fail" });
  });

  it("passes when new-integration has docs link", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [{ name: "new-integration" }],
          head: { sha: "abc123" },
          body: "## Additional information\nDocs PR: home-assistant/home-assistant.io#12345",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({ id: "docs-missing", status: "pass" });
  });

  it("passes when docs-missing label is absent even for new-platform with URL link", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [{ name: "new-platform" }],
          head: { sha: "abc123" },
          body: "## Additional information\n- Link to documentation pull request: https://github.com/home-assistant/home-assistant.io/pull/999",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section?.status).toBe("pass");
  });

  it("fails when the docs link is outside Additional information", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [{ name: "new-integration" }],
          head: { sha: "abc123" },
          body: "## Proposed change\nDocs PR: home-assistant/home-assistant.io#12345\n## Additional information\n",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({ id: "docs-missing", status: "fail" });
  });

  it.each([
    ["only another repo is linked", [{ name: "new-integration" }], "home-assistant/frontend#7"],
    [
      "the docs-missing label is set, even with a docs link",
      [{ name: "docs-missing" }],
      "home-assistant/home-assistant.io#12345",
    ],
  ])("fails when %s", async (_, labels, link) => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels,
          head: { sha: "abc123" },
          body: `## Additional information\n${link}`,
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({ id: "docs-missing", status: "fail" });
  });

  it("applies when the New integration box is ticked", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [],
          head: { sha: "abc123" },
          body: "## Type of change\n- [x] New integration (thank you!)\n## Additional information",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({ id: "docs-missing", status: "fail" });
  });

  it("skips when the Additional information section is gone", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [{ name: "new-integration" }],
          head: { sha: "abc123" },
          body: "Docs PR: home-assistant/home-assistant.io#12345",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({
      status: "skip",
      message: "Not checked: the **Additional information** section is missing.",
    });
  });

  it("still fails on the docs-missing label when the section is gone", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [{ name: "docs-missing" }],
          head: { sha: "abc123" },
          body: "No template.",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section?.status).toBe("fail");
  });

  it("emits only its status section — the dispatcher synthesizes the aggregate check", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [{ name: "bugfix" }],
          head: { sha: "abc123" },
          body: "",
          base: { ref: "dev" },
        },
      },
    });
    const result = await runRule(docsPrPresent, context);
    expect(result?.effects).toEqual([]);
    expect(result?.section).toBeDefined();
  });

  it("fires on PR creation when the PR adds a new integration", async () => {
    const github = createFakeGitHub();

    const config: RegistryConfig = {
      repositories: {
        "home-assistant/core": { rules: [fileShape, docsPrPresent], commands: [], dashboard: true },
      },
    };
    const context = createMockContext({
      registry: config,
      eventType: EventType.PULL_REQUEST_OPENED,
      github,
      payload: {
        pull_request: {
          labels: [],
          body: "Added a cool new integration\n## Additional information",
          base: { ref: "dev" },
        },
      },
    });
    mockPRFiles(context, [
      { filename: "homeassistant/components/mydevice/__init__.py", status: "added" },
    ]);

    const result = await dispatch(context);

    expect(result.statuses).toContainEqual(
      expect.objectContaining({ id: "docs-missing", status: "fail" }),
    );
  });
});
