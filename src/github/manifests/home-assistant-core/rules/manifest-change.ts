import { EventType } from "../../../engine/event.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import { manifestChange, type StandaloneKind } from "../helpers/manifest-change.js";
import { isReleasePR } from "../helpers/release-pr.js";

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_REOPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

const WHAT: Record<StandaloneKind, string> = {
  tier: "the quality scale tier",
  codeowners: "the code owners",
};

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome> {
  if (await isReleasePR(ctx.target)) {
    return { status: "skip", message: "Not checked on release PRs." };
  }

  const change = manifestChange(await ctx.target.files());
  if (!change) {
    return { status: "skip", message: "No quality scale tier or code owner change." };
  }
  const [kind] = change.kinds;
  if (change.kinds.length > 1) {
    return {
      status: "fail",
      message: "Change the quality scale tier and the code owners in separate PRs.",
    };
  }
  if (change.standalone) {
    const what = WHAT[kind];
    return { status: "pass", message: `The change to ${what} stands alone.` };
  }
  return {
    status: "fail",
    message: `Change only ${WHAT[kind]} in this PR, and move the other changes to a separate PR.`,
  };
}

export const manifestChangeCheck = check({
  id: "manifest-change",
  title: "Manifest",
  waivableBy: "member",
  description:
    "Fails PRs that change an existing integration's quality scale tier or code owners " +
    "along with anything else; a first tier may update the hassfest list, and code owners " +
    "the generated CODEOWNERS",
  events: [
    EventType.PULL_REQUEST_OPENED,
    EventType.PULL_REQUEST_REOPENED,
    EventType.PULL_REQUEST_EDITED,
    EventType.PULL_REQUEST_SYNCHRONIZE,
    EventType.ON_DEMAND,
  ],
  evaluate,
});
