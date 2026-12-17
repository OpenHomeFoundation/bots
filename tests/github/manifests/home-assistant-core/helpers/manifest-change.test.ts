import { describe, expect, it } from "vitest";
import { changedKeys } from "../../../../../src/github/manifests/home-assistant-core/helpers/manifest-change.js";

const keys = (patch: string) => [...changedKeys(patch).keys].sort();

describe("changedKeys", () => {
  it("reads a changed tier and the one it replaces", () => {
    expect(changedKeys('-  "quality_scale": "silver",\n+  "quality_scale": "gold",')).toEqual({
      keys: new Set(["quality_scale"]),
      tier: "gold",
      previous: "silver",
    });
  });

  it("ignores the comma a new last key adds", () => {
    expect(
      keys(
        '-  "requirements": ["foo==1"]\n+  "requirements": ["foo==1"],\n+  "quality_scale": "bronze"',
      ),
    ).toEqual(["quality_scale"]);
  });

  it("places lines inside a list under its key", () => {
    expect(keys('   "codeowners": [\n-    "@a"\n+    "@a",\n+    "@b"\n   ],')).toEqual([
      "codeowners",
    ]);
  });

  it("places nested keys under the top-level key", () => {
    expect(
      keys(
        '   "zeroconf": [\n     {\n-      "type": "_a._tcp.local."\n+      "type": "_b._tcp.local."',
      ),
    ).toEqual(["zeroconf"]);
  });

  it("can't place a changed line before any key in its hunk", () => {
    expect(keys('@@ -10,3 +10,4 @@\n     "@a",\n+    "@b",\n   ],')).toEqual(["?"]);
  });

  it("reports several keys", () => {
    expect(
      keys('-  "name": "A",\n+  "name": "B",\n-  "codeowners": ["@a"],\n+  "codeowners": ["@b"],'),
    ).toEqual(["codeowners", "name"]);
  });
});
