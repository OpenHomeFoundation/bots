import { afterEach, beforeEach } from "vitest";
import { resetCachedBranchFiles } from "../src/github/helpers/branch-file.js";
import { resetItemLocks } from "../src/github/item-lock.js";
import { resetTopRanking } from "../src/github/manifests/home-assistant-core/rules/integration-top-rank.js";
// Importing the guard silences src/log.js for the whole run (see the module).
import { verifyLogGuard } from "./helpers/log-guard.js";

// The branch file caches span deliveries in production; each test case must see
// the files it serves, not the previous case's.
beforeEach(resetCachedBranchFiles);
beforeEach(resetTopRanking);

// Lock queues span deliveries in production; a case must not wait on another's.
beforeEach(resetItemLocks);

// A warn/error/exception log a test didn't declare is a failure.
afterEach(verifyLogGuard);
