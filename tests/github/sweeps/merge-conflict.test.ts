import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mergeConflict } from "../../../src/github/rules/merge-conflict.js";
import { SweepService } from "../../../src/github/sweep.service.js";
import { mergeConflictSweep } from "../../../src/github/sweeps/merge-conflict.js";
import { createFakeGitHub, testEnv } from "../helpers/mock-context.js";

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
          baseRefName: "dev",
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
    (
      await mergeConflictSweep.stale({
        github: { graphql } as never,
        repo,
        releaseBranches: ["rc", "master"],
      })
    ).map((item) => item.number);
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

  it("leaves out a pull request into a release branch, which the rule may sit out", async () => {
    const listing = page([
      [1, "CONFLICTING"],
      [2, "CONFLICTING"],
      [3, "MERGEABLE", "merge-conflict"],
    ]);
    listing.repository.pullRequests.nodes[0].baseRefName = "rc";
    listing.repository.pullRequests.nodes[2].baseRefName = "master";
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

  describe("through the sweep service", () => {
    function setupService(listed: Listed, pullRequest: Record<string, unknown>) {
      const [number, , ...labels] = listed;
      const github = createFakeGitHub({
        pullRequest: {
          number,
          state: "open",
          draft: false,
          locked: false,
          labels: labels.map((name) => ({ name })),
          head: { sha: "abc123" },
          user: { login: "testuser", type: "User" },
          ...pullRequest,
        },
      });
      github.apps.listReposAccessibleToInstallation.mockResolvedValue({
        data: {
          total_count: 1,
          repositories: [
            {
              owner: { login: repo.owner },
              name: repo.name,
              full_name: repo.fullName,
              archived: false,
              disabled: false,
            },
          ],
        },
      });
      github.graphql.mockResolvedValue(page([listed]));
      const registry = {
        repositories: {
          [repo.fullName]: { rules: [mergeConflict], commands: [], dashboard: true },
        },
      };
      const scheduler = { register: vi.fn() };
      const service = new SweepService(testEnv, github.octokit, registry, scheduler as never);
      return { github, service };
    }

    it("labels a pull request that started conflicting", async () => {
      const { github, service } = setupService([1, "CONFLICTING"], { mergeable_state: "dirty" });

      await service.run(mergeConflictSweep);

      expect(github.issues.addLabels).toHaveBeenCalledWith(
        expect.objectContaining({ issue_number: 1, labels: ["merge-conflict"] }),
      );
    });

    it("unlabels a pull request whose conflict went away", async () => {
      const { github, service } = setupService([1, "MERGEABLE", "merge-conflict"], {
        mergeable_state: "clean",
      });

      await service.run(mergeConflictSweep);

      expect(github.issues.removeLabel).toHaveBeenCalledWith(
        expect.objectContaining({ issue_number: 1, name: "merge-conflict" }),
      );
    });

    it("writes nothing when the base moved after the listing", async () => {
      const { github, service } = setupService([1, "MERGEABLE", "merge-conflict"], {
        mergeable_state: "unknown",
      });

      await service.run(mergeConflictSweep);

      const writes = github.requests.filter(
        ({ method, path }) => method !== "GET" && path !== "/graphql",
      );
      expect(writes).toEqual([]);
    });
  });
});
