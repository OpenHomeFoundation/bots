import { describe, expect, it } from "vitest";
import { manifestChange } from "../../../../../src/github/manifests/home-assistant-core/helpers/quality-scale-title.js";

describe("manifestChange", () => {
  it("reads a changed tier", () => {
    expect(manifestChange('-  "quality_scale": "silver",\n+  "quality_scale": "gold",')).toEqual({
      tier: "gold",
      previous: "silver",
      other: false,
    });
  });

  it("ignores the comma a new last key adds", () => {
    expect(
      manifestChange(
        '-  "requirements": ["foo==1"]\n+  "requirements": ["foo==1"],\n+  "quality_scale": "bronze"',
      ),
    ).toEqual({ tier: "bronze", other: false });
  });

  it("reports other changes", () => {
    expect(
      manifestChange(
        '+  "quality_scale": "gold",\n-  "codeowners": ["@a"],\n+  "codeowners": ["@a", "@b"],',
      ),
    ).toEqual({ tier: "gold", other: true });
  });

  it("has no tier when it is removed or untouched", () => {
    expect(manifestChange('-  "quality_scale": "gold"')).toEqual({
      tier: undefined,
      previous: "gold",
      other: false,
    });
    expect(manifestChange('-  "name": "A"\n+  "name": "B"')).toEqual({
      tier: undefined,
      other: true,
    });
  });
});
