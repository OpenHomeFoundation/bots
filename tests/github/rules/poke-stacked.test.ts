import { describe, expect, it } from "vitest";
import { EventType } from "../../../src/github/engine/event.js";
import { pokeStacked as pokeStackedFactory } from "../../../src/github/rules/poke-stacked.js";
import { createFakeGitHub, createMockContext, runRule } from "../helpers/mock-context.js";

const pokeStacked = pokeStackedFactory({ base: "dev" });

type OpenPullRequest = { number: number; head: string; base: string };

const CORE = { full_name: "home-assistant/core" };
const FORK = { full_name: "contributor/core" };

function contextFrom(
  head: string,
  openPullRequests: OpenPullRequest[],
  options: { eventType?: EventType; headRepo?: typeof CORE; changes?: object } = {},
) {
  return createMockContext({
    eventType: options.eventType ?? EventType.PULL_REQUEST_CLOSED,
    github: createFakeGitHub({ openPullRequests }),
    payload: {
      changes: options.changes,
      pull_request: {
        head: { sha: "abc123", ref: head, repo: options.headRepo ?? CORE },
        base: { ref: "dev", repo: CORE },
      },
    },
  });
}

const poke = (number: number) => ({
  type: "evaluate",
  target: { owner: "home-assistant", repo: "core", number },
});

describe("poke-stacked", () => {
  it("pokes the PRs that target this PR's branch", async () => {
    const context = contextFrom("feature-a", [
      { number: 11, head: "feature-b", base: "feature-a" },
      { number: 12, head: "unrelated", base: "dev" },
    ]);

    expect((await runRule(pokeStacked, context))?.effects).toEqual([poke(11)]);
  });

  it("pokes the whole stack above, not only the PR directly on top", async () => {
    const context = contextFrom("feature-a", [
      { number: 11, head: "feature-b", base: "feature-a" },
      { number: 12, head: "feature-c", base: "feature-b" },
    ]);

    expect((await runRule(pokeStacked, context))?.effects).toEqual([poke(11), poke(12)]);
  });

  it("pokes nothing for a PR from a fork, whose branch no PR can target", async () => {
    const context = contextFrom(
      "feature-a",
      [{ number: 11, head: "feature-b", base: "feature-a" }],
      { headRepo: FORK },
    );

    expect((await runRule(pokeStacked, context))?.effects).toEqual([]);
  });

  it("pokes nothing for a PR from the base branch", async () => {
    const context = contextFrom("dev", [{ number: 11, head: "feature-a", base: "dev" }]);

    expect((await runRule(pokeStacked, context))?.effects).toEqual([]);
  });

  it("does not follow a stacked PR whose head is the base branch", async () => {
    const context = contextFrom("feature-a", [
      { number: 11, head: "dev", base: "feature-a" },
      { number: 12, head: "feature-b", base: "dev" },
    ]);

    expect((await runRule(pokeStacked, context))?.effects).toEqual([poke(11)]);
  });

  it("stops when open PRs target each other", async () => {
    const context = contextFrom("feature-a", [
      { number: 11, head: "feature-b", base: "feature-a" },
      { number: 12, head: "feature-a", base: "feature-b" },
    ]);

    expect((await runRule(pokeStacked, context))?.effects).toEqual([poke(11), poke(12)]);
  });

  it("pokes on an edit that retargets the PR", async () => {
    const context = contextFrom(
      "feature-a",
      [{ number: 11, head: "feature-b", base: "feature-a" }],
      {
        eventType: EventType.PULL_REQUEST_EDITED,
        changes: { base: { ref: { from: "rc" }, sha: { from: "def456" } } },
      },
    );

    expect((await runRule(pokeStacked, context))?.effects).toEqual([poke(11)]);
  });

  it("ignores an edit that leaves the target alone", async () => {
    const context = contextFrom(
      "feature-a",
      [{ number: 11, head: "feature-b", base: "feature-a" }],
      { eventType: EventType.PULL_REQUEST_EDITED, changes: { body: { from: "before" } } },
    );

    expect((await runRule(pokeStacked, context))?.effects).toEqual([]);
  });
});
