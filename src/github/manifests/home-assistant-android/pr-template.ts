import { definePRTemplate } from "../../rules/pr-template.js";

/** What the bot reads from android's PR template. */
export const androidPRTemplate = definePRTemplate({
  summary: { heading: "Summary" },
  checklist: {
    heading: "Checklist",
    checkboxes: {
      tests: {
        text: "New or updated tests have been added to cover the changes following the testing [guidelines](https://contributors.home-assistant.io/companion/android/testing/).",
      },
      codeStyle: {
        text: "The code follows the project's [code style](https://contributors.home-assistant.io/companion/android/code-style/) and [best_practices](https://contributors.home-assistant.io/companion/android/best-practices/).",
      },
      tested: {
        text: "The changes have been thoroughly tested, and edge cases have been considered.",
      },
      backwardCompatible: {
        text: "Changes are backward compatible whenever feasible. Any breaking changes are documented in the changelog for users and/or in the code for developers depending on the relevance.",
      },
      aiPolicy: {
        text: "I have read the [Open Home Foundation AI Policy](https://contributors.home-assistant.io/start/ai-policy/).",
      },
      aiNotUsed: { text: "I have not used AI for this contribution." },
      aiAssisted: { text: "AI assistance was used for this contribution." },
      aiGenerated: {
        text: "AI fully generated the code for this contribution, but I've reviewed and understood it before submitting and will respond without AI during review.",
      },
    },
  },
  screenshots: { heading: "Screenshots", optional: true },
  additionalInformation: { heading: "Additional information", aliases: ["Any other notes"] },
});
