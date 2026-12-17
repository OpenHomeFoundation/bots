import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createCodeownersReads,
  matchCodeOwners,
  parseCodeOwners,
  readCodeowners,
} from "../../../../src/github/engine/model/codeowners.js";
import { createFakeGitHub } from "../../helpers/mock-context.js";

const REPO = { owner: "home-assistant", name: "core", fullName: "home-assistant/core" };

describe("parseCodeOwners", () => {
  it("parses a simple CODEOWNERS file", () => {
    const content = `
# Global owners
* @global-owner

homeassistant/components/hue/* @balloob
/homeassistant/components/zwave/ @MartinHjelmare
pyproject.toml @core
    `.trim();

    const { named, wildcards } = parseCodeOwners(content);
    expect(wildcards.map((w) => w.entry)).toEqual([
      { pattern: "*", owners: ["@global-owner"], line: 2 },
      { pattern: "homeassistant/components/hue/*", owners: ["@balloob"], line: 4 },
    ]);
    // Looked up without the leading slash; unrooted names sit under `**/`.
    expect([...named]).toEqual([
      [
        "homeassistant/components/zwave/",
        { pattern: "/homeassistant/components/zwave/", owners: ["@MartinHjelmare"], line: 5 },
      ],
      ["**/pyproject.toml", { pattern: "pyproject.toml", owners: ["@core"], line: 6 }],
    ]);
  });

  it("skips blank lines and comments", () => {
    const content = `
# Comment line

homeassistant/components/mqtt/* @emontnemery

# Another comment
homeassistant/components/zha/* @dmulcahey
    `.trim();

    const { named, wildcards } = parseCodeOwners(content);
    expect(named.size + wildcards.length).toBe(2);
  });

  it("handles multiple owners per pattern", () => {
    const { wildcards } = parseCodeOwners("homeassistant/components/hue/* @balloob @frenck");
    expect(wildcards[0].entry.owners).toEqual(["@balloob", "@frenck"]);
  });

  it("handles inline comments", () => {
    const { wildcards } = parseCodeOwners("homeassistant/components/hue/* @balloob # Hue owner");
    expect(wildcards[0].entry.pattern).toBe("homeassistant/components/hue/*");
    expect(wildcards[0].entry.owners).toEqual(["@balloob"]);
  });
});

