import { close } from "../../commands/close.js";
import { ignore, unignore } from "../../commands/ignore.js";
import { addLabel } from "../../commands/label-add.js";
import { removeLabel } from "../../commands/label-remove.js";
import { markDraft } from "../../commands/mark-draft.js";
import { rename } from "../../commands/rename.js";
import { reopen } from "../../commands/reopen.js";
import { unassign } from "../../commands/unassign.js";
import { update } from "../../commands/update.js";
import { updateBranch } from "../../commands/update-branch.js";
import { integrationDomains } from "../../helpers/integration-domains.js";
import { blockingLabels } from "../../rules/blocking-labels.js";
import { byCodeOwner } from "../../rules/by-code-owner.js";
import { mentionCodeOwners } from "../../rules/code-owner-mention.js";
import { forbiddenFiles } from "../../rules/forbidden-files.js";
import { mergeConflict } from "../../rules/merge-conflict.js";
import { mergeTarget } from "../../rules/merge-target.js";
import { ownerLabels } from "../../rules/owner-labels.js";
import { pokeStacked } from "../../rules/poke-stacked.js";
import { prTemplate } from "../../rules/pr-template.js";
import { setIntegration } from "../../rules/set-integration.js";
import {
  CORE_TEAM,
  HomeAssistantRepository,
  homeAssistantLinkRules,
  homeAssistantOrgRules,
} from "../home-assistant-org.js";
import type { RepoManifest } from "../types.js";
import { coreForbiddenFiles } from "./forbidden-files.js";
import { domainsFromFiles } from "./helpers/integration-domains.js";
import { coreIssueContext } from "./issue-context.js";
import { CoreLabel } from "./labels.js";
import { corePRTemplate } from "./pr-template.js";
import { changeType } from "./rules/change-type.js";
import { configFlowTests } from "./rules/config-flow-tests.js";
import { dependencyBump } from "./rules/dependency-bump.js";
import { discoveryExemption } from "./rules/discovery-exemption.js";
import { docsPrPresent } from "./rules/docs-pr-present.js";
import { fileShape } from "./rules/file-shape.js";
import { integrationTopRank } from "./rules/integration-top-rank.js";
import { integrationTransport } from "./rules/integration-transport.js";
import { issueContext } from "./rules/issue-context.js";
import { issueLinks } from "./rules/issue-links.js";
import { newIntegrationValidation } from "./rules/new-integration-validation.js";
import { newPlatformValidation } from "./rules/new-platform-validation.js";
import { noNewIntegrations } from "./rules/no-new-integrations.js";
import { platinumApproval } from "./rules/platinum-approval.js";
import { qualityScale } from "./rules/quality-scale.js";
import { title } from "./rules/title.js";

const componentCodeowners = (domain: string) => `homeassistant/components/${domain}/*`;
const domains = integrationDomains(domainsFromFiles);

const MANAGEABLE_LABELS = [
  CoreLabel.NEEDS_MORE_INFORMATION,
  CoreLabel.PROBLEM_IN_DEPENDENCY,
  CoreLabel.PROBLEM_IN_CUSTOM_COMPONENT,
  CoreLabel.PROBLEM_IN_CONFIG,
  CoreLabel.PROBLEM_IN_DEVICE,
  CoreLabel.FEATURE_REQUEST,
];

export const homeAssistantCore: RepoManifest = {
  slug: HomeAssistantRepository.CORE,
  aliases: ["justanotherariel/hass_core"], // TODO: remove alias and alias functionality
  dashboard: true,
  releaseBranches: ["rc", "master"],
  integrationPath: componentCodeowners,
  rules: [
    // Integrations
    setIntegration({ domains }),
    integrationTopRank,
    qualityScale({ domains }),
    discoveryExemption,
    noNewIntegrations,
    newIntegrationValidation,
    newPlatformValidation,
    configFlowTests,
    forbiddenFiles({ base: "dev", files: coreForbiddenFiles }),
    integrationTransport,
    mentionCodeOwners({ pathPattern: componentCodeowners, domains, skipOwners: [CORE_TEAM] }),
    byCodeOwner({ pathPattern: componentCodeowners, domains }),

    // Issues
    issueLinks({ domains }),
    issueContext({ labels: coreIssueContext, domains }),

    // Docs
    docsPrPresent,
    ...homeAssistantLinkRules,

    // Mergeability
    mergeConflict,
    mergeTarget({ base: "dev" }),
    pokeStacked({ base: "dev" }),

    // Review
    platinumApproval,

    // Classification & process
    prTemplate({
      template: corePRTemplate,
      requireContent: [corePRTemplate.sections.proposedChange],
    }),
    changeType,
    fileShape,
    ownerLabels({ [CORE_TEAM]: CoreLabel.CORE }),
    dependencyBump,
    title,
    blockingLabels({
      [CoreLabel.AWAITING_FRONTEND]: { message: "This PR is awaiting changes to the frontend" },
    }),

    // Org-wide
    ...homeAssistantOrgRules,
  ],
  commands: [
    update,
    ignore,
    unignore,
    close,
    reopen,
    rename,
    addLabel(MANAGEABLE_LABELS),
    removeLabel(MANAGEABLE_LABELS),
    unassign,
    markDraft,
    updateBranch,
  ],
};
