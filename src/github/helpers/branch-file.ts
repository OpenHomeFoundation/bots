import { log } from "../../log.js";
import { fetchWithTimeout } from "../../util/fetch.js";

// Long: sized for files that change only by PR, such as core's on dev. Every
// reader re-evaluates on later events, so a stale read corrects itself.
const HIT_TTL_MS = 6 * 60 * 60 * 1000;

// Short: a missing or unusable file may be fixed on the branch any minute, and
// must not stay invisible for six hours.
const MISS_TTL_MS = 5 * 60 * 1000;

// Core's domain grammar. Callers pass user input (command arguments, link
// segments, directory names, labels), which otherwise ends up in the URL.
const DOMAIN = /^[a-z0-9_]+$/;

const resets: (() => void)[] = [];

/**
 * A cached reader for files on one branch of a public repository (`repo` is
 * `owner/name`); a private one reads as all misses, since the fetch is
 * unauthenticated. `read` turns a successful response into the value
 * (undefined when it is not usable). Cached across deliveries, one entry per
 * path; concurrent readers share one fetch. Only a 404 counts as a miss: any
 * other failure keeps the last good value and is not cached. Paths end up in
 * the URL, so callers validate what they build them from. Call once per kind
 * of file, at module scope.
 */
export function cachedBranchFile<T>(
  repo: string,
  ref: string,
  read: (res: Response, path: string) => Promise<T | undefined>,
): (path: string) => Promise<T | undefined> {
  const byPath = new Map<string, { value?: T; fetchedAt: number }>();
  const inflight = new Map<string, Promise<T | undefined>>();
  resets.push(() => {
    byPath.clear();
    inflight.clear();
  });

  async function fetchFromBranch(path: string): Promise<T | undefined> {
    let value: T | undefined;
    try {
      const res = await fetchWithTimeout(
        `https://raw.githubusercontent.com/${repo}/${ref}/${path}`,
      );
      if (res.ok) value = await read(res, path);
      else if (res.status !== 404) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      log.warn("cachedBranchFile: fetch failed", { repo, ref, path, error: String(err) });
      // Uncached: a transient failure must not pin a miss.
      return byPath.get(path)?.value;
    }
    byPath.set(path, { value, fetchedAt: Date.now() });
    return value;
  }

  return (path) => {
    const cached = byPath.get(path);
    if (cached) {
      const ttl = cached.value === undefined ? MISS_TTL_MS : HIT_TTL_MS;
      if (Date.now() - cached.fetchedAt < ttl) return Promise.resolve(cached.value);
    }

    let pending = inflight.get(path);
    if (!pending) {
      pending = fetchFromBranch(path).finally(() => inflight.delete(path));
      inflight.set(path, pending);
    }
    return pending;
  };
}

/**
 * A cached reader for one file in every integration directory on core's dev
 * branch, e.g. `manifest.json`; see `cachedBranchFile`. Undefined for
 * anything that is not a domain.
 */
export function devComponentFile<T>(
  file: string,
  read: (res: Response, path: string) => Promise<T | undefined>,
): (domain: string) => Promise<T | undefined> {
  const fetchFile = cachedBranchFile("home-assistant/core", "dev", read);
  return (domain) =>
    DOMAIN.test(domain)
      ? fetchFile(`homeassistant/components/${domain}/${file}`)
      : Promise.resolve(undefined);
}

/** Test hook: drop every cache so a case sees the files it serves. */
export function resetCachedBranchFiles(): void {
  for (const reset of resets) reset();
}