describe("matchCodeOwners", () => {
  const owners = (content: string, path: string) =>
    matchCodeOwners(path, parseCodeOwners(content))?.owners;

  const entries = parseCodeOwners(
    `
homeassistant/components/hue/* @balloob
homeassistant/components/zwave/* @MartinHjelmare
  `.trim(),
  );

  it("matches a path to the correct owner", () => {
    const match = matchCodeOwners("homeassistant/components/hue/light.py", entries);
    expect(match).toBeDefined();
    expect(match?.owners).toEqual(["@balloob"]);
  });

  it("returns undefined for unmatched paths", () => {
    const match = matchCodeOwners("homeassistant/components/unknown/sensor.py", entries);
    expect(match).toBeUndefined();
  });

  it("matches glob patterns with wildcard", () => {
    const parsed = parseCodeOwners("homeassistant/components/**/*.py @owner");
    const match = matchCodeOwners("homeassistant/components/hue/light.py", parsed);
    expect(match).toBeDefined();
  });

  it("matches patterns without leading slash", () => {
    const parsed = parseCodeOwners("*.js @js-owner");
    const match = matchCodeOwners("src/utils/helpers.js", parsed);
    expect(match).toBeDefined();
    expect(match?.owners).toEqual(["@js-owner"]);
  });

  it("treats trailing-slash patterns as 'directory and everything under it'", () => {
    // Real HA CODEOWNERS format.
    const parsed = parseCodeOwners("/homeassistant/components/analytics_insights/ @joostlek");

    // Matches any file inside the directory.
    expect(
      matchCodeOwners("homeassistant/components/analytics_insights/config_flow.py", parsed)?.owners,
    ).toEqual(["@joostlek"]);

    // And the synthetic wildcard path mention-code-owners generates.
    expect(
      matchCodeOwners("homeassistant/components/analytics_insights/*", parsed)?.owners,
    ).toEqual(["@joostlek"]);

    // Does not match unrelated paths.
    expect(matchCodeOwners("homeassistant/components/hue/light.py", parsed)).toBeUndefined();
  });

  it("matches a file path only at the root", () => {
    const content = "source/_integrations/hue.markdown @balloob";
    expect(owners(content, "source/_integrations/hue.markdown")).toEqual(["@balloob"]);
    expect(owners(content, "old/source/_integrations/hue.markdown")).toBeUndefined();
    expect(owners(content, "source/_integrations/hue.markdown.bak")).toBeUndefined();
  });

  it("matches a wildcard pattern holding a slash only at the root", () => {
    const content = "/homeassistant/*.py @core\ntests/*.py @core";
    expect(owners(content, "homeassistant/core.py")).toEqual(["@core"]);
    expect(owners(content, "homeassistant/helpers/entity.py")).toBeUndefined();
    expect(owners(content, "script/homeassistant/core.py")).toBeUndefined();
    expect(owners(content, "script/tests/conftest.py")).toBeUndefined();
  });

  it("covers everything under a wildcard folder", () => {
    // Real core line: no owners, so translations drop out of their integration's.
    const content =
      "/homeassistant/components/hue/ @hue\n/homeassistant/components/*/translations/";
    expect(owners(content, "homeassistant/components/hue/translations/en.json")).toEqual([]);
    expect(owners(content, "homeassistant/components/hue/translations/sub/en.json")).toEqual([]);
    expect(owners(content, "homeassistant/components/hue/light.py")).toEqual(["@hue"]);
  });

  it.each([
    ["`?` is one character", "/docs/page?.md @a", "docs/page1.md", "docs/page12.md"],
    ["`?` does not cross a folder", "/docs/a?b.md @a", "docs/axb.md", "docs/a/b.md"],
    ["`*` stays within a folder", "/docs/*.md @a", "docs/a.md", "docs/sub/a.md"],
    ["`**` crosses folders", "/docs/**/*.md @a", "docs/x/y/a.md", "other/x/a.md"],
    ["other characters are literal", "/docs/a+b(1)*.md @a", "docs/a+b(1)x.md", "docs/aab1x.md"],
    ["a slash-less wildcard is a whole name", "build*/ @a", "src/build1/x.c", "src/xbuild/x.c"],
  ])("matches wildcards: %s", (_name, content, covered, other) => {
    expect(owners(content, covered)).toEqual(["@a"]);
    expect(owners(content, other)).toBeUndefined();
  });

  it("matches a name without a slash at any depth", () => {
    const content = "pyproject.toml @core\ndocs/ @writers";
    expect(owners(content, "pyproject.toml")).toEqual(["@core"]);
    expect(owners(content, "packages/hassfest/pyproject.toml")).toEqual(["@core"]);
    expect(owners(content, "old-pyproject.toml")).toBeUndefined();
    expect(owners(content, "docs/index.md")).toEqual(["@writers"]);
    expect(owners(content, "packages/hassfest/docs/index.md")).toEqual(["@writers"]);
    expect(owners(content, "mydocs/index.md")).toBeUndefined();
  });

  it.each([
    [
      "a folder after its parent",
      "/homeassistant/ @core\n/homeassistant/components/hue/ @hue",
      "@hue",
    ],
    [
      "a parent after its folder",
      "/homeassistant/components/hue/ @hue\n/homeassistant/ @core",
      "@core",
    ],
    ["a folder after a wildcard", "* @fallback\n/homeassistant/components/hue/ @hue", "@hue"],
    ["a wildcard after a folder", "/homeassistant/components/hue/ @hue\n*.py @python", "@python"],
    ["a wildcard after a wildcard", "* @fallback\nhomeassistant/components/hue/* @hue", "@hue"],
    [
      "a repeated pattern",
      "/homeassistant/components/hue/ @old\n/homeassistant/components/hue/ @hue",
      "@hue",
    ],
  ])("lets the last matching line win: %s", (_name, content, owner) => {
    expect(owners(content, "homeassistant/components/hue/light.py")).toEqual([owner]);
  });
});

