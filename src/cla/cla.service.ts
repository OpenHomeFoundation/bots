import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { Octokit } from "@octokit/rest";
import { ENV, type Env } from "../env.js";
import { evaluatePR } from "../github/engine/evaluate.js";
import type { RegistryConfig } from "../github/engine/types.js";
import { SharedLabel } from "../github/labels.js";
import { OCTOKIT } from "../github/octokit.provider.js";
import { REGISTRY_CONFIG } from "../github/registry.provider.js";
import { log } from "../log.js";
import { type ItemRef, slugOf } from "../util/item-ref.js";
import type { ClaSignature, ClaStore } from "./store.js";
import { CLA_STORE } from "./store.provider.js";

/**
 * The HTTP half of the CLA flow, posted to by the sign form on
 * home-assistant.io: record the signature, then re-evaluate the waiting PRs
 * so the CLA check flips to passing.
 *
 * Bodies are validated here, not in pipes — the sign form relies on these
 * exact status/JSON contracts, so errors go out via `HttpException(body,
 * status)` with the same shapes as before the NestJS port.
 */

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}

@Injectable()
export class ClaService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(OCTOKIT) private readonly octokit: Octokit,
    @Inject(CLA_STORE) private readonly store: ClaStore | undefined,
    @Inject(REGISTRY_CONFIG) private readonly registry: RegistryConfig,
  ) {}

  async sign(payload: unknown, ipAddress: string, userAgent: string): Promise<{ message: string }> {
    const store = this.store;
    if (!store) {
      log.info("cla: sign rejected", { reason: "store not configured" });
      throw new HttpException({ message: "CLA sign flow is not configured" }, 503);
    }

    const body = asRecord(payload);
    if (!body || typeof body.github_username !== "string" || !body.github_username) {
      log.info("cla: sign rejected", { reason: "missing github_username" });
      throw new HttpException({ message: "Missing required data in payload" }, 400);
    }
    const login = body.github_username;

    const pending = await store.getPendingSigner(login);
    if (!pending) {
      // Rejections go out as HttpExceptions, which the exception filter
      // deliberately doesn't log — this line is the only trace of "I signed
      // but the bot didn't notice" support cases.
      log.info("cla: sign rejected", { login, reason: "no pending request" });
      throw new HttpException(
        {
          message:
            `No pending request found for ${login}. Are you signing the CLA with the same ` +
            `GitHub user that opened the Pull Request or created its commits?`,
        },
        400,
      );
    }

    const signature: ClaSignature = {
      ...Object.fromEntries(
        Object.entries(body).filter(([, v]) => typeof v === "string") as [string, string][],
      ),
      github_username: login,
      received_at: new Date().toISOString(),
      ip_address: ipAddress,
      user_agent: userAgent,
    };
    await store.recordSignature(signature);
    await store.deletePendingSigner(login);
    log.info("cla: signature recorded", {
      login,
      repository: `${pending.owner}/${pending.repo}`,
      number: pending.number,
    });

    // The pending entry holds only the newest PR, but also one the signer has
    // commits in without having opened it, which a search can't find.
    const waiting = new Map(
      [pending, ...(await this.openPullRequests(pending.owner, login))].map((ref) => [
        `${slugOf(ref)}#${ref.number}`,
        ref,
      ]),
    );
    await Promise.all([...waiting.values()].map((ref) => this.recheck(ref)));

    return { message: "ok" };
  }

  /** The signer's own open PRs that miss a signature. */
  private async openPullRequests(org: string, login: string): Promise<ItemRef[]> {
    try {
      const { data } = await this.octokit.search.issuesAndPullRequests({
        q: `is:pr is:open org:${org} author:${login} label:${SharedLabel.CLA_NEEDED}`,
        per_page: 100,
      });
      return data.items.map(({ repository_url, number }) => {
        const [owner, repo] = repository_url.split("/").slice(-2);
        return { owner, repo, number };
      });
    } catch (err) {
      log.warn("CLA sign: searching the signer's PRs failed", { login, error: String(err) });
      return [];
    }
  }

  private async recheck(ref: ItemRef): Promise<void> {
    try {
      await evaluatePR(this.env, this.registry, this.octokit, ref);
    } catch (err) {
      log.warn("CLA sign: post-signature re-evaluation failed", {
        repository: slugOf(ref),
        number: ref.number,
        error: String(err),
      });
    }
  }

  /** OAuth code exchange backing the sign form's GitHub login. */
  async authorize(payload: unknown): Promise<Record<string, unknown>> {
    if (!this.env.CLA_SIGN_CLIENT_ID || !this.env.CLA_SIGN_CLIENT_SECRET) {
      log.info("cla: authorize rejected", { reason: "OAuth credentials not configured" });
      throw new HttpException({ message: "CLA sign flow is not configured" }, 503);
    }

    const body = asRecord(payload);
    if (!body || typeof body.code !== "string" || !body.code) {
      log.info("cla: authorize rejected", { reason: "missing code" });
      throw new HttpException({ message: "Missing required data in payload" }, 400);
    }

    // Params go in the form body, not the query string — request URLs end up
    // in telemetry (Sentry http spans) and intermediary logs.
    const params = new URLSearchParams({
      code: body.code,
      client_id: this.env.CLA_SIGN_CLIENT_ID,
      client_secret: this.env.CLA_SIGN_CLIENT_SECRET,
    });
    const resp = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: params,
    });
    const data = (await resp.json()) as Record<string, unknown>;
    if (!resp.ok || "error" in data) {
      // Usually an expired/reused code (user-side), but the same shape covers
      // a misconfigured client secret — warn so operators see it.
      log.warn("cla: authorize failed", {
        status: resp.status,
        error: String(data.error_description ?? data.error ?? "unknown"),
      });
      throw new HttpException(
        { message: (data.error_description as string) ?? "Could not authorize" },
        400,
      );
    }
    return data;
  }
}
