/**
 * Labels the bot sets or reads on home-assistant.io. The `section:` labels
 * are listed with the site sections they stand for, in `sections.ts`.
 */
export const IoLabel = {
  NEEDS_MORE_INFORMATION: "needs-more-information",
  /**
   * Internal integrations need less documentation than the rest, so reviewers
   * hold their pages to a smaller checklist.
   */
  INTERNAL: "internal",
  /**
   * A virtual integration is a brand pointing at the integration that supports
   * it, so its page needs far less documentation than the rest.
   */
  VIRTUAL: "virtual",
} as const;