describe("readCodeowners", () => {
  afterEach(() => vi.useRealTimers());

  it("fetches and parses CODEOWNERS once per dispatch", async () => {
    const github = createFakeGitHub();
    github.repos.getContent.mockResolvedValue({
      data: { content: btoa("homeassistant/components/hue/* @balloob") },
    });
    const reads = createCodeownersReads();

    const codeowners = await readCodeowners(github.octokit, REPO, reads);
    expect(codeowners?.wildcards[0].entry.owners).toEqual(["@balloob"]);
    expect(await readCodeowners(github.octokit, REPO, reads)).toBe(codeowners);
    expect(github.repos.getContent).toHaveBeenCalledTimes(1);
  });

  it("reuses the parsed file across dispatches", async () => {
    const github = createFakeGitHub();
    github.repos.getContent.mockResolvedValue({
      data: { content: btoa("/homeassistant/components/hue/ @balloob") },
      headers: { etag: '"v1"' },
    });
    const repo = { ...REPO, fullName: "home-assistant/reused" };

    const first = await readCodeowners(github.octokit, repo, createCodeownersReads());
    expect(await readCodeowners(github.octokit, repo, createCodeownersReads())).toBe(first);
    expect(github.repos.getContent).toHaveBeenCalledTimes(1);
  });

  it("keeps the parsed file when GitHub reports it unchanged", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const github = createFakeGitHub();
    github.repos.getContent.mockResolvedValueOnce({
      data: { content: btoa("/homeassistant/components/hue/ @balloob") },
      headers: { etag: '"v1"' },
    });
    const repo = { ...REPO, fullName: "home-assistant/unchanged" };
    const first = await readCodeowners(github.octokit, repo, createCodeownersReads());

    vi.advanceTimersByTime(6 * 60 * 1000);
    github.repos.getContent.mockRejectedValueOnce(Object.assign(new Error(), { status: 304 }));
    expect(await readCodeowners(github.octokit, repo, createCodeownersReads())).toBe(first);
    expect(github.repos.getContent).toHaveBeenLastCalledWith(
      expect.objectContaining({ headers: { "if-none-match": '"v1"' } }),
    );
  });

  it("parses the file again when it changed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const github = createFakeGitHub();
    const repo = { ...REPO, fullName: "home-assistant/changed" };
    const version = (owner: string, etag: string) => ({
      data: { content: btoa(`/homeassistant/components/hue/ ${owner}`) },
      headers: { etag },
    });
    const owners = async () =>
      matchCodeOwners(
        "homeassistant/components/hue/light.py",
        (await readCodeowners(github.octokit, repo, createCodeownersReads())) ??
          parseCodeOwners(""),
      )?.owners;

    github.repos.getContent.mockResolvedValueOnce(version("@balloob", '"v1"'));
    expect(await owners()).toEqual(["@balloob"]);

    vi.advanceTimersByTime(6 * 60 * 1000);
    github.repos.getContent.mockResolvedValueOnce(version("@frenck", '"v2"'));
    expect(await owners()).toEqual(["@frenck"]);
  });

  it("returns null when CODEOWNERS is missing", async () => {
    const github = createFakeGitHub();
    github.repos.getContent.mockRejectedValue(
      Object.assign(new Error("Not Found"), { status: 404 }),
    );
    expect(await readCodeowners(github.octokit, REPO, createCodeownersReads())).toBeNull();
  });

  it("propagates non-404 CODEOWNERS fetch failures", async () => {
    const github = createFakeGitHub();
    github.repos.getContent.mockRejectedValue(
      Object.assign(new Error("rate limited"), { status: 403 }),
    );
    await expect(readCodeowners(github.octokit, REPO, createCodeownersReads())).rejects.toThrow(
      "rate limited",
    );
  });
});
