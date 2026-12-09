import { definePRTemplate } from "../../rules/pr-template.js";
import { CoreLabel } from "./labels.js";

/** What the bot reads from core's PR template. */
export const corePRTemplate = definePRTemplate({
  breakingChange: { heading: "Breaking change", optional: true },
  proposedChange: { heading: "Proposed change" },
  typeOfChange: {
    heading: "Type of change",
    checkboxes: {
      dependency: { text: "Dependency upgrade", data: { label: CoreLabel.DEPENDENCY } },
      bugfix: {
        text: "Bugfix (non-breaking change which fixes an issue)",
        data: { label: CoreLabel.BUGFIX },
      },
      newIntegration: {
        text: "New integration (thank you!)",
        data: { label: CoreLabel.NEW_INTEGRATION },
      },
      newFeature: {
        text: "New feature (which adds functionality to an existing integration)",
        data: { label: CoreLabel.NEW_FEATURE },
      },
      deprecation: {
        text: "Deprecation (breaking change to happen in the future)",
        data: { label: CoreLabel.DEPRECATION },
      },
      breakingChange: {
        text: "Breaking change (fix/feature causing existing functionality to break)",
        data: { label: CoreLabel.BREAKING_CHANGE },
      },
      codeQuality: {
        text: "Code quality improvements to existing code or addition of tests (refactoring, typing, performance, etc.)",
        aliases: ["Code quality improvements to existing code or addition of tests"],
        data: { label: CoreLabel.CODE_QUALITY },
      },
      developerTooling: {
        text: "Developer tooling (CI, GitHub workflows, linters and checkers, scripts, AI instructions, code owners)",
        data: { label: CoreLabel.DEVELOPER_TOOLING },
      },
    },
  },
  additionalInformation: { heading: "Additional information" },
  checklist: { heading: "Checklist" },
});
