import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logContext } from "../../src/correlation.js";
import { log } from "../../src/log.js";
import { SchedulerService } from "../../src/scheduler/scheduler.service.js";
import { expectLoggedErrors } from "../helpers/log-guard.js";

const MINUTE = 60_000;

let scheduler: SchedulerService;

beforeEach(() => {
  vi.useFakeTimers();
  scheduler = new SchedulerService();
});

afterEach(() => {
  scheduler.onApplicationShutdown();
  vi.useRealTimers();
});

describe("SchedulerService", () => {
  it("runs each job on its own interval, first after one interval", async () => {
    const fast = vi.fn(async () => {});
    const slow = vi.fn(async () => {});
    scheduler.register({ name: "fast", intervalMs: MINUTE, run: fast });
    scheduler.register({ name: "slow", intervalMs: 3 * MINUTE, run: slow });

    scheduler.onApplicationBootstrap();
    expect(fast).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    expect(fast).toHaveBeenCalledTimes(3);
    expect(slow).toHaveBeenCalledTimes(1);
  });

  it("runs a job under a correlation ID of its own", async () => {
    const ids: unknown[] = [];
    scheduler.register({
      name: "probe",
      intervalMs: MINUTE,
      run: async () => {
        ids.push(logContext()?.correlationId);
      },
    });

    scheduler.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(2 * MINUTE);

    expect(ids).toEqual([
      expect.stringMatching(/^job:probe:/),
      expect.stringMatching(/^job:probe:/),
    ]);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("skips a tick while the previous run is still going", async () => {
    let finish!: () => void;
    const run = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    scheduler.register({ name: "long", intervalMs: MINUTE, run });

    scheduler.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(run).toHaveBeenCalledTimes(1);

    finish();
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(run).toHaveBeenCalledTimes(2);
    finish();
  });

  it("logs a failed run and keeps the job scheduled", async () => {
    expectLoggedErrors(); // the failed run's exception log
    const error = new Error("boom");
    const run = vi.fn(async () => {}).mockRejectedValueOnce(error);
    scheduler.register({ name: "flaky", intervalMs: MINUTE, run });

    scheduler.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(2 * MINUTE);

    expect(log.exception).toHaveBeenCalledWith(error, { job: "flaky" });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("stops running jobs on shutdown", async () => {
    const run = vi.fn(async () => {});
    scheduler.register({ name: "job", intervalMs: MINUTE, run });

    scheduler.onApplicationBootstrap();
    scheduler.onApplicationShutdown();
    await vi.advanceTimersByTimeAsync(2 * MINUTE);

    expect(run).not.toHaveBeenCalled();
  });

  it("rejects a second job with the same name", () => {
    const job = { name: "job", intervalMs: MINUTE, run: async () => {} };
    scheduler.register(job);

    expect(() => scheduler.register(job)).toThrow('duplicate scheduled job "job"');
  });
});
