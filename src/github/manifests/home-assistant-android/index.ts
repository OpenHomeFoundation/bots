import { ignore, unignore } from "../../commands/ignore.js";
import { update } from "../../commands/update.js";
import { mergeTarget } from "../../rules/merge-target.js";
import { pokeStacked } from "../../rules/poke-stacked.js";
import {
  HomeAssistantRepository,
  homeAssistantLinkRules,
  homeAssistantOrgRules,
} from "../home-assistant-org.js";
import type { RepoManifest } from "../types.js";

const BASE_BRANCH = "main";

export const homeAssistantAndroid: RepoManifest = {
  slug: HomeAssistantRepository.ANDROID,
  dashboard: true,
  rules: [
    // Related PRs
    ...homeAssistantLinkRules,

    // Mergeability
    mergeTarget({ base: BASE_BRANCH }),
    pokeStacked({ base: BASE_BRANCH }),

    // Org-wide
    ...homeAssistantOrgRules,
  ],
  commands: [update, ignore, unignore],
};
