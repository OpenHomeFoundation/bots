import { definePRTemplate } from "../../rules/pr-template.js";
import { InstallerLabel } from "./labels.js";

/** What the bot reads from installer's PR template. */
export const installerPRTemplate = definePRTemplate({
  description: { heading: "Description" },
  typeOfChange: {
    heading: "Type of Change",
    checkboxes: {
      bugfix: {
        text: "Bug fix (non-breaking change that fixes an issue)",
        data: { label: InstallerLabel.BUGFIX },
      },
      newFeature: {
        text: "New feature (non-breaking change that adds functionality)",
        data: { label: InstallerLabel.NEW_FEATURE },
      },
      breakingChange: {
        text: "Breaking change (fix or feature that would cause existing functionality to change)",
        data: { label: InstallerLabel.BREAKING_CHANGE },
      },
      documentation: {
        text: "Documentation update",
        data: { label: InstallerLabel.DOCUMENTATION },
      },
      codeQuality: {
        text: "Code quality (refactoring, no functional changes)",
        data: { label: InstallerLabel.CODE_QUALITY },
      },
      ci: { text: "CI/CD changes", data: { label: InstallerLabel.CI } },
    },
  },
  relatedIssues: { heading: "Related Issues", optional: true },
  testing: { heading: "Testing" },
  screenshots: { heading: "Screenshots", optional: true },
  checklist: { heading: "Checklist" },
});
