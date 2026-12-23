import { afterEach, describe, expect, it, vi } from "vitest";
import { EventType } from "../../../../../src/github/engine/event.js";
import { integrationTopRank } from "../../../../../src/github/manifests/home-assistant-core/rules/integration-top-rank.js";
import {
  createFakeGitHub,
  createMockContext,
  mockPRFiles,
  runRule,
} from "../../../helpers/mock-context.js";

function makeFile(filename: string, overrides: { status?: string; additions?: number } = {}) {
  return {
    filename,
    status: overrides.status ?? "modified",
    additions: overrides.additions ?? 10,
    deletions: 0,
    changes: overrides.additions ?? 10,
    sha: "abc",
    blob_url: "",
    raw_url: "",
    contents_url: "",
  };
}

function mockAnalytics(integrations: Record<string, number>) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ integrations }),
  });
}

describe("integration-top-rank", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("adds Top labels for a touched popular integration that isn't core or new", async () => {
    mockAnalytics({ hue: 100000 });

    const context = createMockContext({ eventType: EventType.PULL_REQUEST_OPENED });
    mockPRFiles(context, [makeFile("homeassistant/components/hue/sensor.py")]);

    const result = await runRule(integrationTopRank, context);
    expect(result?.labels).toContain("Top 50");
    expect(result?.labels).toContain("Top 100");
    expect(result?.labels).toContain("Top 200");
  });

  it.each([
    "homeassistant/helpers/entity.py",
    "homeassistant/components/mqtt/client.py",
    ".github/workflows/ci.yaml",
  ])("does not add Top labels when the PR also changes the core team's %s", async (file) => {
    mockAnalytics({ hue: 100000, mqtt: 100000 });

    const github = createFakeGitHub();
    const codeowners = [
      "/.github/ @home-assistant/core",
      "/homeassistant/helpers/ @home-assistant/core",
      "/homeassistant/components/hue/ @marcelveldt",
      "/homeassistant/components/mqtt/ @home-assistant/core @emontnemery",
    ].join("\n");
    github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
    const context = createMockContext({ eventType: EventType.PULL_REQUEST_OPENED, github });
    mockPRFiles(context, [makeFile("homeassistant/components/hue/sensor.py"), makeFile(file)]);

    const result = await runRule(integrationTopRank, context);
    expect(result).toBeUndefined();
  });

  it("does not add Top labels when the PR adds a new integration", async () => {
    mockAnalytics({ newdevice: 100000 });

    const context = createMockContext({ eventType: EventType.PULL_REQUEST_OPENED });
    mockPRFiles(context, [
      makeFile("homeassistant/components/newdevice/__init__.py", { status: "added" }),
      makeFile("homeassistant/components/newdevice/manifest.json", { status: "added" }),
    ]);

    const result = await runRule(integrationTopRank, context);
    expect(result).toBeUndefined();
  });

  it("adds no labels when the touched integration isn't popular enough", async () => {
    mockAnalytics({ hue: 100000 });

    const context = createMockContext({ eventType: EventType.PULL_REQUEST_OPENED });
    mockPRFiles(context, [makeFile("homeassistant/components/obscure/sensor.py")]);

    const result = await runRule(integrationTopRank, context);
    expect(result).toBeUndefined();
  });
});
