import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dispatch } from "../../../src/github/engine/dispatch.js";
import { EventType } from "../../../src/github/engine/event.js";
import type { RegistryConfig } from "../../../src/github/engine/types.js";
import { integrationDomains } from "../../../src/github/helpers/integration-domains.js";
import { domainsFromFiles } from "../../../src/github/manifests/home-assistant-core/helpers/integration-domains.js";
import { MENTION_MARKER, mentionCodeOwners } from "../../../src/github/rules/code-owner-mention.js";
import { setIntegration } from "../../../src/github/rules/set-integration.js";
import {
  BOT_LOGIN,
  createFakeGitHub,
  createMockContext,
  createMockIssueContext,
  mockPRFiles,
  type RuleSummary,
  runRule,
} from "../helpers/mock-context.js";

const domains = integrationDomains(domainsFromFiles);

/** The `code-owners` block args a rule run emitted, if any. */
function codeOwnersBlock(result: RuleSummary | undefined) {
  const update = result?.blocks.find((b) => b.block === "code-owners");
  return update?.block === "code-owners" ? update.args : undefined;
}

/** Both repos with the dashboard enabled, so the mention renders as a block. */
const DASHBOARD: RegistryConfig = {
  repositories: {
    "home-assistant/core": { rules: [], commands: [], dashboard: true },
    "home-assistant/home-assistant.io": { rules: [], commands: [], dashboard: true },
  },
};

const IO_REPOSITORY = {
  full_name: "home-assistant/home-assistant.io",
  name: "home-assistant.io",
  owner: { login: "home-assistant" },
};

const rule = mentionCodeOwners({
  domains,
  pathPattern: (name) => `homeassistant/components/${name}/*`,
});

