import { describe, expect, it } from "vitest";
import { EventType } from "../../../../../src/github/engine/event.js";
import { manifestChangeCheck } from "../../../../../src/github/manifests/home-assistant-core/rules/manifest-change.js";
import { createMockContext, mockPRFiles, runRule } from "../../../helpers/mock-context.js";

const HASSFEST_LIST = "script/hassfest/quality_scale.py";
const TIER_PATCH = '-  "quality_scale": "silver",\n+  "quality_scale": "gold",';
const FIRST_TIER_PATCH =
  '-  "requirements": ["iometer==1"]\n+  "requirements": ["iometer==1"],\n+  "quality_scale": "gold"';
const OWNERS_PATCH = '-  "codeowners": ["@a"],\n+  "codeowners": ["@a", "@b"],';

function makeFile(filename: string, patch = "+x = 1", status = "modified") {
  return { filename, status, additions: 1, deletions: 1, changes: 2, patch };
}

function component(path: string, patch = "+x = 1", status = "modified", domain = "iometer") {
  return makeFile(`homeassistant/components/${domain}/${path}`, patch, status);
}

async function run(files: Record<string, unknown>[]) {
  const context = createMockContext({
    eventType: EventType.PULL_REQUEST_SYNCHRONIZE,
    payload: { pull_request: { title: "Some title", base: { ref: "dev" } } },
  });
  mockPRFiles(context, files);
  const result = await runRule(manifestChangeCheck, context);
  expect(result?.effects).toEqual([]);
  return result?.section;
}

const TIER_FAIL =
  "Change only the quality scale tier in this PR, and move the other changes to a separate PR.";

describe("manifest-change", () => {
  it.each([
    ["no manifest change", [component("sensor.py")]],
    [
      "another manifest change",
      [
        component(
          "manifest.json",
          '-  "iot_class": "cloud_polling",\n+  "iot_class": "local_polling",',
        ),
      ],
    ],
    ["a new integration", [component("manifest.json", FIRST_TIER_PATCH, "added")]],
    ["rule changes only", [component("quality_scale.yaml")]],
    ["a code owner change", [component("manifest.json", OWNERS_PATCH), makeFile("CODEOWNERS")]],
  ])("skips %s", async (_name, files) => {
    expect(await run(files)).toMatchObject({ id: "manifest-change", status: "skip" });
  });

  it.each([
    ["a changed tier", [component("manifest.json", TIER_PATCH)]],
    ["a first tier", [component("manifest.json", FIRST_TIER_PATCH)]],
    [
      "a first tier with the hassfest list",
      [component("manifest.json", FIRST_TIER_PATCH), makeFile(HASSFEST_LIST)],
    ],
  ])("passes %s", async (_name, files) => {
    expect(await run(files)).toMatchObject({ title: "Manifest", status: "pass" });
  });

  it.each([
    ["rule changes", [component("manifest.json", TIER_PATCH), component("quality_scale.yaml")]],
    [
      "a first tier and a new rules file",
      [
        component("manifest.json", FIRST_TIER_PATCH),
        component("quality_scale.yaml", "+rules:", "added"),
        makeFile(HASSFEST_LIST),
      ],
    ],
    [
      "other manifest changes",
      [component("manifest.json", `${TIER_PATCH}\n-  "iot_class": "a",\n+  "iot_class": "b",`)],
    ],
    ["a code owner change", [component("manifest.json", `${OWNERS_PATCH}\n${TIER_PATCH}`)]],
    ["the hassfest list", [component("manifest.json", TIER_PATCH), makeFile(HASSFEST_LIST)]],
    ["CODEOWNERS", [component("manifest.json", TIER_PATCH), makeFile("CODEOWNERS")]],
    ["code", [component("manifest.json", TIER_PATCH), component("sensor.py")]],
    [
      "another integration's tier",
      [
        component("manifest.json", TIER_PATCH),
        component("manifest.json", TIER_PATCH, "modified", "other"),
      ],
    ],
  ])("fails a tier change with %s", async (_name, files) => {
    expect(await run(files)).toMatchObject({ status: "fail", message: TIER_FAIL });
  });
});
