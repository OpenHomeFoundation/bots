import { EventType } from "../../../engine/event.js";
import type { RuleContext } from "../../../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../../../engine/rule.js";
import { fetchResultingIntegrationManifest } from "../helpers/integration-manifest.js";
import { newIntegrationDomains } from "../helpers/new-integration.js";
import { parseFiles } from "../helpers/parse-path.js";

/** Set by a maintainer on a new integration that comes in through curation. */
export const CURATED_LABEL = "curated";

const COMMENT_MARKER = "<!-- no-new-integrations -->";

const BLOG_POST =
  "https://contributors.home-assistant.io/blog/2026/12/01/new-integrations-go-to-the-marketplace/";
const MARKETPLACE = "https://contributors.home-assistant.io/marketplace/";
const DISCORD = "https://www.home-assistant.io/join-chat/";

const LIST = new Intl.ListFormat("en", { type: "conjunction" });

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_REOPENED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.PULL_REQUEST_LABELED
  | EventType.PULL_REQUEST_UNLABELED
  | EventType.ON_DEMAND;

async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome | undefined> {
  if ("label" in ctx.event && ctx.event.label !== CURATED_LABEL) return;

  const parsed = await parseFiles(await ctx.target.files());
  const added = [...newIntegrationDomains(parsed)].sort();
  if (added.length === 0) return { status: "skip", message: "No new integrations added." };

  // A virtual integration only points a brand at an integration that is already in core.
  const manifests = await Promise.all(added.map((d) => fetchResultingIntegrationManifest(ctx, d)));
  const domains = added.filter((_, i) => manifests[i]?.integration_type !== "virtual");
  if (domains.length === 0) return { status: "skip", message: "Only virtual integrations added." };

  if ((await ctx.target.labels()).includes(CURATED_LABEL)) {
    return { status: "pass", message: "A maintainer marked this new integration as curated." };
  }

  const list = LIST.format(domains.map((d) => `\`${d}\``));
  // Curated integrations are brought in by members, who can set the label themselves.
  if (await ctx.hasMember(await ctx.target.authorLogin())) {
    return {
      status: "warn",
      message:
        `This PR adds ${list}. New integrations only come into Home Assistant Core through ` +
        `curation: please add the \`${CURATED_LABEL}\` label.`,
    };
  }

  return {
    status: "fail",
    message:
      `This PR adds ${list}, but new integrations are no longer accepted into Home Assistant ` +
      `Core. A maintainer can add the \`${CURATED_LABEL}\` label and reopen it.`,
    effects: [
      {
        type: "commentOnce",
        marker: COMMENT_MARKER,
        body: [
          "Hi there 👋",
          "Thank you for your contribution.",
          "We are no longer accepting new integrations into Home Assistant Core. New " +
            "integrations only come into Core through our own curation, and this pull request " +
            `adds ${list}, so we are closing it. You can read why in [this blog post](${BLOG_POST}).`,
          "Closing it is not a judgment of your work. You can take your integration to the " +
            `[Home Assistant Marketplace](${MARKETPLACE}). There, you own your integration ` +
            "and can release it whenever you want.",
          `If you have questions, come find us in #developers on [Discord](${DISCORD}).`,
          "Thanks again! 🙏",
        ].join("\n\n"),
      },
      { type: "setState", state: "closed" },
    ],
  };
}

export const noNewIntegrations = check({
  id: "no-new-integrations",
  title: "No new integrations",
  waivableBy: "member",
  description:
    "Closes PRs that add a new, non-virtual integration with an explanation, unless a maintainer added the " +
    `\`${CURATED_LABEL}\` label. A member's PR is not closed: it gets a warning asking for the label`,
  events: [
    EventType.PULL_REQUEST_OPENED,
    EventType.PULL_REQUEST_REOPENED,
    EventType.PULL_REQUEST_SYNCHRONIZE,
    EventType.PULL_REQUEST_LABELED,
    EventType.PULL_REQUEST_UNLABELED,
    EventType.ON_DEMAND,
  ],
  evaluate,
});
