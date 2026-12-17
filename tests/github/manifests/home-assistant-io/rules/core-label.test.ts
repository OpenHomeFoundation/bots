import { describe, expect, it } from "vitest";
import { coreLabel } from "../../../../../src/github/manifests/home-assistant-io/rules/core-label.js";
import {
  createFakeGitHub,
  createMockContext,
  mockPRFiles,
  runRule,
} from "../../../helpers/mock-context.js";

const CODEOWNERS = [
  "source/_integrations/hue.markdown @balloob",
  "source/_integrations/light.markdown @home-assistant/core",
  "source/_actions/light.turn_on.markdown @home-assistant/core @frenck",
].join("\n");

function docsContext(files: string[], labels: string[] = []) {
  const github = createFakeGitHub();
  github.repos.getContent.mockResolvedValue({ data: { content: btoa(CODEOWNERS) } });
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

describe("core-label", () => {
  it.each(["source/_integrations/light.markdown", "source/_actions/light.turn_on.markdown"])(
    "labels a PR changing %s",
    async (file) => {
      const result = await runRule(
        coreLabel,
        docsContext(["source/_integrations/hue.markdown", file]),
      );
      expect(result?.labels).toEqual(["core"]);
    },
  );

  it("leaves a PR that changes no core team page alone", async () => {
    const result = await runRule(
      coreLabel,
      docsContext(["source/_integrations/hue.markdown", "source/_docs/automation.markdown"]),
    );
    expect(result).toBeUndefined();
  });

  it("removes the label once no core team page is changed", async () => {
    const result = await runRule(
      coreLabel,
      docsContext(["source/_integrations/hue.markdown"], ["core"]),
    );
    expect(result?.effects).toEqual([{ type: "removeLabels", labels: ["core"] }]);
  });
});
