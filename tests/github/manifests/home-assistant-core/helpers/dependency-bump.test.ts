import { describe, expect, it } from "vitest";
import type { ListPullRequestFiles } from "../../../../../src/github/engine/model/pull-request.js";
import {
  isUpgrade,
  singleBump,
  touchesCode,
} from "../../../../../src/github/manifests/home-assistant-core/helpers/dependency-bump.js";

function bumpOf(...patches: string[]) {
  return singleBump(
    patches.map((patch) => ({ filename: "requirements_all.txt", patch })) as ListPullRequestFiles,
  );
}

describe("singleBump", () => {
  it("handles extras and name normalization across files", () => {
    expect(bumpOf("-Py_Foo[cli]==1.0\n+Py_Foo[cli]==1.1", "-py-foo==1.0\n+py-foo==1.1")).toEqual({
      name: "Py_Foo",
      version: "1.1",
      previous: "1.0",
    });
  });

  it("rejects newly added requirements", () => {
    expect(bumpOf("+newlib==1.0")).toBeUndefined();
  });

  it("rejects conflicting target versions", () => {
    expect(bumpOf("-foo==1\n+foo==2", "-foo==1\n+foo==3")).toBeUndefined();
  });

  it("only reads requirement files", () => {
    const files = [{ filename: "README.md", patch: "-foo==1\n+foo==2" }] as ListPullRequestFiles;
    expect(singleBump(files)).toBeUndefined();
  });
});

describe("touchesCode", () => {
  const BUMP = { name: "foo", version: "1.2.3", previous: "1.2.2" };
  const touches = (filename: string, patch?: string) =>
    touchesCode([{ filename, patch }] as ListPullRequestFiles, BUMP);

  it.each([
    ["requirements_all.txt", "-foo==1\n+foo==2"],
    ["homeassistant/package_constraints.txt", "-foo==1\n+foo==2"],
    ["tests/components/foo/test_init.py", "+assert True"],
    ["homeassistant/components/foo/manifest.json", '-    "foo==1"\n+    "foo==2"'],
    [
      "homeassistant/components/foo/manifest.json",
      '-  "requirements": ["foo==1", "bar==3"]\n+  "requirements": ["foo==2", "bar==3"]',
    ],
    ["pyproject.toml", '-  "foo==1",\n+  "foo==2",'],
    [
      "packages/pytest-homeassistant/pyproject.toml",
      '-infrared = ["foo==1"]\n+infrared = ["foo==2"]',
    ],
    [
      "packages/pylint-home-assistant/pylint_home_assistant/generated/mdi_icons.py",
      '-FRONTEND_VERSION: Final[str] = "1.2.2"\n+FRONTEND_VERSION: Final[str] = "1.2.3"',
    ],
    [
      "homeassistant/scripts/check_config.py",
      '-REQUIREMENTS = ("foo==1.2.2",)\n+REQUIREMENTS = ("foo==1.2.3",)',
    ],
    ["script/gen_requirements_all.py", "-foo==1.2.2\n+foo==1.2.3"],
  ])("accepts pins and versions in %s", (filename, patch) => {
    expect(touches(filename, patch)).toBe(false);
  });

  it.each([
    ["homeassistant/components/foo/sensor.py", "+x = 1"],
    [
      "homeassistant/components/foo/manifest.json",
      '-  "codeowners": ["@a"],\n+  "codeowners": ["@a", "@b"],',
    ],
    [
      "homeassistant/components/foo/manifest.json",
      '-  "quality_scale": "bronze",\n+  "quality_scale": "silver",',
    ],
    [
      "homeassistant/components/foo/manifest.json",
      '-  "loggers": ["foo"],\n+  "loggers": ["foo", "bar"],',
    ],
    ["pyproject.toml", '-  "ignore:deprecated:DeprecationWarning:foo",'],
    ["homeassistant/components/foo/const.py", '+VERSION = "1.2.30"'],
    ["homeassistant/components/foo/manifest.json", undefined],
  ])("rejects other changes in %s", (filename, patch) => {
    expect(touches(filename, patch)).toBe(true);
  });
});

describe("isUpgrade", () => {
  it.each([
    ["1.0.2", "1.0.3", true],
    ["1.9", "1.10", true],
    ["2", "1.99", false],
    ["1.0", "1.0.0", undefined],
    ["1.0.0b1", "1.0.0", undefined],
    [undefined, "1.0.0", undefined],
  ])("from %s to %s: %s", (previous, version, expected) => {
    expect(isUpgrade({ name: "foo", version, previous })).toBe(expected);
  });
});