// PR-derived domains are checked against dev; every directory here is an integration.
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const domain = String(input).match(/components\/([^/]+)\/manifest\.json/)?.[1] ?? "";
      return { ok: true, status: 200, json: async () => ({ domain, name: domain }) } as Response;
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("mention-code-owners", () => {
  it("returns undefined for non-integration labels", async () => {
    const context = createMockIssueContext({
      eventType: EventType.ISSUES_LABELED,
      payload: {
        label: { name: "bugfix" },
      },
    });

    const result = await runRule(rule, context);
    expect(result).toBeUndefined();
  });

  it("assigns code owners and mentions them in the dashboard when integration is found", async () => {
    const github = createFakeGitHub();
    const codeowners = `homeassistant/components/hue/* @balloob @frenck`;

    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(codeowners) },
    });
    github.issues.listComments.mockResolvedValue({ data: [] });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      registry: DASHBOARD,
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: hue" },
        issue: {
          user: { login: "reporter" },
          assignees: [],
          body: "",
          labels: [{ name: "integration: hue" }],
        },
      },
    });

    const result = await runRule(rule, context);
    expect(result?.assignees).toContain("balloob");
    expect(result?.assignees).toContain("frenck");
    expect(result?.comments).toEqual([]);
    expect(codeOwnersBlock(result)).toEqual({
      itemLabel: "issue",
      covered: "hue",
      integrations: [
        {
          mentions: "@balloob, @frenck",
          integration: "hue",
          codeownersLine: "https://github.com/home-assistant/core/blob/HEAD/CODEOWNERS#L1",
        },
      ],
    });
  });

  it("mentions once through the dashboard while the integrations are unchanged", async () => {
    const github = createFakeGitHub();
    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(`homeassistant/components/hue/* @balloob`) },
    });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const registry: RegistryConfig = {
      repositories: { "home-assistant/core": { rules: [rule], commands: [], dashboard: true } },
    };
    // Owners stay unassigned (e.g. no repo access), so only the marker in the
    // dashboard can stop the second mention.
    const labeled = () =>
      createMockIssueContext({
        registry,
        eventType: EventType.ISSUES_LABELED,
        github,
        payload: {
          label: { name: "integration: hue" },
          issue: { assignees: [], labels: [{ name: "integration: hue" }] },
        },
      });

    await dispatch(labeled());
    expect(github.comments).toHaveLength(1);
    expect(github.comments[0].body).toContain("ha-bot-dashboard");
    expect(github.comments[0].body).toContain(MENTION_MARKER);
    expect(github.comments[0].body).toContain("`hue`: @balloob");
    const firstBody = github.comments[0].body;

    await dispatch(labeled());
    expect(github.comments).toHaveLength(1);
    expect(github.comments[0].body).toBe(firstBody);
    expect(github.issues.addAssignees).toHaveBeenCalledTimes(1);
  });

  it("posts one comment listing every integration's owners", async () => {
    const github = createFakeGitHub();
    const codeowners = [
      "homeassistant/components/hue/* @balloob @frenck",
      "homeassistant/components/lifx/* @djelibeybi",
      "homeassistant/components/shelly/* @frenck",
    ].join("\n");

    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(codeowners) },
    });
    github.issues.listComments.mockResolvedValue({ data: [] });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: shelly" },
        issue: {
          user: { login: "reporter" },
          assignees: [],
          body: "",
          labels: [
            { name: "integration: hue" },
            { name: "integration: lifx" },
            { name: "integration: shelly" },
          ],
        },
      },
    });

    const result = await runRule(rule, context);
    expect(result?.comments).toHaveLength(1);
    expect(result?.assignees).toEqual(["balloob", "frenck", "djelibeybi"]);
    expect(result?.comment).toContain(
      "- `hue` ([owners](https://github.com/home-assistant/core/blob/HEAD/CODEOWNERS#L1)): @balloob, @frenck",
    );
    expect(result?.comment).toContain(
      "- `lifx` ([owners](https://github.com/home-assistant/core/blob/HEAD/CODEOWNERS#L2)): @djelibeybi",
    );
    expect(result?.comment).toContain(
      "- `shelly` ([owners](https://github.com/home-assistant/core/blob/HEAD/CODEOWNERS#L3)): @frenck",
    );
    expect(result?.comment).toContain("you are listed as a [code owner](");
  });

  it("does not mention or reassign owners already assigned", async () => {
    const github = createFakeGitHub();
    const codeowners = `homeassistant/components/hue/* @balloob`;

    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(codeowners) },
    });
    github.issues.listComments.mockResolvedValue({ data: [] });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: hue" },
        issue: {
          user: { login: "reporter" },
          assignees: [{ login: "balloob" }],
          body: "",
          labels: [{ name: "integration: hue" }],
        },
      },
    });

    const result = await runRule(rule, context);
    expect(result).toBeUndefined();
  });

  it("rewrites a mention comment that lacks the integrations line", async () => {
    const github = createFakeGitHub();
    const codeowners = `homeassistant/components/hue/* @balloob`;

    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(codeowners) },
    });
    github.issues.listComments.mockResolvedValue({
      data: [
        {
          id: 7,
          user: { login: BOT_LOGIN },
          body: `${MENTION_MARKER}\n\nHey there @someone-else, mind taking a look?`,
        },
      ],
    });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      registry: DASHBOARD,
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: hue" },
        issue: {
          user: { login: "reporter" },
          assignees: [],
          body: "",
          labels: [{ name: "integration: hue" }],
        },
      },
    });

    const result = await runRule(rule, context);
    expect(result?.comment).toBeUndefined();
    expect(result?.assignees).toEqual(["balloob"]);
    expect(result?.effects).toContainEqual({
      type: "updateComment",
      commentId: 7,
      body: expect.stringContaining("<!-- ha-bot-mention-integrations: hue -->"),
    });
    expect(result?.effects).toContainEqual(
      expect.objectContaining({ body: expect.stringContaining("Hey there @balloob,") }),
    );
  });

  describe("integration list changes", () => {
    const codeowners = [
      "homeassistant/components/hue/* @balloob @frenck",
      "homeassistant/components/lifx/* @djelibeybi @frenck @joostlek",
    ].join("\n");
    const registry: RegistryConfig = {
      repositories: { "home-assistant/core": { rules: [rule], commands: [] } },
    };

    function labeledContext(
      github: ReturnType<typeof createFakeGitHub>,
      labels: string[],
      assignees: string[],
      repoRegistry = registry,
    ) {
      return createMockIssueContext({
        eventType: EventType.ISSUES_LABELED,
        github,
        registry: repoRegistry,
        payload: {
          label: { name: labels.at(-1) },
          issue: {
            user: { login: "reporter" },
            assignees: assignees.map((login) => ({ login })),
            body: "",
            labels: labels.map((name) => ({ name })),
          },
        },
      });
    }

    it("edits the mention comment when an integration is added", async () => {
      const github = createFakeGitHub();
      github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
      github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

      await dispatch(labeledContext(github, ["integration: hue"], []));
      expect(github.comments).toHaveLength(1);

      // frenck stays named (already pinged); joostlek is assigned but was never
      // mentioned, so the usual "skip assignees" filter applies.
      await dispatch(
        labeledContext(
          github,
          ["integration: hue", "integration: lifx"],
          ["balloob", "frenck", "joostlek"],
        ),
      );

      expect(github.issues.createComment).toHaveBeenCalledTimes(1);
      expect(github.issues.updateComment).toHaveBeenCalledWith(
        expect.objectContaining({ comment_id: github.comments[0].id }),
      );
      const body = github.comments[0].body;
      expect(body).toContain("<!-- ha-bot-mention-integrations: hue,lifx -->");
      expect(body).toMatch(/^- `hue` .*\): @balloob, @frenck$/m);
      expect(body).toMatch(/^- `lifx` .*\): @djelibeybi, @frenck$/m);
      expect(github.issues.addAssignees).toHaveBeenLastCalledWith(
        expect.objectContaining({ assignees: ["djelibeybi"] }),
      );
    });

    it("edits the dashboard mention when an integration is added", async () => {
      const github = createFakeGitHub();
      github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
      github.teams.listMembersInOrg.mockResolvedValue({ data: [] });
      const dashboard: RegistryConfig = {
        repositories: { "home-assistant/core": { rules: [rule], commands: [], dashboard: true } },
      };

      await dispatch(labeledContext(github, ["integration: hue"], [], dashboard));
      await dispatch(
        labeledContext(
          github,
          ["integration: hue", "integration: lifx"],
          ["balloob", "frenck"],
          dashboard,
        ),
      );

      expect(github.comments).toHaveLength(1);
      const body = github.comments[0].body;
      expect(body).toContain("ha-bot-dashboard");
      expect(body).toContain("<!-- ha-bot-mention-integrations: hue,lifx -->");
      expect(body).toContain("- `hue`: @balloob, @frenck (");
      expect(body).toContain("- `lifx`: @djelibeybi, @frenck, @joostlek (");
      expect(github.issues.addAssignees).toHaveBeenLastCalledWith(
        expect.objectContaining({ assignees: ["djelibeybi", "joostlek"] }),
      );
    });

    it("lists integrations alphabetically", async () => {
      const github = createFakeGitHub();
      github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
      github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

      await dispatch(labeledContext(github, ["integration: lifx", "integration: hue"], []));

      const body = github.comments[0].body;
      expect(body).toContain("<!-- ha-bot-mention-integrations: hue,lifx -->");
      expect(body.indexOf("- `hue`")).toBeLessThan(body.indexOf("- `lifx`"));
    });

    it("leaves the comment alone when the integrations are unchanged", async () => {
      const github = createFakeGitHub();
      github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
      github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

      await dispatch(labeledContext(github, ["integration: hue"], []));
      await dispatch(labeledContext(github, ["integration: hue"], ["balloob", "frenck"]));

      expect(github.issues.createComment).toHaveBeenCalledTimes(1);
      expect(github.issues.updateComment).not.toHaveBeenCalled();
      expect(github.issues.addAssignees).toHaveBeenCalledTimes(1);
    });

    it("follows a swapped integration label", async () => {
      const github = createFakeGitHub();
      github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
      github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

      await dispatch(labeledContext(github, ["integration: hue"], []));
      await dispatch(labeledContext(github, ["integration: lifx"], ["balloob", "frenck"]));

      const body = github.comments[0].body;
      expect(body).toContain("<!-- ha-bot-mention-integrations: lifx -->");
      expect(body).toContain("Hey there @djelibeybi, @frenck, @joostlek, mind taking a look");
      expect(body).not.toContain("hue");
    });
  });

  it("neither mentions nor assigns skipped owners", async () => {
    const github = createFakeGitHub();
    const codeowners = [
      "homeassistant/components/hue/* @home-assistant/core @balloob",
      "homeassistant/components/lifx/* @Home-Assistant/Core",
    ].join("\n");
    github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
    github.issues.listComments.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: hue" },
        issue: { labels: [{ name: "integration: hue" }, { name: "integration: lifx" }] },
      },
    });

    const result = await runRule(
      mentionCodeOwners({
        domains,
        pathPattern: (name) => `homeassistant/components/${name}/*`,
        skipOwners: ["@home-assistant/core"],
      }),
      context,
    );
    expect(result?.assignees).toEqual(["balloob"]);
    expect(result?.comment).toContain("Hey there @balloob, mind");
    expect(result?.comment).not.toContain("@home-assistant/core");
    expect(result?.comment).not.toContain("`lifx`");
  });

  it("still mentions owners when only someone else's comment carries the marker", async () => {
    const github = createFakeGitHub();
    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(`homeassistant/components/hue/* @balloob`) },
    });
    github.issues.listComments.mockResolvedValue({
      data: [{ user: { login: "troll" }, body: MENTION_MARKER }],
    });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      registry: DASHBOARD,
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: hue" },
        issue: { labels: [{ name: "integration: hue" }] },
      },
    });

    const result = await runRule(rule, context);
    expect(codeOwnersBlock(result)?.integrations[0].mentions).toBe("@balloob");
  });

  it("rewrites the legacy bot's mention instead of posting another", async () => {
    const github = createFakeGitHub();
    const codeowners = [
      "homeassistant/components/hue/* @balloob",
      "homeassistant/components/lifx/* @djelibeybi",
    ].join("\n");

    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(codeowners) },
    });
    // Verbatim shape of the legacy CodeOwnersMention comment: template prose
    // only, no marker (the legacy bot never stamped one). Same GitHub App.
    github.issues.listComments.mockResolvedValue({
      data: [
        {
          id: 7,
          user: { login: BOT_LOGIN },
          body:
            "\nHey there @balloob, mind taking a look at this pull request as it has been " +
            "labeled with an integration (`hue`) you are listed as a " +
            "[code owner](https://github.com/home-assistant/core/blob/8b1e4d2/CODEOWNERS#L742) " +
            "for? Thanks!\n\n<details>\n<summary>Code owner commands</summary>\n\n\n" +
            "Code owners of `hue` can trigger bot actions by commenting:\n\n" +
            "- `@home-assistant close` Closes the issue.\n\n</details>\n\n",
        },
      ],
    });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      registry: DASHBOARD,
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: lifx" },
        issue: {
          user: { login: "reporter" },
          assignees: [{ login: "balloob" }],
          body: "",
          labels: [{ name: "integration: hue" }, { name: "integration: lifx" }],
        },
      },
    });

    const result = await runRule(rule, context);
    expect(result?.comment).toBeUndefined();
    expect(result?.assignees).toEqual(["djelibeybi"]);
    const update = result?.effects.find((e) => e.type === "updateComment");
    expect(update).toMatchObject({ commentId: 7 });
    const body = update?.type === "updateComment" ? update.body : "";
    expect(body).toContain("<!-- ha-bot-mention-integrations: hue,lifx -->");
    expect(body).toMatch(/^- `hue` .*\): @balloob$/m);
    expect(body).toMatch(/^- `lifx` .*\): @djelibeybi$/m);
  });

  it("does not mention or assign the PR author", async () => {
    const github = createFakeGitHub();
    const codeowners = `homeassistant/components/hue/* @reporter`;

    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(codeowners) },
    });
    github.issues.listComments.mockResolvedValue({ data: [] });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: hue" },
        issue: {
          user: { login: "reporter" },
          assignees: [],
          body: "",
          labels: [{ name: "integration: hue" }],
        },
      },
    });

    const result = await runRule(rule, context);
    expect(result).toBeUndefined();
  });

  it("raises when CODEOWNERS file is not found", async () => {
    const github = createFakeGitHub();
    github.repos.getContent.mockRejectedValue(
      Object.assign(new Error("Not Found"), { status: 404 }),
    );

    const context = createMockIssueContext({
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: hue" },
        issue: { labels: [{ name: "integration: hue" }] },
      },
    });

    await expect(runRule(rule, context)).rejects.toThrow("No CODEOWNERS file");
  });

  it("returns undefined when integration is not in CODEOWNERS", async () => {
    const github = createFakeGitHub();
    const codeowners = `homeassistant/components/zwave/* @MartinHjelmare`;

    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(codeowners) },
    });

    const context = createMockIssueContext({
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: hue" },
        issue: { labels: [{ name: "integration: hue" }] },
      },
    });

    const result = await runRule(rule, context);
    expect(result).toBeUndefined();
  });

  it("works for PR labeled events too", async () => {
    expect(Object.keys(rule.events)).toContain(EventType.PULL_REQUEST_LABELED);
  });

  it("listens to both issues.labeled and pull_request.labeled", () => {
    expect(Object.keys(rule.events)).toContain(EventType.ISSUES_LABELED);
    expect(Object.keys(rule.events)).toContain(EventType.PULL_REQUEST_LABELED);
  });

  describe("PR creation", () => {
    it("pings owners on pull_request.opened from the PR's own files", async () => {
      const github = createFakeGitHub();
      const codeowners = `homeassistant/components/hue/* @balloob @frenck`;
      github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
      github.issues.listComments.mockResolvedValue({ data: [] });
      github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

      const config: RegistryConfig = {
        repositories: {
          "home-assistant/core": {
            rules: [setIntegration({ domains }), rule],
            commands: [],
            dashboard: true,
          },
        },
      };
      const context = createMockContext({
        registry: config,
        eventType: EventType.PULL_REQUEST_OPENED,
        github,
        payload: {
          pull_request: {
            user: { login: "contributor" },
            assignees: [],
            body: "",
            labels: [],
          },
        },
      });
      mockPRFiles(context, [
        { filename: "homeassistant/components/hue/light.py", status: "modified" },
      ]);

      await dispatch(context);

      expect(github.issues.addLabels).toHaveBeenCalledWith(
        expect.objectContaining({ labels: ["integration: hue"] }),
      );
      expect(github.issues.addAssignees).toHaveBeenCalledWith(
        expect.objectContaining({ assignees: expect.arrayContaining(["balloob", "frenck"]) }),
      );
      // The mention lands in the dashboard, not in a comment of its own.
      expect(github.issues.updateComment).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.stringMatching(/ha-bot-dashboard[\s\S]*`hue`: @balloob, @frenck/),
        }),
      );
      const created = github.issues.createComment.mock.calls.map((c) => c[0].body as string);
      expect(created.some((b) => b.includes("@balloob"))).toBe(false);
    });

    it("mentions but does not assign owners when PR assignment is off", async () => {
      const github = createFakeGitHub();
      const codeowners = `homeassistant/components/hue/* @balloob @frenck`;
      github.repos.getContent.mockResolvedValue({ data: { content: btoa(codeowners) } });
      github.issues.listComments.mockResolvedValue({ data: [] });
      github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

      const context = createMockContext({
        eventType: EventType.PULL_REQUEST_OPENED,
        github,
        payload: {
          pull_request: {
            user: { login: "contributor" },
            assignees: [],
            body: "",
            labels: [{ name: "integration: hue" }],
          },
        },
      });
      mockPRFiles(context, [
        { filename: "homeassistant/components/hue/light.py", status: "modified" },
      ]);

      const noAssign = mentionCodeOwners({
        domains,
        pathPattern: (name) => `homeassistant/components/${name}/*`,
        assignPullRequests: false,
      });
      const result = await runRule(noAssign, context);
      expect(result?.assignees).toBeUndefined();
      expect(result?.comment).toContain("@balloob, @frenck");
    });

    it("does nothing on opened when the PR touches no integration files", async () => {
      const github = createFakeGitHub();
      github.repos.getContent.mockResolvedValue({ data: { content: btoa("") } });

      const config: RegistryConfig = {
        repositories: {
          "home-assistant/core": {
            rules: [setIntegration({ domains }), rule],
            commands: [],
            dashboard: true,
          },
        },
      };
      const context = createMockContext({
        registry: config,
        eventType: EventType.PULL_REQUEST_OPENED,
        github,
        payload: { pull_request: { user: { login: "contributor" }, labels: [] } },
      });
      mockPRFiles(context, [{ filename: "docs/README.md", status: "modified" }]);

      await dispatch(context);

      expect(github.issues.addAssignees).not.toHaveBeenCalled();
      // The greeting dashboard is posted on opened, but without a mention.
      expect(github.comments).toHaveLength(1);
      expect(github.comments[0].body).toContain("ha-bot-dashboard");
      expect(github.comments[0].body).not.toContain(MENTION_MARKER);
      expect(github.comments[0].body).not.toContain("code owners");
    });

    it("subscribes to creation, change, and label events plus on_demand", () => {
      expect(Object.keys(rule.events).sort()).toEqual(
        [
          EventType.PULL_REQUEST_OPENED,
          EventType.PULL_REQUEST_EDITED,
          EventType.PULL_REQUEST_SYNCHRONIZE,
          EventType.ISSUES_OPENED,
          EventType.ISSUES_LABELED,
          EventType.ISSUES_ON_DEMAND,
          EventType.PULL_REQUEST_LABELED,
          EventType.ON_DEMAND,
        ].sort(),
      );
    });
  });

  it("uses custom issueLabel in the mention", async () => {
    const docsRule = mentionCodeOwners({
      domains,
      pathPattern: (name) => `source/_integrations/${name}.markdown`,
      issueLabel: "feedback",
    });

    const github = createFakeGitHub();
    const codeowners = `source/_integrations/hue.markdown @balloob`;

    github.repos.getContent.mockResolvedValue({
      data: { content: btoa(codeowners) },
    });
    github.issues.listComments.mockResolvedValue({ data: [] });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      registry: DASHBOARD,
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: hue" },
        repository: {
          full_name: "home-assistant/home-assistant.io",
          name: "home-assistant.io",
          owner: { login: "home-assistant" },
        },
        issue: {
          user: { login: "reporter" },
          assignees: [],
          body: "",
          labels: [{ name: "integration: hue" }],
        },
      },
    });

    const result = await runRule(docsRule, context);
    expect(codeOwnersBlock(result)?.itemLabel).toBe("feedback");
  });

  it("folds several integrations into one block, leaving out ones with nobody to mention", async () => {
    const github = createFakeGitHub();
    github.repos.getContent.mockResolvedValue({
      data: {
        content: btoa(
          "homeassistant/components/hue/* @balloob\nhomeassistant/components/zha/* @dmulcahey",
        ),
      },
    });
    github.issues.listComments.mockResolvedValue({ data: [] });
    github.teams.listMembersInOrg.mockResolvedValue({ data: [] });

    const context = createMockIssueContext({
      registry: DASHBOARD,
      eventType: EventType.ISSUES_LABELED,
      github,
      payload: {
        label: { name: "integration: zha" },
        issue: {
          user: { login: "reporter" },
          assignees: [{ login: "dmulcahey" }],
          body: "",
          labels: [{ name: "integration: hue" }, { name: "integration: zha" }],
        },
      },
    });

    const result = await runRule(rule, context);
    expect(result?.assignees).toEqual(["balloob"]);
    expect(codeOwnersBlock(result)?.covered).toBe("hue,zha");
    expect(codeOwnersBlock(result)?.integrations).toEqual([
      {
        mentions: "@balloob",
        integration: "hue",
        codeownersLine: "https://github.com/home-assistant/core/blob/HEAD/CODEOWNERS#L1",
      },
    ]);
  });

  describe("separate comment instead of the dashboard block", () => {
    const docsRule = mentionCodeOwners({
      domains,
      pathPattern: (name) => `source/_integrations/${name}.markdown`,
      issueLabel: "feedback",
      commentOn: ["issue"],
    });

    function fakeGitHub() {
      const github = createFakeGitHub();
      github.repos.getContent.mockResolvedValue({
        data: { content: btoa(`source/_integrations/hue.markdown @balloob`) },
      });
      github.issues.listComments.mockResolvedValue({ data: [] });
      github.teams.listMembersInOrg.mockResolvedValue({ data: [] });
      return github;
    }

    it("comments on the target kinds listed in commentOn", async () => {
      const context = createMockIssueContext({
        registry: DASHBOARD,
        eventType: EventType.ISSUES_LABELED,
        github: fakeGitHub(),
        payload: {
          label: { name: "integration: hue" },
          repository: IO_REPOSITORY,
          issue: { assignees: [], labels: [{ name: "integration: hue" }] },
        },
      });

      const result = await runRule(docsRule, context);
      expect(result?.blocks).toEqual([]);
      expect(result?.comments).toHaveLength(1);
      expect(result?.comment).toContain(MENTION_MARKER);
      expect(result?.comment).toContain("Hey there @balloob");
      expect(result?.comment).toContain("this feedback");
    });

    it("keeps the dashboard block on target kinds not in commentOn", async () => {
      const context = createMockContext({
        registry: DASHBOARD,
        eventType: EventType.PULL_REQUEST_LABELED,
        github: fakeGitHub(),
        payload: {
          label: { name: "integration: hue" },
          repository: IO_REPOSITORY,
          pull_request: {
            user: { login: "contributor" },
            assignees: [],
            labels: [{ name: "integration: hue" }],
          },
        },
      });
      mockPRFiles(context, []);

      const result = await runRule(docsRule, context);
      expect(result?.comments).toEqual([]);
      expect(codeOwnersBlock(result)?.integrations[0].mentions).toBe("@balloob");
    });

    it("comments on repos without a dashboard", async () => {
      const context = createMockIssueContext({
        eventType: EventType.ISSUES_LABELED,
        github: fakeGitHub(),
        payload: {
          label: { name: "integration: hue" },
          issue: { assignees: [], labels: [{ name: "integration: hue" }] },
        },
      });

      const result = await runRule(
        mentionCodeOwners({
          domains,
          pathPattern: (name) => `source/_integrations/${name}.markdown`,
        }),
        context,
      );
      expect(result?.blocks).toEqual([]);
      expect(result?.comment).toContain("Hey there @balloob");
    });
  });
});
