import { randomUUID } from "node:crypto";
import {
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { withCorrelationId } from "../correlation.js";
import { log } from "../log.js";

/** Work the bot does on its own clock instead of in response to an event. */
export interface ScheduledJob {
  /** Identifies the job in logs and correlation IDs (`job:<name>:<uuid>`). */
  name: string;
  /** Time between runs; the first run is one interval after start. */
  intervalMs: number;
  run: () => Promise<void>;
}

/**
 * Runs every registered {@link ScheduledJob} on its interval. A provider
 * registers its job in `onModuleInit`; the timers start once the whole
 * application is up.
 *
 * Each run gets a correlation ID of its own, a run that throws is logged and
 * the job stays scheduled, and a tick is skipped while the previous run of
 * the same job is still going. State lives in this process: jobs must not
 * assume they ran on schedule across a restart.
 */
@Injectable()
export class SchedulerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly jobs = new Map<string, ScheduledJob>();
  private readonly running = new Set<string>();
  private timers: NodeJS.Timeout[] = [];

  register(job: ScheduledJob): void {
    if (this.jobs.has(job.name)) throw new Error(`duplicate scheduled job "${job.name}"`);
    this.jobs.set(job.name, job);
  }

  onApplicationBootstrap(): void {
    for (const job of this.jobs.values()) {
      const timer = setInterval(() => void this.run(job), job.intervalMs);
      // A pending tick must not keep the process alive on shutdown.
      timer.unref();
      this.timers.push(timer);
    }
  }

  onApplicationShutdown(): void {
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
  }

  private async run(job: ScheduledJob): Promise<void> {
    if (this.running.has(job.name)) {
      log.info("job: skipped, previous run still going", { job: job.name });
      return;
    }
    this.running.add(job.name);
    await withCorrelationId(`job:${job.name}:${randomUUID()}`, async () => {
      const startedAt = Date.now();
      try {
        await job.run();
        log.info("job: done", { job: job.name, durationMs: Date.now() - startedAt });
      } catch (err) {
        log.exception(err, { job: job.name });
      }
    });
    this.running.delete(job.name);
  }
}
