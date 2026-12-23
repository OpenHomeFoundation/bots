import { describe, expect, it } from "vitest";
import { ownerLabels } from "../../../src/github/rules/owner-labels.js";
import {
  createFakeGitHub,
  createMockContext,
  mockPRFiles,
  runRule,
} from "../helpers/mock-context.js";

const CODEOWNERS = [
  "source/_integrations/hue.markdown @balloob",
  "source/_integrations/light.markdown @home-assistant/core",
  "source/_actions/light.turn_on.markdown @home-assistant/core @frenck",
  "source/_integrations/zwave_js.markdown @home-assistant/z-wave",
].join("\n");

const rule = ownerLabels({ "@home-assistant/core": "core", "@home-assistant/z-wave": "z-wave" });

function prContext(files: string[], labels: string[] = [], codeowners: string | null = CODEOWNERS) {
  const github = createFakeGitHub();
  if (codeowners === null) {
    github.repos.getContent.mockRejectedValue(Object.assign(new Error(), { status: 404 }));
  } else {
    github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
  }
  const context = createMockContext({
    github,
    payload: { pull_request: { labels: labels.map((name) => ({ name })) } },
  });
  mockPRFiles(
    context,
    files.map((filename) => ({ filename })),
  );
  return context;
}

describe("owner-labels", () => {
  it.each(["source/_integrations/light.markdown", "source/_actions/light.turn_on.markdown"])(
    "labels a PR changing %s",
    async (file) => {
      const result = await runRule(rule, prContext(["source/_integrations/hue.markdown", file]));
      expect(result?.effects).toEqual([{ type: "addLabels", labels: ["core"] }]);
    },
  );

  it("labels each owner whose files change", async () => {
    const result = await runRule(
      rule,
      prContext(["source/_integrations/light.markdown", "source/_integrations/zwave_js.markdown"]),
    );
    expect(result?.labels).toEqual(["core", "z-wave"]);
  });

  it("leaves a PR that changes none of the owners' files alone", async () => {
    const result = await runRule(
      rule,
      prContext(["source/_integrations/hue.markdown", "source/_docs/automation.markdown"]),
    );
    expect(result).toBeUndefined();
  });

  it("removes a label once its owner's files are no longer changed", async () => {
    const result = await runRule(
      rule,
      prContext(["source/_integrations/zwave_js.markdown"], ["core", "z-wave"]),
    );
    expect(result?.effects).toEqual([
      { type: "addLabels", labels: ["z-wave"] },
      { type: "removeLabels", labels: ["core"] },
    ]);
  });

  it("raises when the repo has no CODEOWNERS", async () => {
    await expect(
      runRule(rule, prContext(["source/_integrations/light.markdown"], [], null)),
    ).rejects.toThrow("No CODEOWNERS file");
  });
});
