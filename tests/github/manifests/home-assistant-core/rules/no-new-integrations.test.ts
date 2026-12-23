import { describe, expect, it } from "vitest";
import { EventType } from "../../../../../src/github/engine/event.js";
import { noNewIntegrations } from "../../../../../src/github/manifests/home-assistant-core/rules/no-new-integrations.js";
import {
  createFakeGitHub,
  createMockContext,
  mockPRFiles,
  runRule,
} from "../../../helpers/mock-context.js";

function makeFile(filename: string, status = "added", patch?: string) {
  return {
    filename,
    status,
    ...(patch === undefined ? {} : { patch }),
    additions: 10,
    deletions: 0,
    changes: 10,
    sha: "abc",
    blob_url: "",
    raw_url: "",
    contents_url: "",
  };
}

const NEW_INTEGRATION = [
  makeFile("homeassistant/components/mydevice/__init__.py"),
  makeFile("homeassistant/components/mydevice/manifest.json"),
  makeFile("homeassistant/components/mydevice/sensor.py"),
];

const VIRTUAL_INTEGRATION = makeFile(
  "homeassistant/components/mybrand/manifest.json",
  "added",
  `@@ -0,0 +1 @@\n+${JSON.stringify({
    domain: "mybrand",
    name: "My Brand",
    integration_type: "virtual",
    supported_by: "hue",
  })}`,
);

const closes = { type: "setState", state: "closed" };

interface Options {
  eventType?: EventType;
  files?: ReturnType<typeof makeFile>[];
  labels?: string[];
  /** The label a labeled/unlabeled event is about. */
  label?: string;
  /** The author is a member of the organization. */
  member?: boolean;
}

function run(options: Options = {}) {
  const github = createFakeGitHub();
  if (options.member) github.orgs.checkMembershipForUser.mockResolvedValue({ status: 204 });
  const context = createMockContext({
    eventType: options.eventType ?? EventType.PULL_REQUEST_OPENED,
    github,
    payload: {
      ...(options.label ? { label: { name: options.label } } : {}),
      pull_request: {
        labels: (options.labels ?? []).map((name) => ({ name })),
      },
    },
  });
  mockPRFiles(context, options.files ?? NEW_INTEGRATION);
  return runRule(noNewIntegrations, context);
}

describe("no-new-integrations", () => {
  it("fails a PR that adds an integration, explains why and closes it", async () => {
    const result = await run();

    expect(result?.section).toMatchObject({ id: "no-new-integrations", status: "fail" });
    expect(result?.section?.message).toContain("`mydevice`");
    expect(result?.section?.message).toContain("`curated`");
    expect(result?.effects).toEqual([
      {
        type: "commentOnce",
        marker: "<!-- no-new-integrations -->",
        body: expect.stringMatching(/adds `mydevice`, so we are closing it.*Marketplace/s),
      },
      closes,
    ]);
  });

  it("skips a PR that only adds a virtual integration", async () => {
    const result = await run({ files: [VIRTUAL_INTEGRATION] });

    expect(result?.section?.status).toBe("skip");
    expect(result?.effects).toEqual([]);
  });

  it("closes a PR that adds a regular integration next to a virtual one", async () => {
    const result = await run({ files: [...NEW_INTEGRATION, VIRTUAL_INTEGRATION] });

    expect(result?.section?.message).toContain("`mydevice`");
    expect(result?.section?.message).not.toContain("`mybrand`");
    expect(result?.effects).toContainEqual(closes);
  });

  it("passes a PR a maintainer marked as curated", async () => {
    const result = await run({ labels: ["curated"] });

    expect(result?.section?.status).toBe("pass");
    expect(result?.effects).toEqual([]);
  });

  it("only warns a member and asks for the label", async () => {
    const result = await run({ member: true });

    expect(result?.section).toMatchObject({ id: "no-new-integrations", status: "warn" });
    expect(result?.section?.message).toContain("`mydevice`");
    expect(result?.section?.message).toContain("please add the `curated` label");
    expect(result?.effects).toEqual([]);
  });

  it("passes a member's PR once it has the label", async () => {
    const result = await run({ member: true, labels: ["curated"] });

    expect(result?.section?.status).toBe("pass");
  });

  it("closes a PR again when it is reopened without the label", async () => {
    const result = await run({ eventType: EventType.PULL_REQUEST_REOPENED });

    expect(result?.effects).toContainEqual(closes);
  });

  it("closes a PR that loses the label", async () => {
    const result = await run({ eventType: EventType.PULL_REQUEST_UNLABELED, label: "curated" });

    expect(result?.effects).toContainEqual(closes);
  });

  it("ignores other label changes", async () => {
    const result = await run({ eventType: EventType.PULL_REQUEST_LABELED, label: "cla-signed" });

    expect(result).toBeUndefined();
  });

  it("skips a PR to an existing integration", async () => {
    const result = await run({
      files: [
        makeFile("homeassistant/components/hue/sensor.py"),
        makeFile("homeassistant/components/hue/__init__.py", "modified"),
      ],
    });

    expect(result?.section?.status).toBe("skip");
    expect(result?.effects).toEqual([]);
  });

  it("can only be waived by members", () => {
    expect(noNewIntegrations.statusSections).toEqual([
      { id: "no-new-integrations", title: "No new integrations", waivableBy: "member" },
    ]);
  });
});
