import { mergeConflictSweep } from "./merge-conflict.js";
import type { Sweep } from "./types.js";

/** Every sweep the scheduler asks. Add one by authoring it and listing it here. */
export const sweeps: Sweep[] = [mergeConflictSweep];
