import { ignore, unignore } from "../../commands/ignore.js";
import { update } from "../../commands/update.js";
import { blockingLabels } from "../../rules/blocking-labels.js";
import { mergeConflict } from "../../rules/merge-conflict.js";
import { prTemplate } from "../../rules/pr-template.js";
import {
  HomeAssistantRepository,
  homeAssistantLinkRules,
  homeAssistantOrgRules,
} from "../home-assistant-org.js";
import type { RepoManifest } from "../types.js";
import { companionPRTemplate } from "./pr-template.js";

export const homeAssistantCompanion: RepoManifest = {
  slug: HomeAssistantRepository.COMPANION_HOME_ASSISTANT,
  dashboard: true,
  rules: [
    // Related PRs
    ...homeAssistantLinkRules,

    // Mergeability
    mergeConflict,

    // Classification & process
    prTemplate({
      template: companionPRTemplate,
      requireContent: [companionPRTemplate.sections.proposedChange],
    }),
    blockingLabels({
      "do not merge": { message: "This PR is marked as not to be merged" },
      "waiting for release": {
        message: "This PR is waiting for the app release that ships this change",
      },
    }),

    // Org-wide
    ...homeAssistantOrgRules,
  ],
  commands: [update, ignore, unignore],
};
