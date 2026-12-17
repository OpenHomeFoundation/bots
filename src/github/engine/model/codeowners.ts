import type { Octokit } from "@octokit/rest";

// Read-only: a parsed file is shared by every dispatch until the file changes.
export interface CodeOwnersEntry {
  readonly pattern: string;
  readonly owners: readonly string[];
  readonly line: number;
}

/**
 * A parsed CODEOWNERS file. A path is owned by a line naming it or one of its
 * folders, so those lines are looked up by name; only wildcard lines are
 * tested one by one.
 */
export interface CodeOwners {
  /** Lines without wildcards, by pattern: no leading `/`, {@link ANYWHERE} in front of unrooted ones. */
  named: ReadonlyMap<string, CodeOwnersEntry>;
  wildcards: readonly { entry: CodeOwnersEntry; regex: RegExp }[];
}

const ANYWHERE = "**/";

export function parseCodeOwners(content: string): CodeOwners {
  const named = new Map<string, CodeOwnersEntry>();
  const wildcards: { entry: CodeOwnersEntry; regex: RegExp }[] = [];

  content.split("\n").forEach((text, idx) => {
    const [pattern, ...owners] = text.split("#")[0].trim().split(/\s+/);
    if (!pattern) return;
    const entry = { pattern, owners, line: idx + 1 };
    // A `/` before the end roots the pattern; without one it matches at any depth.
    const rooted = pattern.slice(0, -1).includes("/");
    const key = pattern.replace(/^\//, "");
    if (/[*?]/.test(pattern)) {
      wildcards.push({ entry, regex: globToRegex(key, rooted) });
    } else {
      named.set(rooted ? key : ANYWHERE + key, entry);
    }
  });

  return { named, wildcards };
}

/** The last line of the file that covers `path`; later lines take precedence. */
export function matchCodeOwners(path: string, codeowners: CodeOwners): CodeOwnersEntry | undefined {
  const folders = path.split("/");
  const names = [path, ANYWHERE + folders.pop()];
  let folder = "";
  for (const segment of folders) {
    folder += `${segment}/`;
    names.push(folder, `${ANYWHERE}${segment}/`);
  }

  let match: CodeOwnersEntry | undefined;
  for (const entry of [
    ...names.map((name) => codeowners.named.get(name)),
    ...codeowners.wildcards.filter(({ regex }) => regex.test(path)).map(({ entry }) => entry),
  ]) {
    if (entry && entry.line > (match?.line ?? 0)) match = entry;
  }
  return match;
}

function globToRegex(pattern: string, rooted: boolean): RegExp {
  const body = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "{{GLOBSTAR}}")
    .replace(/\*/g, "[^/]*")
    .replace(/{{GLOBSTAR}}/g, ".*")
    .replace(/\?/g, "[^/]");

  // Per the CODEOWNERS spec, a pattern ending with `/` matches the directory
  // and everything under it.
  return new RegExp(`${rooted ? "^" : "(^|/)"}${body}${pattern.endsWith("/") ? "" : "$"}`);
}

// --- Fetching (the parsing above is pure and done once per fetched version) ---

const CODEOWNERS_TTL_MS = 5 * 60 * 1000;

/**
 * Process-wide CODEOWNERS cache (the file is ~100 KB and rarely changes).
 * Within the TTL the cached copy is served without any request; after it, an
 * If-None-Match revalidation lets GitHub answer 304 — no body, and 304s don't
 * count against the rate limit — unless the file actually changed.
 */
const codeownersByRepo = new Map<
  string,
  { etag: string; owners: CodeOwners | null; fetchedAt: number }
>();

/** Per-dispatch in-flight dedupe slot for the CODEOWNERS fetch. */
export interface CodeownersReads {
  inflight?: Promise<CodeOwners | null>;
}

export function createCodeownersReads(): CodeownersReads {
  return {};
}

/**
 * The parsed CODEOWNERS file at HEAD, or null if the repo has none. The
 * module cache spans deliveries; `reads` dedupes concurrent fetches within one
 * dispatch. Fetch failures (auth, rate limit, network) propagate to the caller.
 */
export function readCodeowners(
  github: Octokit,
  repo: { owner: string; name: string; fullName: string },
  reads: CodeownersReads,
): Promise<CodeOwners | null> {
  if (!reads.inflight) {
    reads.inflight = fetchCodeowners(github, repo).catch((err) => {
      reads.inflight = undefined;
      if ((err as { status?: number }).status === 404) return null;
      throw err;
    });
  }
  return reads.inflight;
}

async function fetchCodeowners(
  github: Octokit,
  repo: { owner: string; name: string; fullName: string },
): Promise<CodeOwners | null> {
  const cached = codeownersByRepo.get(repo.fullName);
  if (cached && Date.now() - cached.fetchedAt < CODEOWNERS_TTL_MS) return cached.owners;

  try {
    const res = await github.repos.getContent({
      owner: repo.owner,
      repo: repo.name,
      path: "CODEOWNERS",
      ...(cached ? { headers: { "if-none-match": cached.etag } } : {}),
    });
    const owners =
      "content" in res.data
        ? parseCodeOwners(
            new TextDecoder().decode(
              Uint8Array.from(atob(res.data.content), (c) => c.charCodeAt(0)),
            ),
          )
        : null;
    const etag = (res.headers as { etag?: string } | undefined)?.etag;
    if (etag) {
      codeownersByRepo.set(repo.fullName, { etag, owners, fetchedAt: Date.now() });
    }
    return owners;
  } catch (err) {
    if ((err as { status?: number }).status === 304 && cached) {
      cached.fetchedAt = Date.now();
      return cached.owners;
    }
    throw err;
  }
}
