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
          labels: [],
          head: { sha: "abc123" },
          body: "## Type of change\n- [x] New integration (thank you!)\nAdded a cool new integration\n## Additional information",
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
          labels: [],
          head: { sha: "abc123" },
          body: "## Type of change\n- [x] New integration (thank you!)\n## Additional information\nDocs PR: home-assistant/home-assistant.io#12345",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({ id: "docs-missing", status: "pass" });
  });

  // `file-shape` adds the `new-platform` label in the same dispatch, too late to read here.
  it.each([
    ["without a docs link", "", "fail"],
    ["with a docs link", "https://github.com/home-assistant/home-assistant.io/pull/999", "pass"],
  ])("requires docs for a new platform, unlabeled: %s", async (_, link, status) => {
    const context = createMockContext({
      eventType: EventType.PULL_REQUEST_OPENED,
      payload: { pull_request: { labels: [], body: `## Additional information\n${link}` } },
    });
    mockPRFiles(context, [{ filename: "homeassistant/components/hue/sensor.py", status: "added" }]);

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({ id: "docs-missing", status });
  });

  it.each(["new-platform", "new-integration"])(
    "skips once the files are gone, though the %s label is still there",
    async (name) => {
      const context = createMockContext({
        eventType: EventType.PULL_REQUEST_SYNCHRONIZE,
        payload: { pull_request: { labels: [{ name }], body: "" } },
      });
      mockPRFiles(context, [{ filename: "homeassistant/components/hue/light.py" }]);

      const result = await runRule(docsPrPresent, context);
      expect(result?.section?.status).toBe("skip");
    },
  );

  it("fails when the docs link is outside Additional information", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          labels: [],
          head: { sha: "abc123" },
          body: "## Type of change\n- [x] New integration (thank you!)\n## Proposed change\nDocs PR: home-assistant/home-assistant.io#12345\n## Additional information\n",
          base: { ref: "dev" },
        },
      },
    });

    const result = await runRule(docsPrPresent, context);
    expect(result?.section).toMatchObject({ id: "docs-missing", status: "fail" });
  });

  it.each([
    ["only another repo is linked", [], "home-assistant/frontend#7"],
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
          body: `## Type of change\n- [x] New integration (thank you!)\n## Additional information\n${link}`,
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
          labels: [],
          head: { sha: "abc123" },
          body: "## Type of change\n- [x] New integration (thank you!)\nDocs PR: home-assistant/home-assistant.io#12345",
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
