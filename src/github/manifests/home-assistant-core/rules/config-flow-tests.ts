import { EventType } from "../../../engine/event.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import { type ParsedPath, parseFiles } from "../helpers/parse-path.js";
import { isReleasePR } from "../helpers/release-pr.js";

const CONFIG_FLOW_TESTS_URL =
  "https://developers.home-assistant.io/docs/config_entries_config_flow_handler#testing-your-config-flow";

const LIST = new Intl.ListFormat("en", { type: "conjunction" });

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_REOPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

function testPath(domain: string): string {
  return `tests/components/${domain}/test_config_flow.py`;
}

/** Domains whose top-level `config_flow.py` this PR adds. */
function addedFlowDomains(parsed: ParsedPath[]): string[] {
  const domains = parsed.flatMap((p) =>
    p.type === "component" &&
    p.status === "added" &&
    p.path === `homeassistant/components/${p.component}/config_flow.py`
      ? [p.component as string]
      : [],
  );
  return [...new Set(domains)].sort();
}

/**
 * Whether the integration has config flow tests: a `test_config_flow*.py`
 * the PR adds or changes, or a `test_config_flow.py` already at the head commit.
 */
async function hasFlowTests(
  ctx: RuleContext<HandledEvent>,
  parsed: ParsedPath[],
  domain: string,
): Promise<boolean> {
  const inPR = parsed.some(
    (p) =>
      p.type === "test" &&
      p.component === domain &&
      p.status !== "removed" &&
      p.path.startsWith(`tests/components/${domain}/test_config_flow`) &&
      p.path.endsWith(".py"),
  );
  if (inPR) return true;
  return (await ctx.repoFile(testPath(domain))) !== null;
}

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome | undefined> {
  if (await isReleasePR(ctx.target)) {
    return { status: "skip", message: "Not checked on release PRs." };
  }

  const parsed = await parseFiles(ctx, await ctx.target.files());
  const flows = addedFlowDomains(parsed);
  if (flows.length === 0) {
    return { status: "skip", message: "No new config flows added." };
  }

  const untested: string[] = [];
  for (const domain of flows) {
    if (!(await hasFlowTests(ctx, parsed, domain))) untested.push(domain);
  }
  if (untested.length === 0) {
    return { status: "pass", message: "New config flows come with config flow tests." };
  }

  const domains = LIST.format(untested.map((d) => `\`${d}\``));
  const files = LIST.format(untested.map((d) => `\`${testPath(d)}\``));
  return {
    status: "fail",
    message:
      `This PR adds a config flow to ${domains} without config flow tests. ` +
      `Config flows require full test coverage, so add ${files}. ` +
      `See the [testing docs](${CONFIG_FLOW_TESTS_URL}).`,
  };
}

export const configFlowTests = check({
  id: "config-flow-tests",
  title: "Config flow tests",
  waivableBy: "member",
  description: "Fails PRs that add a `config_flow.py` without config flow tests",
  events: [
    EventType.PULL_REQUEST_OPENED,
    EventType.PULL_REQUEST_REOPENED,
    EventType.PULL_REQUEST_EDITED,
    EventType.PULL_REQUEST_SYNCHRONIZE,
    EventType.ON_DEMAND,
  ],
  evaluate,
});
