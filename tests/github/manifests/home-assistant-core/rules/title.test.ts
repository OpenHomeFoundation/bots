import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventType } from "../../../../../src/github/engine/event.js";
import { resetIntegrationManifests } from "../../../../../src/github/helpers/integration-manifest.js";
import { title as titleRule } from "../../../../../src/github/manifests/home-assistant-core/rules/title.js";
import { createMockContext, mockPRFiles, runRule } from "../../../helpers/mock-context.js";

const OTHER_BODY = "- [ ] Dependency upgrade\n- [x] New integration (thank you!)\n";

function makeFile(filename: string, patch = "", status = "modified") {
  return { filename, status, additions: 1, deletions: 1, changes: 2, patch };
}

function component(path: string, patch = "", status = "modified") {
  return makeFile(`homeassistant/components/iometer/${path}`, patch, status);
}

async function run({
  eventType = EventType.PULL_REQUEST_OPENED,
  title,
  body = OTHER_BODY,
  author = "testuser",
  base = "dev",
  files = [component("sensor.py")],
}: {
  eventType?: EventType;
  title: string;
  body?: string;
  author?: string;
  base?: string;
  files?: Record<string, unknown>[];
}) {
  const context = createMockContext({
    eventType,
    payload: {
      pull_request: { title, body, user: { login: author }, base: { ref: base } },
    },
  });
  mockPRFiles(context, files);
  const result = await runRule(titleRule, context);
  expect(result?.effects).toEqual([]);
  return result?.section;
}

describe("title", () => {
  describe("quality scale", () => {
    const HASSFEST_LIST = "script/hassfest/quality_scale.py";
    const TIER_PATCH = '-  "quality_scale": "silver",\n+  "quality_scale": "gold",';
    const FIRST_TIER_PATCH =
      '-  "requirements": ["iometer==1"]\n+  "requirements": ["iometer==1"],\n+  "quality_scale": "gold"';
    const fetchMock = vi.fn();

    beforeEach(() => {
      resetIntegrationManifests();
      vi.stubGlobal("fetch", fetchMock);
      fetchMock.mockResolvedValue({
        ok: true,
        json: async () => ({ domain: "iometer", name: "IOmeter (local)" }),
      });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      fetchMock.mockReset();
    });

    it.each([
      ["a changed tier", [component("manifest.json", TIER_PATCH)]],
      ["a first tier", [component("manifest.json", FIRST_TIER_PATCH)]],
      [
        "a first tier with the hassfest list",
        [component("manifest.json", FIRST_TIER_PATCH), makeFile(HASSFEST_LIST)],
      ],
    ])("wants Set quality scale to <tier> in <integration> for %s", async (_name, files) => {
      const text = "Set quality scale to gold in";
      const expected = `${text} IOmeter (local)`;
      expect(await run({ title: expected, files })).toMatchObject({ status: "pass" });

      for (const title of ["Mark things as done", `${text} iometer`, `${text} IOmeter`]) {
        const section = await run({ title, files });
        expect(section?.status).toBe("fail");
        expect(section?.message).toBe(`Rename this PR to \`${expected}\`.`);
      }
    });

    it.each([
      ["rule changes", [component("manifest.json", TIER_PATCH), component("quality_scale.yaml")]],
      ["the hassfest list", [component("manifest.json", TIER_PATCH), makeFile(HASSFEST_LIST)]],
      ["code", [component("manifest.json", TIER_PATCH), component("sensor.py")]],
    ])("has no expected title for a tier change with %s", async (_name, files) => {
      expect(await run({ title: "Add diagnostics", files })).toMatchObject({ status: "pass" });
    });

    it("accepts any name when the manifest can't be read", async () => {
      fetchMock.mockResolvedValue({ ok: false, status: 404 });
      const files = [component("manifest.json", TIER_PATCH)];
      expect(await run({ title: "Set quality scale to gold in Foo", files })).toMatchObject({
        status: "pass",
      });
    });

    it.each([
      ["rule changes", [component("quality_scale.yaml")]],
      ["a new rules file", [component("quality_scale.yaml", "", "added"), makeFile(HASSFEST_LIST)]],
      [
        "a manifest without a tier change",
        [component("manifest.json", '-  "name": "A"\n+  "name": "B"')],
      ],
      ["a new manifest", [component("manifest.json", TIER_PATCH, "added")]],
    ])("has no expected title for %s", async (_name, files) => {
      expect(await run({ title: "Add diagnostics", files })).toMatchObject({ status: "pass" });
    });
  });

  it.each([
    "Add diagnostics to Schlage",
    "Replace `foo` with `bar`",
    "Bump aioshelly to 14.5.0",
    "Handle the Z-Wave: Long Range case",
    "Wait for the first update...",
    "Use the new API in Hue - part 2",
    "A".repeat(72),
  ])("accepts %s", async (title) => {
    expect(await run({ title })).toMatchObject({ status: "pass" });
  });

  it.each([
    ["hue: add a light", "prefix"],
    ["Velbus: add a button", "prefix"],
    ["fix(hue): handle timeouts", "prefix"],
    ["feat!: drop YAML", "prefix"],
    ["[hue] Add a light", "prefix"],
    ["DAIKIN AC - Add a sensor", "prefix"],
    ["WTH: Show the unit", "prefix"],
    ["add a light to Hue", "capital"],
    ["Add a light to Hue.", "dot"],
    ["Use send_command method from coordinator for switch commands in Elect…", "cut off"],
    ["A".repeat(73), "it has 73"],
    ["Fix Hue lights #1234", "number"],
  ])("rejects %s", async (title, problem) => {
    const section = await run({ title });
    expect(section?.status).toBe("fail");
    expect(section?.message.split("\n")).toEqual([expect.stringContaining(problem)]);
  });

  it("reports every problem", async () => {
    const section = await run({ title: "add a light (#1)." });
    expect(section?.message.split("\n")).toHaveLength(3);
  });

  it.each([
    EventType.PULL_REQUEST_REOPENED,
    EventType.PULL_REQUEST_EDITED,
    EventType.PULL_REQUEST_SYNCHRONIZE,
    EventType.ON_DEMAND,
  ])("re-evaluates on %s", async (eventType) => {
    expect(await run({ eventType, title: "add a sensor" })).toMatchObject({ status: "fail" });
    expect(await run({ eventType, title: "Add a sensor" })).toMatchObject({ status: "pass" });
  });

  it("is excluded from bot PRs by the dispatcher", () => {
    expect(titleRule.allowBots).toBe(false);
  });

  it("skips reverts", async () => {
    expect(await run({ title: 'Revert "Add flow visibility (#187515)"' })).toMatchObject({
      status: "skip",
    });
  });

  it("skips release PRs", async () => {
    expect(await run({ title: "2026.11.3", base: "master" })).toMatchObject({ status: "skip" });
  });
});
