import type { Octokit } from "@octokit/rest";
import { log } from "../../../log.js";

const TEAM_TTL_MS = 15 * 60 * 1000;

/**
 * Cross-event team-roster cache (org-internal teams like @home-assistant/core
 * change rarely). Keyed by client so each test's mock Octokit gets its own
 * cache; production uses one long-lived client, so entries span deliveries.
 */
const teamsByClient = new WeakMap<Octokit, Map<string, { members: string[]; fetchedAt: number }>>();

/**
 * Per-dispatch dedupe: in-flight team fetches and membership checks. Unlike
 * team rosters, membership is deliberately not cached across dispatches — each
 * delivery re-checks it, so a member who leaves stops counting immediately.
 * The last answer only stands in for a lookup that failed.
 */
export interface OrgReads {
  teams: Map<string, Promise<string[]>>;
  members: Map<string, Promise<boolean>>;
}

export function createOrgReads(): OrgReads {
  return { teams: new Map(), members: new Map() };
}

/**
 * Logins GitHub last confirmed as members, per client like the team rosters.
 * Only read when a lookup fails.
 */
const confirmedByClient = new WeakMap<Octokit, Set<string>>();

/**
 * Whether the login is an organization member. A failed lookup answers what
 * GitHub said last, so an outage doesn't turn a member into an outsider;
 * false when it never answered for this login.
 */
export function isOrgMember(
  github: Octokit,
  org: string,
  login: string,
  reads: OrgReads,
): Promise<boolean> {
  let inflight = reads.members.get(login);
  if (!inflight) {
    let confirmed = confirmedByClient.get(github);
    if (!confirmed) {
      confirmed = new Set();
      confirmedByClient.set(github, confirmed);
    }
    const member = `${org}/${login}`;
    inflight = github.orgs
      .checkMembershipForUser({ org, username: login })
      .then(() => {
        confirmed.add(member);
        return true;
      })
      .catch((err: { status?: number }) => {
        // 404: not a member; 302: the requester may not ask about this org.
        if (err.status === 404 || err.status === 302) {
          confirmed.delete(member);
          return false;
        }
        log.warn("isOrgMember: fetch failed", { org, login, error: String(err) });
        reads.members.delete(login);
        return confirmed.has(member);
      });
    reads.members.set(login, inflight);
  }
  return inflight;
}

/** Member logins of a team; empty on fetch failure. */
export function readTeamMembers(
  github: Octokit,
  org: string,
  teamSlug: string,
  reads: OrgReads,
): Promise<string[]> {
  let shared = teamsByClient.get(github);
  if (!shared) {
    shared = new Map();
    teamsByClient.set(github, shared);
  }
  const key = `${org}/${teamSlug}`;
  const cached = shared.get(key);
  if (cached && Date.now() - cached.fetchedAt < TEAM_TTL_MS) {
    return Promise.resolve(cached.members);
  }

  let inflight = reads.teams.get(teamSlug);
  if (!inflight) {
    inflight = github
      .paginate(github.teams.listMembersInOrg, { org, team_slug: teamSlug, per_page: 100 })
      .then((data) => {
        const members = data.map((m) => m.login);
        shared.set(key, { members, fetchedAt: Date.now() });
        return members;
      })
      .catch((err) => {
        log.warn("readTeamMembers: fetch failed", { org, team: teamSlug, error: String(err) });
        reads.teams.delete(teamSlug);
        return [];
      });
    reads.teams.set(teamSlug, inflight);
  }
  return inflight;
}

/**
 * Expand a CODEOWNERS-style owner list (users and `@org/team` refs) into
 * user logins. Logins are compared as spelled, so owner lists must use GitHub's casing.
 */
export async function expandTeamRefs(
  github: Octokit,
  org: string,
  usersAndTeams: readonly string[],
  reads: OrgReads,
): Promise<string[]> {
  const teamPrefix = `${org}/`;
  const expanded: string[] = [];
  for (const entry of usersAndTeams) {
    const name = entry.replace(/^@/, "");
    if (name.startsWith(teamPrefix)) {
      expanded.push(...(await readTeamMembers(github, org, name.slice(teamPrefix.length), reads)));
    } else {
      expanded.push(name);
    }
  }
  return expanded;
}
