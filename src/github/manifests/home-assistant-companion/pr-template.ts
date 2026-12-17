import { definePRTemplate } from "../../rules/pr-template.js";

/** What the bot reads from the companion docs' PR template. */
export const companionPRTemplate = definePRTemplate({
  proposedChange: { heading: "Proposed change" },
  typeOfChange: { heading: "Type of change" },
  checklist: { heading: "Checklist" },
  additionalInformation: { heading: "Additional information" },
});
