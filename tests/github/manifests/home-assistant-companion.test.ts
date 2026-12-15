import { describe, expect, it } from "vitest";
import { EventType } from "../../../src/github/engine/event.js";
import type { Rule } from "../../../src/github/engine/types.js";
import { registryConfig } from "../../../src/github/manifests/index.js";
import { createMockContext, runRule } from "../helpers/mock-context.js";

const names = (items: readonly { name: string }[]) => items.map((item) => item.name);

describe("home-assistant/companion.home-assistant", () => {
  const config = registryConfig.repositories["home-assistant/companion.home-assistant"];

  it("runs a dashboard and the rules for PRs that belong together", () => {
    expect(config.dashboard).toBe(true);
    expect(names(config.rules)).toEqual(
      expect.arrayContaining(["belongs-together", "poke-linked", "follow-parent"]),
    );
    expect(names(config.commands)).toEqual(["update", "ignore", "unignore"]);
  });

  it("surfaces merge conflicts", () => {
    expect(names(config.rules)).toContain("merge-conflict");
  });

  it("holds PRs that wait for an app release", async () => {
    const blockingLabels = config.rules.find((rule) => rule.name === "blocking-labels") as Rule;
    const run = (labels: string[]) =>
      runRule(
        blockingLabels,
        createMockContext({
          eventType: EventType.PULL_REQUEST_SYNCHRONIZE,
          payload: { pull_request: { labels: labels.map((name) => ({ name })) } },
        }),
      );

    expect((await run(["waiting for release"]))?.section).toMatchObject({
      id: "blocking-label-waiting-for-release",
      status: "pending",
    });
    expect((await run([]))?.section?.status).toBe("skip");
  });
});
