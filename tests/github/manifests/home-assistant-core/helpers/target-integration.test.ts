import { describe, expect, it } from "vitest";
import type { PullRequest } from "../../../../../src/github/engine/model/pull-request.js";
import { targetIntegration } from "../../../../../src/github/manifests/home-assistant-core/helpers/target-integration.js";
import {
  createMockContext,
  createMockPayload,
  mockPRFiles,
} from "../../../helpers/mock-context.js";

const BUGFIX = "Bugfix (non-breaking change which fixes an issue)";
const DEPENDENCY = "Dependency upgrade";
const CODE_QUALITY =
  "Code quality improvements to existing code or addition of tests (refactoring, typing, performance, etc.)";

/** The target of a PR changing `changes` lines per path, with `ticked` as its type of change. */
function target(changes: Record<string, number>, ...ticked: string[]) {
  const payload = createMockPayload();
  payload.pull_request.body = ["## Type of change", ...ticked.map((t) => `- [x] ${t}`)].join("\n");
  const context = createMockContext({ payload });
  mockPRFiles(
    context,
    Object.entries(changes).map(([filename, count]) => ({
      filename,
      status: "modified",
      changes: count,
    })),
  );
  return targetIntegration(context.target as PullRequest);
}

const component = (domain: string) => `homeassistant/components/${domain}/__init__.py`;

describe("targetIntegration", () => {
  it.each([BUGFIX, DEPENDENCY, CODE_QUALITY])("is the only integration for %s", async (type) => {
    expect(await target({ [component("hue")]: 1, "homeassistant/core.py": 50 }, type)).toBe("hue");
  });

  it("is the integration with the most changed lines, tests included", async () => {
    const changes = {
      [component("esphome")]: 30,
      [component("hue")]: 20,
      "tests/components/hue/test_init.py": 20,
    };
    expect(await target(changes, BUGFIX)).toBe("hue");
  });

  it.each([DEPENDENCY, CODE_QUALITY])("is none for %s across integrations", async (type) => {
    const changes = { [component("hue")]: 100, [component("mqtt")]: 1 };
    expect(await target(changes, BUGFIX, type)).toBeUndefined();
  });

  it("is none for more than five integrations", async () => {
    const changes = (count: number) =>
      Object.fromEntries(Array.from({ length: count }, (_, i) => [component(`hub${i}`), 9 - i]));
    expect(await target(changes(5), BUGFIX)).toBe("hub0");
    expect(await target(changes(6), BUGFIX)).toBeUndefined();
  });

  it("is none when no integration is touched", async () => {
    expect(await target({ "homeassistant/core.py": 5 }, BUGFIX)).toBeUndefined();
  });
});
