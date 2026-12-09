/** Labels the bot sets or reads on core. */
export const CoreLabel = {
  // Type of change
  DEPENDENCY: "dependency",
  BUGFIX: "bugfix",
  NEW_INTEGRATION: "new-integration",
  NEW_FEATURE: "new-feature",
  DEPRECATION: "deprecation",
  BREAKING_CHANGE: "breaking-change",
  CODE_QUALITY: "code-quality",
  DEVELOPER_TOOLING: "developer-tooling",

  // Shape of the changed files
  CONFIG_FLOW: "config-flow",
  HAS_TESTS: "has-tests",
  CORE: "core",
  NEW_PLATFORM: "new-platform",
  REMOVE_PLATFORM: "remove-platform",
  SMALL_PR: "small-pr",
  METADATA_ONLY: "metadata-only",
  DEPENDENCY_BUMP: "dependency-bump",
  QUALITY_SCALE: "quality-scale",

  // Transports a new integration uses
  TRANSPORT_MQTT: "transport: mqtt",
  TRANSPORT_BLUETOOTH: "transport: bluetooth",
  TRANSPORT_IR: "transport: ir",
  TRANSPORT_RF: "transport: rf",
  TRANSPORT_MODBUS: "transport: modbus",
  TRANSPORT_SERIAL: "transport: serial",

  // Review and process
  DOCS_MISSING: "docs-missing",
  CODE_OWNER_APPROVED: "code-owner-approved",
  AWAITING_FRONTEND: "awaiting-frontend",

  // Triage, set by maintainers or through commands
  CUSTOM_INTEGRATION: "custom integration",
  NEEDS_MORE_INFORMATION: "needs-more-information",
  PROBLEM_IN_DEPENDENCY: "problem in dependency",
  PROBLEM_IN_CUSTOM_COMPONENT: "problem in custom component",
  PROBLEM_IN_CONFIG: "problem in config",
  PROBLEM_IN_DEVICE: "problem in device",
  FEATURE_REQUEST: "feature-request",
} as const;

/** `Quality Scale: gold`: the highest scale among the integrations a PR touches. */
export const QUALITY_SCALE_LABEL_PREFIX = "Quality Scale: ";

/** `Top 50`: a PR touches one of the most used integrations. */
export const TOP_RANK_LABEL_PREFIX = "Top ";
