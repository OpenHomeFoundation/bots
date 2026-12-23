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
  files = [component("sensor.py")],
}: {
  eventType?: EventType;
  title: string;
  body?: string;
  author?: string;
  files?: Record<string, unknown>[];
}) {
  const context = createMockContext({
    eventType,
    payload: {
      pull_request: { title, body, user: { login: author } },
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
      run({ title, files: [...BUMP_FILES, ...extra] });
    const pinMove = (name: string, from: string, to: string) => [
      makeFile("requirements_all.txt", `-${name}==${from}\n+${name}==${to}`),
    ];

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
      "Bump iometer to 1.0.3 and adjust tests",
    ])("fails %s", async (title) => {
      const section = await bump(title);
      expect(section?.status).toBe("fail");
      expect(section?.message).toBe(
        "Rename this PR to `Bump iometer to 1.0.3` and explain why the bump is needed in the description.",
      );
    });

    it.each(["Bump iometer to 1.0.3", "Downgrade iometer to 1.0.3"])("passes %s", async (title) => {
      expect(await bump(title)).toMatchObject({ status: "pass" });
    });

    it("doesn't need the Dependency upgrade box", async () => {
      const section = await run({
        title: "Fix reconnects",
        body: DEPENDENCY_BODY,
        files: BUMP_FILES,
      });
      expect(section?.status).toBe("fail");
      expect((await run({ title: "Fix reconnects", files: BUMP_FILES }))?.status).toBe("fail");
    });

    it.each([
      ["py_foo.bar", "Bump py_foo.bar to 2", "pass"],
      ["py_foo.bar", "Bump py-foo-bar to 2", "fail"],
      ["home-assistant-intents", "Bump home-assistant-intents to 2", "pass"],
      ["home-assistant-intents", "Bump intents to 2", "fail"],
    ])("for %s, %s is a %s", async (name, title, status) => {
      expect(await run({ title, files: pinMove(name, "1", "2") })).toMatchObject({ status });
    });

    it.each([
      ["1.0.3", "1.0.2", "Downgrade"],
      ["1.0.10", "1.0.9", "Downgrade"],
      ["1.0.9", "1.0.10", "Bump"],
      ["2.0.0b1", "2.0.0", "Bump"],
    ])("from %s to %s suggests %s", async (from, to, verb) => {
      const section = await run({ title: "Fix reconnects", files: pinMove("foo", from, to) });
      expect(section?.message).toContain(`\`${verb} foo to ${to}\``);
    });

    it("accepts the expected title when it is over the length limit", async () => {
      const name = "a".repeat(70);
      expect(
        await run({ title: `Bump ${name} to 2`, files: pinMove(name, "1", "2") }),
      ).toMatchObject({ status: "pass" });
    });

    it("treats a frontend release like any other bump", async () => {
      const files = [
        ...pinMove("home-assistant-frontend", "20261028.6", "20261028.8"),
        makeFile("homeassistant/package_constraints.txt", "-x==1\n+x==2"),
        makeFile(
          "packages/pylint-home-assistant/pylint_home_assistant/generated/mdi_icons.py",
          '-FRONTEND_VERSION: Final[str] = "20261028.6"\n+FRONTEND_VERSION: Final[str] = "20261028.8"',
        ),
      ];
      const section = await run({ title: "Update frontend to 20261028.8", files });
      expect(section?.message).toContain("`Bump home-assistant-frontend to 20261028.8`");
      expect(
        await run({ title: "Bump home-assistant-frontend to 20261028.8", files }),
      ).toMatchObject({ status: "pass" });
    });

    it.each([
      ["tests", [makeFile("tests/components/iometer/test_sensor.py", "+assert True")]],
      ["code", [component("sensor.py", "+    _attr_has_entity_name = True")]],
      [
        "other manifest settings",
        [component("manifest.json", '-  "codeowners": ["@a"],\n+  "codeowners": ["@a", "@b"],')],
      ],
      [
        "a file without a diff",
        [{ filename: "homeassistant/components/iometer/icons.json", status: "modified" }],
      ],
    ])("has no expected title with %s", async (_name, extra) => {
      expect(await bump("Add a sensor to iometer", extra)).toMatchObject({ status: "pass" });
    });

    it.each([
      ["several packages", `${IOMETER_PATCH}-foo==1\n+foo==2\n`],
      ["a package replacement", "-foo==1\n+foo-ng==2\n"],
      ["a constraint-only change", "-httplib2>=0.19.0\n+httplib2>=0.32.0\n"],
      ["a new requirement", "+foo==1\n"],
    ])("has no expected title for %s", async (_name, patch) => {
      const files = [makeFile("requirements_all.txt", patch)];
      expect(await run({ title: "Update some pins", files })).toMatchObject({ status: "pass" });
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
});
