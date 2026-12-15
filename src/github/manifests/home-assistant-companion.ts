import { ignore, unignore } from "../commands/ignore.js";
import { update } from "../commands/update.js";
import { blockingLabels } from "../rules/blocking-labels.js";
import {
  HomeAssistantRepository,
  homeAssistantLinkRules,
  homeAssistantOrgRules,
} from "./home-assistant-org.js";
import type { RepoManifest } from "./types.js";

export const homeAssistantCompanion: RepoManifest = {
  slug: HomeAssistantRepository.COMPANION_HOME_ASSISTANT,
  dashboard: true,
  rules: [
    // Related PRs
    ...homeAssistantLinkRules,

    // Classification & process
    blockingLabels({
      "waiting for release": {
        message: "This PR is waiting for the app release that ships this change",
      },
    }),

    // Org-wide
    ...homeAssistantOrgRules,
  ],
  commands: [update, ignore, unignore],
};
