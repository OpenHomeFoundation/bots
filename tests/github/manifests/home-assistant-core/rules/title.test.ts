import { describe, expect, it } from "vitest";
import { EventType } from "../../../../../src/github/engine/event.js";
import { title as titleRule } from "../../../../../src/github/manifests/home-assistant-core/rules/title.js";
import { createMockContext, mockPRFiles, runRule } from "../../../helpers/mock-context.js";

const DEPENDENCY_BODY = "- [x] Dependency upgrade\n- [ ] New integration (thank you!)\n";
const OTHER_BODY = "- [ ] Dependency upgrade\n- [x] New integration (thank you!)\n";

const IOMETER_PATCH =
  "@@ -1,3 +1,3 @@\n # homeassistant.components.iometer\n-iometer==1.0.2\n+iometer==1.0.3\n";

function makeFile(filename: string, patch = "", status = "modified") {
  return { filename, status, additions: 1, deletions: 1, changes: 2, patch };
}

function component(path: string, patch = "", status = "modified") {
  return makeFile(`homeassistant/components/iometer/${path}`, patch, status);
}

const BUMP_FILES = [component("manifest.json"), makeFile("requirements_all.txt", IOMETER_PATCH)];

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
  describe("dependency bump", () => {
    const bump = (title: string, extra: Record<string, unknown>[] = []) =>
      run({ title, body: DEPENDENCY_BODY, files: [...BUMP_FILES, ...extra] });
    const pinMove = (name: string, from: string, to: string) => [
      makeFile("requirements_all.txt", `-${name}==${from}\n+${name}==${to}`),
    ];
    const TEST_FILE = makeFile("tests/components/iometer/test_sensor.py");
    const CODE_FILE = component("sensor.py", "+    _attr_has_entity_name = True");

    it.each([
      "iometer dependency update to 1.0.3",
      "Update iometer to 1.0.3",
      "Bump iometer to fix stale sessions",
      "Bump iometer to 1.0.3 for IOmeter",
      "Bump iometer to 1.0.2",
      "Bump iometer from 1.0.2 to 1.0.3",
      "Bump IOmeter to 1.0.3",
      "bump iometer to 1.0.3",
      "Bump iometer to v1.0.3",
      "Downgrade iometer to 1.0.3",
      "Bump iometer to 1.0.3 and adjust tests",
    ])("fails %s", async (title) => {
      const section = await bump(title);
      expect(section?.status).toBe("fail");
      expect(section?.message).toContain("`Bump iometer to 1.0.3`");
      expect(section?.message).toContain("description");
    });

    it("passes the expected title", async () => {
      expect(await bump("Bump iometer to 1.0.3")).toMatchObject({ status: "pass" });
    });

    it("wants Downgrade for an older version", async () => {
      const files = pinMove("iometer", "1.0.3", "1.0.2");
      const section = await run({ title: "Bump iometer to 1.0.2", files });
      expect(section?.status).toBe("fail");
      expect(section?.message).toContain("`Downgrade iometer to 1.0.2`");
      expect(await run({ title: "Downgrade iometer to 1.0.2", files })).toMatchObject({
        status: "pass",
      });
    });

    it("compares versions number by number", async () => {
      const files = pinMove("iometer", "1.9.0", "1.10.0");
      expect(await run({ title: "Bump iometer to 1.10.0", files })).toMatchObject({
        status: "pass",
      });
    });

    it("accepts either verb when the versions can't be compared", async () => {
      const files = pinMove("iometer", "1.0.0b1", "1.0.0");
      for (const title of ["Bump iometer to 1.0.0", "Downgrade iometer to 1.0.0"]) {
        expect(await run({ title, files })).toMatchObject({ status: "pass" });
      }
    });

    it("wants 'and adjust tests' when tests change", async () => {
      const section = await bump("Bump iometer to 1.0.3", [TEST_FILE]);
      expect(section?.status).toBe("fail");
      expect(section?.message).toContain("`Bump iometer to 1.0.3 and adjust tests`");
      expect(await bump("Bump iometer to 1.0.3 and adjust tests", [TEST_FILE])).toMatchObject({
        status: "pass",
      });
    });

    it("still checks the length of the expected title", async () => {
      const name = "a-package-with-a-really-quite-remarkably-long-name";
      const files = [...pinMove(name, "1", "2"), TEST_FILE];
      const section = await run({ title: `Bump ${name} to 2 and adjust tests`, files });
      expect(section?.status).toBe("fail");
      expect(section?.message).toContain("72 characters");
    });

    it("treats a generated version file as part of the bump", async () => {
      const files = [
        ...pinMove("home-assistant-frontend", "20261028.6", "20261028.8"),
        makeFile(
          "packages/pylint-home-assistant/pylint_home_assistant/generated/mdi_icons.py",
          '-FRONTEND_VERSION: Final[str] = "20261028.6"\n+FRONTEND_VERSION: Final[str] = "20261028.8"',
        ),
      ];
      const section = await run({ title: "Update frontend to 20261028.8", files });
      expect(section?.status).toBe("fail");
      expect(section?.message).toContain("`Bump home-assistant-frontend to 20261028.8`");
    });

    it.each([
      ["home-assistant-frontend", "Bump home-assistant-frontend to 2", "pass"],
      ["home-assistant-frontend", "Update frontend to 2", "fail"],
      ["home-assistant-intents", "Bump home-assistant-intents to 2", "pass"],
      ["home-assistant-intents", "Bump intents to 2", "fail"],
      ["py_foo.bar", "Bump py_foo.bar to 2", "pass"],
      ["py_foo.bar", "Bump py-foo-bar to 2", "fail"],
    ])("for %s, %s is a %s", async (name, title, status) => {
      const files = pinMove(name, "1", "2");
      expect(await run({ title, body: DEPENDENCY_BODY, files })).toMatchObject({ status });
    });

    it("only warns next to code", async () => {
      const section = await bump("Add a sensor to iometer", [CODE_FILE]);
      expect(section?.status).toBe("warn");
      expect(section?.message).toContain("`Bump iometer to 1.0.3 and refactor`");
      expect(section?.message).toContain("if the bump is its purpose");
    });

    it.each([
      ["code", [CODE_FILE]],
      ["code and tests", [CODE_FILE, TEST_FILE]],
    ])("wants 'and refactor' next to %s", async (_name, extra) => {
      expect(await bump("Bump iometer to 1.0.3", extra)).toMatchObject({ status: "warn" });
      expect(await bump("Bump iometer to 1.0.3 and adjust tests", extra)).toMatchObject({
        status: "warn",
      });
      expect(await bump("Bump iometer to 1.0.3 and refactor", extra)).toMatchObject({
        status: "pass",
      });
    });

    it("doesn't need the Dependency upgrade box without code changes", async () => {
      expect(await run({ title: "Fix reconnects in iometer", files: BUMP_FILES })).toMatchObject({
        status: "fail",
      });
    });

    it("warns next to code without the Dependency upgrade box", async () => {
      const files = [...BUMP_FILES, CODE_FILE];
      const section = await run({ title: "Add a sensor to iometer", files });
      expect(section?.status).toBe("warn");
      expect(section?.message).toContain("move the bump to a separate PR");
    });

    it.each([
      ["several packages", `${IOMETER_PATCH}-foo==1\n+foo==2\n`],
      ["a package replacement", "-foo==1\n+foo-ng==2\n"],
      ["a constraint-only change", "-httplib2>=0.19.0\n+httplib2>=0.32.0\n"],
    ])("leaves %s alone", async (_name, patch) => {
      const files = [makeFile("requirements_all.txt", patch)];
      expect(await run({ title: "Update some pins", body: DEPENDENCY_BODY, files })).toMatchObject({
        status: "pass",
      });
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
    expect(
      await run({ title: "Revert iometer to 1.0.2", body: DEPENDENCY_BODY, files: BUMP_FILES }),
    ).toMatchObject({ status: "skip" });
  });

  it("skips release PRs", async () => {
    expect(await run({ title: "2026.11.3", base: "master" })).toMatchObject({ status: "skip" });
  });
});
