import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mergeConflict } from "../../../src/github/rules/merge-conflict.js";
import { mergeConflictSweep } from "../../../src/github/sweeps/merge-conflict.js";

type Mergeable = "MERGEABLE" | "CONFLICTING" | "UNKNOWN";
type Listed = [number: number, mergeable: Mergeable, ...labels: string[]];

const repo = { owner: "home-assistant", name: "core", fullName: "home-assistant/core" };

function page(prs: Listed[], endCursor: string | null = null) {
  return {
    repository: {
      pullRequests: {
        pageInfo: { hasNextPage: endCursor !== null, endCursor },
        nodes: prs.map(([number, mergeable, ...labels]) => ({
          number,
          locked: false,
          mergeable,
          labels: { nodes: labels.map((name) => ({ name })) },
        })),
      },
    },
  };
}

function setup(...pages: ReturnType<typeof page>[]) {
  const graphql = vi.fn(async (_query: string, _variables: { cursor: string | null }) => page([]));
  for (const next of pages) graphql.mockResolvedValueOnce(next);
  const stale = async () =>
    (await mergeConflictSweep.stale({ github: { graphql } as never, repo })).map(
      (item) => item.number,
    );
  return { graphql, stale };
}

describe("merge-conflict sweep", () => {
  it("applies where the merge-conflict rule is enabled", () => {
    expect(mergeConflictSweep.rules).toEqual([mergeConflict]);
  });

  it("returns the pull requests whose label disagrees with their mergeability", async () => {
    const { stale } = setup(
      page([
        [1, "MERGEABLE", "bugfix"],
        [2, "CONFLICTING", "bugfix"],
        [3, "CONFLICTING", "bugfix", "merge-conflict"],
        [4, "MERGEABLE", "merge-conflict"],
      ]),
    );

    expect(await stale()).toEqual([2, 4]);
  });

  it("leaves out a locked pull request, which an evaluation would skip", async () => {
    const listing = page([
      [1, "CONFLICTING"],
      [2, "CONFLICTING"],
    ]);
    listing.repository.pullRequests.nodes[0].locked = true;
    const { stale } = setup(listing);

    expect(await stale()).toEqual([2]);
  });

  it("leaves out a pull request the stale bot is about to close", async () => {
    const { stale } = setup(
      page([
        [1, "CONFLICTING", "stale"],
        [2, "MERGEABLE", "stale", "merge-conflict"],
        [3, "CONFLICTING"],
      ]),
    );

    expect(await stale()).toEqual([3]);
  });

  it("reads every page of the listing", async () => {
    const { graphql, stale } = setup(
      page([[1, "CONFLICTING"]], "next"),
      page([[2, "CONFLICTING"]]),
    );

    expect(await stale()).toEqual([1, 2]);
    expect(graphql.mock.calls.map(([, variables]) => variables)).toEqual([
      { owner: "home-assistant", repo: "core", cursor: null },
      { owner: "home-assistant", repo: "core", cursor: "next" },
    ]);
  });

  describe("while GitHub is still computing", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("lists again after giving GitHub time to settle", async () => {
      const { graphql, stale } = setup(
        page([
          [1, "UNKNOWN"],
          [2, "UNKNOWN", "merge-conflict"],
          [3, "UNKNOWN"],
        ]),
        page([
          [1, "CONFLICTING"],
          [2, "UNKNOWN", "merge-conflict"],
          [3, "MERGEABLE"],
        ]),
      );

      const result = stale();
      await vi.advanceTimersByTimeAsync(59_000);
      expect(graphql).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1_000);

      // #2 is still unknown: left for the next run.
      expect(await result).toEqual([1]);
      expect(graphql).toHaveBeenCalledTimes(2);
    });
  });
});
