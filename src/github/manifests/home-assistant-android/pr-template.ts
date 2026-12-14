import { definePRTemplate } from "../../rules/pr-template.js";

/** What the bot reads from android's PR template. */
export const androidPRTemplate = definePRTemplate({
  summary: { heading: "Summary" },
  checklist: { heading: "Checklist" },
  screenshots: { heading: "Screenshots", optional: true },
  additionalInformation: { heading: "Additional information", aliases: ["Any other notes"] },
});
