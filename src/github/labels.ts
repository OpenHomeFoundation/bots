/** Labels the bot sets or reads on every repo, through the rules they share. */
export const SharedLabel = {
  MERGE_CONFLICT: "merge-conflict",
  /** Set by the stale bot (actions/stale) on an item it is about to close. */
  STALE: "stale",
  BY_CODE_OWNER: "by-code-owner",
  WTH: "WTH",

  // PRs that follow a code PR
  HAS_PARENT: "has-parent",
  PARENT_MERGED: "parent-merged",

  // CLA
  CLA_NEEDED: "cla-needed",
  CLA_ERROR: "cla-error",
  CLA_RECHECK: "cla-recheck",
  /** The legacy bot labelled signed PRs; stripped so it can't contradict `cla-needed`. */
  CLA_SIGNED: "cla-signed",
} as const;

/** `integration: hue`: the integrations an item is about. */
export const INTEGRATION_LABEL_PREFIX = "integration: ";
