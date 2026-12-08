import { ignore, unignore } from "../commands/ignore.js";
import { update } from "../commands/update.js";
import {
  HomeAssistantRepository,
  homeAssistantLinkRules,
  homeAssistantOrgRules,
  homeAssistantSiblingRules,
} from "./home-assistant-org.js";
import type { RepoManifest } from "./types.js";

export const homeAssistantMobileAppsFcmPush: RepoManifest = {
  slug: HomeAssistantRepository.MOBILE_APPS_FCM_PUSH,
  dashboard: true,
  rules: [
    // Related PRs
    ...homeAssistantLinkRules,
    ...homeAssistantSiblingRules,

    // Org-wide
    ...homeAssistantOrgRules,
  ],
  commands: [update, ignore, unignore],
};
