import { ignore, unignore } from "../../commands/ignore.js";
import { update } from "../../commands/update.js";
import { blockingLabels } from "../../rules/blocking-labels.js";
import { mergeConflict } from "../../rules/merge-conflict.js";
import { mergeTarget } from "../../rules/merge-target.js";
import { pokeStacked } from "../../rules/poke-stacked.js";
import { prTemplate } from "../../rules/pr-template.js";
import {
  HomeAssistantRepository,
  homeAssistantLinkRules,
  homeAssistantOrgRules,
  homeAssistantSiblingRules,
} from "../home-assistant-org.js";
import type { RepoManifest } from "../types.js";
import { AndroidLabel } from "./labels.js";
import { androidPRTemplate } from "./pr-template.js";
import { aiUsage } from "./rules/ai-usage.js";

const BASE_BRANCH = "main";

export const homeAssistantAndroid: RepoManifest = {
  slug: HomeAssistantRepository.ANDROID,
  dashboard: true,
  rules: [
    // Related PRs
    ...homeAssistantLinkRules,
    ...homeAssistantSiblingRules,

    // Mergeability
    mergeConflict,
    mergeTarget({ base: BASE_BRANCH }),
    pokeStacked({ base: BASE_BRANCH }),

    // Classification & process
    prTemplate({
      template: androidPRTemplate,
      requireContent: [androidPRTemplate.sections.summary],
    }),
    aiUsage,
    blockingLabels({
      [AndroidLabel.WAIT_NEXT_STABLE_RELEASE]: {
        message: "This PR is waiting for the next stable release to be widely available",
      },
    }),

    // Org-wide
    ...homeAssistantOrgRules,
  ],
  commands: [update, ignore, unignore],
};
