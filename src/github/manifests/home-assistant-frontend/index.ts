import { ignore, unignore } from "../../commands/ignore.js";
import { update } from "../../commands/update.js";
import { betaMilestone } from "../../rules/beta-milestone.js";
import { blockingLabels } from "../../rules/blocking-labels.js";
import { mergeConflict } from "../../rules/merge-conflict.js";
import {
  HomeAssistantRepository,
  homeAssistantLinkRules,
  homeAssistantOrgRules,
} from "../home-assistant-org.js";
import type { RepoManifest } from "../types.js";
import { FrontendLabel } from "./labels.js";

export const homeAssistantFrontend: RepoManifest = {
  slug: HomeAssistantRepository.FRONTEND,
  dashboard: "quiet",
  releaseBranches: ["rc", "master"],
  rules: [
    // Issues
    betaMilestone(),

    // Related PRs
    ...homeAssistantLinkRules,

    // Mergeability
    mergeConflict,

    // Classification & process
    blockingLabels({
      [FrontendLabel.WAIT_FOR_BACKEND]: { message: "This PR is awaiting changes to the backend" },
    }),

    // Org-wide
    ...homeAssistantOrgRules,
  ],
  commands: [update, ignore, unignore],
};
