import { log } from "../../../../log.js";
import { getEntityPlatforms } from "../../../engine/model/component-registry.js";
import type { ListPullRequestFiles } from "../../../engine/model/pull-request.js";

const FILE_TYPES = [
  "core",
  "auth",
  "auth_providers",
  "backports",
  "brands",
  "generated",
  "scripts",
  "helpers",
  "util",
  "test",
  "services",
  "component",
  "platform",
  "tooling",
] as const;

/** Root folders holding the repo's own tooling rather than Home Assistant code. */
const TOOLING_ROOTS = new Set(["mypy_plugins", "packages", "script"]);

/** Dot-folders (`.github`, `.claude`, ...) only ever hold CI and editor or agent config. */
function isToolingRoot(folder: string): boolean {
  return folder.startsWith(".") || TOOLING_ROOTS.has(folder);
}

/** Lock files written by `gh aw compile` and `gh actions-lock`. */
const GENERATED_LOCK = /(\.lock(\.yml)?|-lock\.json)$/;

export type FileType = (typeof FILE_TYPES)[number] | null;

const FILE_TYPE_SET: Set<string> = new Set(FILE_TYPES);

function asFileType(value: string): FileType {
  return FILE_TYPE_SET.has(value) ? (value as FileType) : null;
}

export class ParsedPath {
  readonly file: ListPullRequestFiles[0];
  type: FileType = null;
  component: string | null = null;
  platform: string | null = null;

  // The default is for callers that only read `component`, which comes from the path alone.
  constructor(file: ListPullRequestFiles[0], entityPlatforms: Set<string> = new Set()) {
    this.file = file;
    const parts = file.filename.split("/");
    const rootFolder = parts.length > 1 ? parts.shift() : undefined;

    if (rootFolder && isToolingRoot(rootFolder)) {
      // Generated code stays untyped, like homeassistant/generated/.
      if (parts.includes("generated") || GENERATED_LOCK.test(file.filename)) return;
      this.type = parts[1] === "tests" ? "test" : "tooling";
      return;
    }

    if (!rootFolder || !["tests", "homeassistant"].includes(rootFolder)) {
      return;
    }

    const subfolder = parts.shift();
    if (!subfolder) return;

    if (!["components", "fixtures", "generated"].includes(subfolder)) {
      // `subfolder` is a file sitting directly in the root folder.
      if (parts.length === 0) {
        this.type = "core";
      } else if (rootFolder === "tests") {
        this.type = asFileType(subfolder) ?? "test";
      } else {
        const validated = asFileType(subfolder);
        if (validated === null) {
          log.warn("parse-path: unrecognized top-level subfolder; FileType set to null", {
            subfolder,
            file: file.filename,
          });
        }
        this.type = validated;
      }
      return;
    }

    if (parts.length < 2) return;

    this.component = parts.shift() ?? null;
    if (!this.component) return;
    let filename = parts[0].replace(".py", "");

    if (rootFolder === "tests") {
      this.type = "test";
      filename = filename.replace("test_", "");
      if (entityPlatforms.has(filename)) {
        this.platform = filename;
      }
    } else if (filename === "services.yaml") {
      this.type = "services";
    } else if (entityPlatforms.has(filename)) {
      this.type = "platform";
      this.platform = filename;
    } else {
      this.type = "component";
    }
  }

  get additions() {
    return this.file.additions;
  }

  get deletions() {
    return this.file.deletions;
  }

  get status() {
    return this.file.status;
  }

  get path() {
    return this.file.filename;
  }

  get filename() {
    return this.path.split("/").pop() ?? this.path;
  }
}

/**
 * Parse a PR's changed files into ParsedPath[], resolving the entity-platform
 * set (fetched from core, cached).
 */
export async function parseFiles(files: ListPullRequestFiles): Promise<ParsedPath[]> {
  const entityPlatforms = await getEntityPlatforms();
  return files.map((file) => new ParsedPath(file, entityPlatforms));
}
