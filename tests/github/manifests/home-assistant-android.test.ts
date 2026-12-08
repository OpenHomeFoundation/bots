import { describe, expect, it } from "vitest";
import { EventType } from "../../../src/github/engine/event.js";
import type { Rule } from "../../../src/github/engine/types.js";
import { registryConfig } from "../../../src/github/manifests/index.js";
import { createMockContext, runRule } from "../helpers/mock-context.js";

const names = (items: readonly { name: string }[]) => items.map((item) => item.name);

describe("home-assistant/android", () => {
  const config = registryConfig.repositories["home-assistant/android"];

  it("runs a dashboard and the rules for PRs that belong together", () => {
    expect(config.dashboard).toBe(true);
    expect(names(config.rules)).toEqual(
      expect.arrayContaining(["belongs-together", "poke-linked", "follow-parent"]),
    );
    expect(names(config.commands)).toEqual(["update", "ignore", "unignore"]);
  });

  it("requires PRs to target main, and follows stacked PRs", async () => {
    const mergeTarget = config.rules.find((rule) => rule.name === "merge-target") as Rule;
    const run = (ref: string) =>
      runRule(
        mergeTarget,
        createMockContext({
          eventType: EventType.PULL_REQUEST_OPENED,
          payload: { pull_request: { base: { ref } } },
        }),
      );

    expect((await run("main"))?.section?.status).toBe("pass");
    expect((await run("some-branch"))?.section?.status).toBe("fail");
    expect(names(config.rules)).toContain("poke-stacked");
  });

  it("holds PRs that wait for the next stable release", async () => {
    const blockingLabels = config.rules.find((rule) => rule.name === "blocking-labels") as Rule;
    const run = (labels: string[]) =>
      runRule(
        blockingLabels,
        createMockContext({
          eventType: EventType.PULL_REQUEST_SYNCHRONIZE,
          payload: { pull_request: { labels: labels.map((name) => ({ name })) } },
        }),
      );

    expect((await run(["wait next stable release"]))?.section).toMatchObject({
      id: "blocking-label-wait-next-stable-release",
      status: "pending",
    });
    expect((await run([]))?.section?.status).toBe("skip");
  });
});
