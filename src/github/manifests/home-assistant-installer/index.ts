import { ignore, unignore } from "../../commands/ignore.js";
import { update } from "../../commands/update.js";
import { prTemplate } from "../../rules/pr-template.js";
import { HomeAssistantRepository, homeAssistantOrgRules } from "../home-assistant-org.js";
import type { RepoManifest } from "../types.js";
import { installerPRTemplate } from "./pr-template.js";
import { changeType } from "./rules/change-type.js";

export const homeAssistantInstaller: RepoManifest = {
  slug: HomeAssistantRepository.INSTALLER,
  dashboard: "quiet",
  rules: [
    // Classification & process
    prTemplate({
      template: installerPRTemplate,
      requireContent: [installerPRTemplate.sections.description],
    }),
    changeType,

    // Org-wide
    ...homeAssistantOrgRules,
  ],
  commands: [update, ignore, unignore],
};
