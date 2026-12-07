import { beforeEach, describe, expect, it } from "vitest";
import {
  createOrgReads,
  expandTeamRefs,
  isOrgMember,
  readTeamMembers,
} from "../../../../src/github/engine/model/org-membership.js";
import { expectLoggedErrors } from "../../../helpers/log-guard.js";
import { createFakeGitHub } from "../../helpers/mock-context.js";

describe("expandTeamRefs", () => {
  it("expands team refs to member logins and passes users through", async () => {
    const github = createFakeGitHub();
    github.teams.listMembersInOrg.mockResolvedValue({
      data: [{ login: "Alice" }, { login: "bob" }],
    });

    const expanded = await expandTeamRefs(
      github.octokit,
      "home-assistant",
      ["@balloob", "@home-assistant/core-team"],
      createOrgReads(),
    );

    expect(expanded).toEqual(["balloob", "alice", "bob"]);
    expect(github.teams.listMembersInOrg).toHaveBeenCalledWith({
      org: "home-assistant",
      team_slug: "core-team",
      per_page: 100,
    });
  });

  it("caches team membership per slug", async () => {
    const github = createFakeGitHub();
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });
    const reads = createOrgReads();

    await expandTeamRefs(github.octokit, "home-assistant", ["@home-assistant/core-team"], reads);
    await readTeamMembers(github.octokit, "home-assistant", "core-team", reads);

    expect(github.teams.listMembersInOrg).toHaveBeenCalledTimes(1);
  });
});

describe("isOrgMember", () => {
  // Every case drives a failed lookup, which warns.
  beforeEach(expectLoggedErrors);

  const ask = (github: ReturnType<typeof createFakeGitHub>, login: string) =>
    isOrgMember(github.octokit, "home-assistant", login, createOrgReads());

  it("answers what GitHub said last when the lookup fails", async () => {
    const github = createFakeGitHub({ members: ["frenck"] });
    expect(await ask(github, "frenck")).toBe(true);

    github.orgs.checkMembershipForUser.mockRejectedValue({ status: 503 });

    expect(await ask(github, "Frenck")).toBe(true);
  });

  it("is false when the lookup fails and GitHub never answered", async () => {
    const github = createFakeGitHub({ members: ["frenck"] });
    github.orgs.checkMembershipForUser.mockRejectedValue({ status: 503 });

    expect(await ask(github, "frenck")).toBe(false);
  });

  it("forgets a member GitHub no longer confirms", async () => {
    const github = createFakeGitHub({ members: ["frenck"] });
    expect(await ask(github, "frenck")).toBe(true);

    github.orgs.checkMembershipForUser.mockRejectedValueOnce({ status: 404 });
    expect(await ask(github, "frenck")).toBe(false);

    github.orgs.checkMembershipForUser.mockRejectedValue({ status: 503 });
    expect(await ask(github, "frenck")).toBe(false);
  });

  it("asks again within a dispatch after a failed lookup", async () => {
    const github = createFakeGitHub({ members: ["frenck"] });
    const reads = createOrgReads();
    github.orgs.checkMembershipForUser.mockRejectedValueOnce({ status: 503 });

    expect(await isOrgMember(github.octokit, "home-assistant", "frenck", reads)).toBe(false);
    expect(await isOrgMember(github.octokit, "home-assistant", "frenck", reads)).toBe(true);
  });
});
