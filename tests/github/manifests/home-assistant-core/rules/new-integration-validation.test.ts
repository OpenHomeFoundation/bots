import { describe, expect, it } from "vitest";
import { dispatch } from "../../../../../src/github/engine/dispatch.js";
import { EventType } from "../../../../../src/github/engine/event.js";
import type { RegistryConfig } from "../../../../../src/github/engine/types.js";
import { fileShape } from "../../../../../src/github/manifests/home-assistant-core/rules/file-shape.js";
import { newIntegrationValidation } from "../../../../../src/github/manifests/home-assistant-core/rules/new-integration-validation.js";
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

describe("new-integration-validation", () => {
  it("skips when PR has no new-integration label", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        label: { name: "bugfix" },
        pull_request: { head: { sha: "abc123" }, labels: [{ name: "bugfix" }] },
      },
    });

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section).toMatchObject({
      id: "new-integration-validation",
      status: "skip",
    });
  });

  it("passes when new-integration PR has a single platform", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        label: { name: "new-integration" },
        pull_request: { head: { sha: "abc123" }, labels: [{ name: "new-integration" }] },
      },
    });
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/mydevice/config_flow.py"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section).toMatchObject({
      id: "new-integration-validation",
      status: "pass",
    });
  });

  it("fails when multiple platforms added", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        label: { name: "new-integration" },
        pull_request: { head: { sha: "abc123" }, labels: [{ name: "new-integration" }] },
      },
    });
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/mydevice/light.py"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toMatch(
      /^A new integration starts with a single platform, but this PR adds `light` and `sensor`\./,
    );
  });

  it("fails when multiple integrations are added, virtual ones included", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/manifest.json"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/mybrand/__init__.py"),
      makeFile("homeassistant/components/mybrand/manifest.json"),
      makeFile("homeassistant/components/other/__init__.py"),
      makeFile("homeassistant/components/other/sensor.py"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toMatch(
      /^A PR should only add a single new integration, but this PR adds `mybrand`, `mydevice`, and `other`\./,
    );
    expect(result?.section?.message).not.toContain("single platform");
  });

  it("counts virtual integrations that only add a manifest", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: { pull_request: { head: { sha: "abc123" }, labels: [] } },
    });
    mockPRFiles(context, [
      makeFile("homeassistant/components/brand_a/manifest.json"),
      makeFile("homeassistant/components/brand_b/manifest.json"),
      makeFile("homeassistant/components/hue/manifest.json", "modified"),
      makeFile("tests/components/hue/fixtures/manifest.json"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("this PR adds `brand_a` and `brand_b`.");
  });

  it("does not count a subpackage added to an existing integration", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/knx/storage/migration/__init__.py"),
      makeFile("homeassistant/components/knx/light.py", "modified"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    // Fails only for touching knx at all, not for adding two integrations.
    expect(result?.section?.message).not.toContain("single new integration");
    expect(result?.section?.message).toContain("Revert the changes to");
  });

  it("ignores platforms and diagnostics of existing integrations the PR touches", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/device_type/__init__.py"),
      makeFile("homeassistant/components/kitchen_sink/sensor.py", "modified"),
      makeFile("homeassistant/components/kitchen_sink/switch.py", "modified"),
      makeFile("homeassistant/components/kitchen_sink/diagnostics.py", "modified"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    // Only the changes outside the new integration are reported, not their content.
    const message = result?.section?.message ?? "";
    expect(message).toContain("`homeassistant/components/kitchen_sink/diagnostics.py`");
    expect(message).not.toContain("single platform");
    expect(message).not.toContain("Remove `diagnostics.py`");
  });

  it("fails when diagnostics are included", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        label: { name: "new-integration" },
        pull_request: { head: { sha: "abc123" }, labels: [{ name: "new-integration" }] },
      },
    });
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/mydevice/diagnostics.py"),
      makeFile("tests/components/mydevice/test_diagnostics.py"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("diagnostics.py");
    expect(result?.section?.message).not.toContain("single platform");
  });

  it("does not flag diagnostics on PRs that don't add a new integration", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: { head: { sha: "abc123" }, labels: [{ name: "new-feature" }] },
      },
    });
    mockPRFiles(context, [makeFile("homeassistant/components/mydevice/diagnostics.py")]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section).toMatchObject({ id: "new-integration-validation", status: "skip" });
  });

  function newIntegrationContext() {
    return createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        label: { name: "new-integration" },
        pull_request: { head: { sha: "abc123" }, labels: [{ name: "new-integration" }] },
      },
    });
  }

  const MIGRATE_ENTRY_INIT = [
    "async def async_setup_entry(hass, entry):",
    "    return True",
    "",
    "",
    "async def async_migrate_entry(hass, entry):",
    "    return True",
  ].join("\n");

  function patchOf(content: string): string {
    return `@@ -0,0 +1,${content.split("\n").length} @@\n${content
      .split("\n")
      .map((line) => `+${line}`)
      .join("\n")}`;
  }

  it("fails when the new integration defines async_migrate_entry", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      {
        ...makeFile("homeassistant/components/mydevice/__init__.py"),
        patch: patchOf(MIGRATE_ENTRY_INIT),
      },
      makeFile("homeassistant/components/mydevice/sensor.py"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("async_migrate_entry");
  });

  it("reads __init__.py at the head commit when the patch is omitted", async () => {
    const github = createFakeGitHub({
      contents: { "homeassistant/components/mydevice/__init__.py": MIGRATE_ENTRY_INIT },
    });
    const context = createMockContext({
      github,
      eventType: EventType.ON_DEMAND,
      payload: {
        label: { name: "new-integration" },
        pull_request: { head: { sha: "abc123" }, labels: [{ name: "new-integration" }] },
      },
    });
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("async_migrate_entry");
  });

  it("passes when the new integration has no async_migrate_entry", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      {
        ...makeFile("homeassistant/components/mydevice/__init__.py"),
        patch: patchOf("async def async_setup_entry(hass, entry):\n    return True"),
      },
      makeFile("homeassistant/components/mydevice/sensor.py"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("pass");
  });

  it("ignores async_migrate_entry in existing integrations the PR touches", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      {
        ...makeFile("homeassistant/components/other/__init__.py", "modified"),
        patch: patchOf(MIGRATE_ENTRY_INIT),
      },
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.message).not.toContain("async_migrate_entry");
  });

  it("fails when actions are added alongside a platform", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/mydevice/services.py"),
      {
        ...makeFile("homeassistant/components/mydevice/services.yaml"),
        patch: "@@ -0,0 +1,2 @@\n+reboot:\n+  fields:",
      },
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("`mydevice.reboot`");
    expect(result?.section?.message).not.toContain("single platform");
  });

  it("passes an action-only new integration", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/services.py"),
      {
        ...makeFile("homeassistant/components/mydevice/services.yaml"),
        patch: "@@ -0,0 +1,2 @@\n+reboot:\n+  fields:",
      },
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section).toMatchObject({ id: "new-integration-validation", status: "pass" });
  });

  it("ignores actions and platforms from existing integrations", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/services.yaml", "added", "+reboot:\n+  fields:"),
      makeFile("homeassistant/components/other/sensor.py", "modified"),
      makeFile("homeassistant/components/other/services.yaml", "modified", "+restart:\n+  fields:"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    const message = result?.section?.message ?? "";
    expect(message).toContain("`homeassistant/components/other/services.yaml`");
    expect(message).not.toContain("Remove the actions");
  });

  it("reports both actions and deferred flows", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/mydevice/services.yaml", "added", "+reboot:\n+  fields:"),
      makeFile(
        "homeassistant/components/mydevice/config_flow.py",
        "added",
        "+    async def async_step_reauth(self, entry_data):\n+        pass",
      ),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("`mydevice.reboot`");
    expect(result?.section?.message).toContain("`reauth` flow");
  });

  it("fails when files outside the new integration are changed", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("tests/components/mydevice/test_sensor.py"),
      makeFile(".github/copilot-instructions.md", "modified"),
      makeFile("AGENTS.md", "modified"),
      makeFile(".pre-commit-config.yaml", "modified"),
      makeFile("homeassistant/const.py", "modified"),
      makeFile("homeassistant/components/other/sensor.py", "modified"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    const message = result?.section?.message ?? "";
    for (const path of [
      ".github/copilot-instructions.md",
      "AGENTS.md",
      ".pre-commit-config.yaml",
      "homeassistant/const.py",
      "homeassistant/components/other/sensor.py",
    ]) {
      expect(message).toContain(`\`${path}\``);
    }
    expect(message).not.toContain("mydevice");
  });

  it("allows the generated and required files a new integration changes", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("tests/components/mydevice/__init__.py"),
      makeFile("homeassistant/generated/integrations.json", "modified"),
      makeFile("homeassistant/generated/config_flows.py", "modified"),
      makeFile("homeassistant/brands/acme.json", "modified"),
      makeFile("CODEOWNERS", "modified"),
      makeFile("requirements_all.txt", "modified"),
      makeFile("requirements_test_all.txt", "modified"),
      makeFile(".strict-typing", "modified"),
      makeFile("mypy.ini", "modified"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section).toMatchObject({ id: "new-integration-validation", status: "pass" });
  });

  it("treats a manifest-only (virtual) integration's folder as its own", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mybrand/manifest.json"),
      makeFile("homeassistant/brands/mybrand.json", "modified"),
      makeFile("homeassistant/generated/integrations.json", "modified"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section).toMatchObject({ id: "new-integration-validation", status: "pass" });
  });

  it("lets internal integrations change files outside their folder", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      {
        ...makeFile("homeassistant/components/mydevice/manifest.json"),
        patch: patchOf(
          JSON.stringify({ domain: "mydevice", name: "My Device", quality_scale: "internal" }),
        ),
      },
      makeFile("homeassistant/loader.py", "modified"),
      makeFile("script/hassfest/quality_scale.py", "modified"),
      makeFile("homeassistant/components/assist_pipeline/manifest.json", "modified"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section).toMatchObject({ id: "new-integration-validation", status: "pass" });
  });

  it("lists at most five paths outside the new integration", async () => {
    const context = newIntegrationContext();
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      ...Array.from({ length: 7 }, (_, i) => makeFile(`script/tool_${i}.py`, "modified")),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.message).toContain("and 2 more");
  });

  it("reports both issues when multiple platforms AND diagnostics", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        label: { name: "new-integration" },
        pull_request: { head: { sha: "abc123" }, labels: [{ name: "new-integration" }] },
      },
    });
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/mydevice/light.py"),
      makeFile("homeassistant/components/mydevice/diagnostics.py"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section?.status).toBe("fail");
    expect(result?.section?.message).toContain("single platform");
    expect(result?.section?.message).toContain("diagnostics.py");
  });

  describe("reauth and reconfigure flows", () => {
    const FLOW_HEADER = [
      "@@ -0,0 +1,20 @@",
      "+class MyDeviceConfigFlow(ConfigFlow, domain=DOMAIN):",
      "+    async def async_step_user(self, user_input=None):",
      "+        pass",
    ];

    function newIntegrationContext(github = createFakeGitHub()) {
      return createMockContext({
        eventType: EventType.ON_DEMAND,
        github,
        payload: {
          pull_request: { head: { sha: "abc123" }, labels: [{ name: "new-integration" }] },
        },
      });
    }

    it("fails when the config flow adds a reauth flow", async () => {
      const context = newIntegrationContext();
      mockPRFiles(context, [
        makeFile("homeassistant/components/mydevice/__init__.py"),
        makeFile(
          "homeassistant/components/mydevice/config_flow.py",
          "added",
          [
            ...FLOW_HEADER,
            "+    async def async_step_reauth(self, entry_data):",
            "+        return await self.async_step_reauth_confirm()",
            "+    async def async_step_reauth_confirm(self, user_input=None):",
            "+        pass",
          ].join("\n"),
        ),
      ]);

      const result = await runRule(newIntegrationValidation, context);
      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("`reauth` flow");
      expect(result?.section?.message).not.toContain("reconfigure");
    });

    it("passes when only subentry flows define a reconfigure step", async () => {
      const context = newIntegrationContext();
      mockPRFiles(context, [
        makeFile("homeassistant/components/mydevice/__init__.py"),
        makeFile(
          "homeassistant/components/mydevice/config_flow.py",
          "added",
          [
            ...FLOW_HEADER,
            "+class BaseSubentryFlow(config_entries.ConfigSubentryFlow):",
            "+    async def async_step_reconfigure(self, user_input=None):",
            "+        pass",
            "+class ConversationFlow(BaseSubentryFlow):",
            "+    async def async_step_reconfigure(self, user_input=None):",
            "+        pass",
          ].join("\n"),
        ),
      ]);

      const result = await runRule(newIntegrationValidation, context);
      expect(result?.section?.status).toBe("pass");
    });

    it("fails on a reconfigure flow defined after a subentry flow", async () => {
      const context = newIntegrationContext();
      mockPRFiles(context, [
        makeFile("homeassistant/components/mydevice/__init__.py"),
        makeFile(
          "homeassistant/components/mydevice/config_flow.py",
          "added",
          [
            "@@ -0,0 +1,20 @@",
            "+class ConversationFlow(ConfigSubentryFlow):",
            "+    async def async_step_reconfigure(self, user_input=None):",
            "+        pass",
            "+class MyDeviceConfigFlow(ConfigFlow, domain=DOMAIN):",
            "+    async def async_step_reconfigure(self, user_input=None):",
            "+        pass",
          ].join("\n"),
        ),
      ]);

      const result = await runRule(newIntegrationValidation, context);
      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("`reconfigure` flow");
    });

    it("fails when the config flow adds a reconfigure flow", async () => {
      const context = newIntegrationContext();
      mockPRFiles(context, [
        makeFile("homeassistant/components/mydevice/__init__.py"),
        makeFile(
          "homeassistant/components/mydevice/config_flow.py",
          "added",
          [
            ...FLOW_HEADER,
            "+    async def async_step_reconfigure(self, user_input=None):",
            "+        pass",
          ].join("\n"),
        ),
      ]);

      const result = await runRule(newIntegrationValidation, context);
      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("`reconfigure` flow");
    });

    it("names both flows when both are added", async () => {
      const context = newIntegrationContext();
      mockPRFiles(context, [
        makeFile("homeassistant/components/mydevice/__init__.py"),
        makeFile(
          "homeassistant/components/mydevice/config_flow.py",
          "added",
          [
            ...FLOW_HEADER,
            "+    async def async_step_reconfigure(self, user_input=None):",
            "+        pass",
            "+    async def async_step_reauth(self, entry_data):",
            "+        pass",
          ].join("\n"),
        ),
      ]);

      const result = await runRule(newIntegrationValidation, context);
      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("`reauth` and `reconfigure` flows");
    });

    it("passes when the config flow only has a user step", async () => {
      const context = newIntegrationContext();
      mockPRFiles(context, [
        makeFile("homeassistant/components/mydevice/__init__.py"),
        makeFile(
          "homeassistant/components/mydevice/config_flow.py",
          "added",
          FLOW_HEADER.join("\n"),
        ),
      ]);

      const result = await runRule(newIntegrationValidation, context);
      expect(result?.section?.status).toBe("pass");
    });

    it("ignores flows added to an existing integration in the same PR", async () => {
      const context = newIntegrationContext();
      mockPRFiles(context, [
        makeFile("homeassistant/components/mydevice/__init__.py"),
        makeFile(
          "homeassistant/components/mydevice/config_flow.py",
          "added",
          FLOW_HEADER.join("\n"),
        ),
        makeFile(
          "homeassistant/components/other/config_flow.py",
          "modified",
          [
            "@@ -10,0 +11,2 @@",
            "+    async def async_step_reauth(self, entry_data):",
            "+        pass",
          ].join("\n"),
        ),
      ]);

      const result = await runRule(newIntegrationValidation, context);
      const message = result?.section?.message ?? "";
      expect(message).toContain("`homeassistant/components/other/config_flow.py`");
      expect(message).not.toContain("flow —");
    });

    it("reads the file at the head commit when GitHub omits the patch", async () => {
      const github = createFakeGitHub({
        contents: {
          "homeassistant/components/mydevice/config_flow.py": [
            "class MyDeviceConfigFlow(ConfigFlow, domain=DOMAIN):",
            "    async def async_step_reauth(self, entry_data):",
            "        pass",
          ].join("\n"),
        },
      });
      const context = newIntegrationContext(github);
      mockPRFiles(context, [
        makeFile("homeassistant/components/mydevice/__init__.py"),
        makeFile("homeassistant/components/mydevice/config_flow.py"),
      ]);

      const result = await runRule(newIntegrationValidation, context);
      expect(result?.section?.status).toBe("fail");
      expect(result?.section?.message).toContain("`reauth` flow");
    });
  });

  it("skips release PRs", async () => {
    const context = createMockContext({
      eventType: EventType.ON_DEMAND,
      payload: {
        pull_request: {
          head: { sha: "abc123", ref: "rc" },
          base: { ref: "master" },
          labels: [{ name: "new-integration" }],
        },
      },
    });
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/mydevice/light.py"),
    ]);

    const result = await runRule(newIntegrationValidation, context);
    expect(result?.section).toMatchObject({ id: "new-integration-validation", status: "skip" });
  });

  it("listens to PR state and label events plus on_demand", () => {
    expect(Object.keys(newIntegrationValidation.events).sort()).toEqual(
      [
        EventType.PULL_REQUEST_OPENED,
        EventType.PULL_REQUEST_REOPENED,
        EventType.PULL_REQUEST_EDITED,
        EventType.PULL_REQUEST_LABELED,
        EventType.PULL_REQUEST_UNLABELED,
        EventType.PULL_REQUEST_SYNCHRONIZE,
        EventType.ON_DEMAND,
      ].sort(),
    );
  });

  it("fires on PR creation when the PR adds a new integration", async () => {
    const github = createFakeGitHub();

    // Payload has no labels; file-shape derives `new-integration` from the
    // added __init__.py and the loop re-dispatches this rule with it.
    const config: RegistryConfig = {
      repositories: {
        "home-assistant/core": {
          rules: [fileShape, newIntegrationValidation],
          commands: [],
          dashboard: true,
        },
      },
    };
    const context = createMockContext({
      registry: config,
      eventType: EventType.PULL_REQUEST_OPENED,
      github,
      payload: { pull_request: { labels: [] } },
    });
    mockPRFiles(context, [
      makeFile("homeassistant/components/mydevice/__init__.py"),
      makeFile("homeassistant/components/mydevice/sensor.py"),
      makeFile("homeassistant/components/mydevice/light.py"),
    ]);

    const result = await dispatch(context);

    expect(result.statuses).toContainEqual(
      expect.objectContaining({
        id: "new-integration-validation",
        status: "fail",
        message: expect.stringContaining("single platform"),
      }),
    );
  });
});
