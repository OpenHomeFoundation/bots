import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Octokit } from "@octokit/rest";
import { logContext, withCorrelationId } from "../correlation.js";
import { ENV, type Env } from "../env.js";
import { log } from "../log.js";
import { SchedulerService } from "../scheduler/scheduler.service.js";
import { evaluateIssue, evaluatePR } from "./engine/evaluate.js";
import { type RegistryConfig, resolveRepo } from "./engine/types.js";
import { withItemLock } from "./item-lock.js";
import { OCTOKIT } from "./octokit.provider.js";
import { REGISTRY_CONFIG } from "./registry.provider.js";
import { sweeps } from "./sweeps/index.js";
import type { StaleItem, Sweep, SweepContext } from "./sweeps/types.js";

/**
 * Evaluations one run of a sweep may start. A full evaluation costs about a
 * dozen API calls, so this is what bounds a sweep that flags hundreds of
 * items at once; the rest come back on the next run.
 */
const MAX_EVALUATIONS_PER_RUN = 100;

type Repo = SweepContext["repo"];

/**
 * Runs the {@link Sweep}s: asks each one on its interval which items went
 * stale, per repository it applies to, and re-evaluates those on demand.
 */
@Injectable()
export class SweepService implements OnModuleInit {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(OCTOKIT) private readonly octokit: Octokit,
    @Inject(REGISTRY_CONFIG) private readonly registry: RegistryConfig,
    @Inject(SchedulerService) private readonly scheduler: SchedulerService,
  ) {}

  onModuleInit(): void {
    for (const sweep of sweeps) {
      this.scheduler.register({
        name: `sweep:${sweep.name}`,
        intervalMs: sweep.intervalMs,
        run: () => this.run(sweep),
      });
    }
  }

  async run(sweep: Sweep): Promise<void> {
    let budget = MAX_EVALUATIONS_PER_RUN;
    for (const repo of await this.repositories(sweep)) {
      // One repository's failure must not cost the others their run.
      try {
        budget = await this.runRepository(sweep, repo, budget);
      } catch (err) {
        log.exception(err, { sweep: sweep.name, repository: repo.fullName });
      }
    }
  }

  /** The installation's repositories the sweep applies to. */
  private async repositories(sweep: Sweep): Promise<Repo[]> {
    const installed = await this.octokit.paginate(
      this.octokit.apps.listReposAccessibleToInstallation,
      { per_page: 100 },
    );
    // By name: a rule built by a factory is a different object per manifest.
    const required = new Set((sweep.rules ?? []).map((rule) => rule.name));
    return installed
      .filter((repo) => !repo.archived && !repo.disabled)
      .map((repo) => ({ owner: repo.owner.login, name: repo.name, fullName: repo.full_name }))
      .filter(
        (repo) =>
          required.size === 0 ||
          resolveRepo(this.registry, repo).rules.some((rule) => required.has(rule.name)),
      );
  }

  /** Returns what is left of the run's evaluation budget. */
  private async runRepository(sweep: Sweep, repo: Repo, budget: number): Promise<number> {
    const { releaseBranches = [] } = resolveRepo(this.registry, repo);
    const stale = await sweep.stale({ github: this.octokit, repo, releaseBranches });
    const items = [...new Map(stale.map((item) => [item.number, item])).values()];
    const evaluated = items.slice(0, budget);
    for (const item of evaluated) await this.evaluate(sweep, repo, item);

    log.info("sweep: done", {
      sweep: sweep.name,
      repository: repo.fullName,
      stale: items.length,
      evaluated: evaluated.length,
    });
    return budget - evaluated.length;
  }

  private async evaluate(sweep: Sweep, repo: Repo, item: StaleItem): Promise<void> {
    const ref = { owner: repo.owner, repo: repo.name, number: item.number };
    const key = `${repo.fullName}#${item.number}`;
    const run = item.kind === "pull_request" ? evaluatePR : evaluateIssue;
    // A log context of its own keeps the item's identity off the run's
    // remaining log lines.
    const correlationId = String(logContext()?.correlationId ?? `sweep:${sweep.name}`);
    try {
      await withCorrelationId(correlationId, () =>
        withItemLock(key, () => run(this.env, this.registry, this.octokit, ref)),
      );
    } catch (err) {
      log.exception(err, { sweep: sweep.name, target: key });
    }
  }
}
