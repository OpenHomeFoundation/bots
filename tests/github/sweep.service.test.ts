import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordEvaluation } from "../../src/github/engine/evaluations.js";
import type { RegistryConfig, Rule } from "../../src/github/engine/types.js";
import { SweepService } from "../../src/github/sweep.service.js";
import { sweeps } from "../../src/github/sweeps/index.js";
import type { StaleItem, Sweep, SweepContext } from "../../src/github/sweeps/types.js";
import { expectLoggedErrors } from "../helpers/log-guard.js";
import { testEnv } from "./helpers/mock-context.js";

type Ref = { owner: string; repo: string; number: number };
const evaluatePR = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => undefined));
const evaluateIssue = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => undefined));
vi.mock("../../src/github/engine/evaluate.js", () => ({ evaluatePR, evaluateIssue }));

function rule(name: string): Rule {
  return { name, description: "", events: {} };
}
const alpha = rule("alpha");
const beta = rule("beta");

const registry: RegistryConfig = {
  repositories: {
    "home-assistant/core": { rules: [alpha, rule("other")], commands: [] },
    "home-assistant/frontend": { rules: [rule("other")], commands: [] },
  },
  orgs: { esphome: { rules: [beta], commands: [] } },
};

function installed(fullName: string, flags: { archived?: boolean; disabled?: boolean } = {}) {
  const [login, name] = fullName.split("/");
  return {
    owner: { login },
    name,
    full_name: fullName,
    archived: false,
    disabled: false,
    ...flags,
  };
}

const INSTALLED = [
  installed("home-assistant/core"),
  installed("home-assistant/frontend"),
  installed("esphome/esphome"),
  installed("home-assistant/attic", { archived: true }),
];

function prs(...numbers: number[]): StaleItem[] {
  return numbers.map((number) => ({ kind: "pull_request", number }));
}

function setup(overrides: Partial<Sweep> = {}) {
  const stale = vi.fn(async (_context: SweepContext): Promise<StaleItem[]> => []);
  const sweep: Sweep = {
    name: "test",
    description: "",
    intervalMs: 60_000,
    rules: [alpha],
    stale,
    ...overrides,
  };
  const github = {
    paginate: vi.fn(async () => INSTALLED),
    apps: { listReposAccessibleToInstallation: {} },
  };
  const scheduler = { register: vi.fn() };
  const service = new SweepService(testEnv, github as never, registry, scheduler as never);
  const repositories = () => stale.mock.calls.map(([context]) => context.repo.fullName);
  return { github, scheduler, service, sweep, stale, repositories };
}

function evaluated(): number[] {
  return evaluatePR.mock.calls.map(([, , , ref]) => (ref as Ref).number);
}

beforeEach(() => {
  evaluatePR.mockClear();
  evaluateIssue.mockClear();
});

describe("SweepService", () => {
  it("registers every sweep as a job on its interval", () => {
    const { scheduler, service } = setup();

    service.onModuleInit();

    expect(scheduler.register.mock.calls.map(([job]) => [job.name, job.intervalMs])).toEqual(
      sweeps.map((sweep) => [`sweep:${sweep.name}`, sweep.intervalMs]),
    );
  });

  describe("repositories", () => {
    it("runs where one of the sweep's rules is enabled", async () => {
      const { service, sweep, repositories } = setup();
      await service.run(sweep);
      expect(repositories()).toEqual(["home-assistant/core"]);
    });

    it("needs only one of several rules, org manifests included", async () => {
      const { service, sweep, repositories } = setup({ rules: [alpha, beta] });
      await service.run(sweep);
      expect(repositories()).toEqual(["home-assistant/core", "esphome/esphome"]);
    });

    it("matches a rule by name", async () => {
      const { service, sweep, repositories } = setup({ rules: [rule("alpha")] });
      await service.run(sweep);
      expect(repositories()).toEqual(["home-assistant/core"]);
    });

    it.each([
      ["no rule list", undefined],
      ["an empty rule list", []],
    ])("runs on every active repository with %s", async (_name, rules) => {
      const { service, sweep, repositories } = setup({ rules });
      await service.run(sweep);
      expect(repositories()).toEqual([
        "home-assistant/core",
        "home-assistant/frontend",
        "esphome/esphome",
      ]);
    });

    it("keeps going when one repository fails", async () => {
      const { service, sweep, stale } = setup({ rules: [] });
      expectLoggedErrors(); // the failed listing's exception log
      stale.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce(prs(7));

      await service.run(sweep);

      expect(evaluatePR).toHaveBeenCalledWith(testEnv, registry, expect.anything(), {
        owner: "home-assistant",
        repo: "frontend",
        number: 7,
      });
    });
  });

  describe("evaluation", () => {
    it("evaluates each returned item once, by its kind", async () => {
      const { service, sweep, stale } = setup();
      stale.mockResolvedValue([...prs(1, 2, 1), { kind: "issue", number: 3 }]);

      await service.run(sweep);

      expect(evaluated()).toEqual([1, 2]);
      expect(evaluateIssue.mock.calls.map(([, , , ref]) => (ref as Ref).number)).toEqual([3]);
    });

    it("keeps going when an evaluation throws", async () => {
      const { service, sweep, stale } = setup();
      expectLoggedErrors(); // the failed evaluation's exception log
      stale.mockResolvedValue(prs(1, 2));
      evaluatePR.mockRejectedValueOnce(new Error("boom"));

      await service.run(sweep);

      expect(evaluated()).toEqual([1, 2]);
    });

    it("leaves out an item evaluated since the sweep saw it", async () => {
      const { service, sweep, stale } = setup();
      stale.mockResolvedValue(prs(1, 2));
      evaluatePR.mockImplementationOnce(async () => {
        recordEvaluation("home-assistant/core#2", Date.now());
      });

      await service.run(sweep);

      expect(evaluated()).toEqual([1]);
    });

    it("does not count an evaluation from before the sweep looked", async () => {
      const { service, sweep, stale } = setup();
      recordEvaluation("home-assistant/core#1", Date.now() - 1);
      stale.mockResolvedValue(prs(1));

      await service.run(sweep);

      expect(evaluated()).toEqual([1]);
    });

    it("caps the evaluations of one run and picks up the rest on the next", async () => {
      const { service, sweep, stale } = setup({ rules: [] });
      const backlog = Array.from({ length: 120 }, (_, i) => i + 1);
      stale.mockImplementation(async () => prs(...backlog.filter((n) => !evaluated().includes(n))));

      await service.run(sweep);
      // The cap is the run's, not one repository's.
      expect(evaluated()).toEqual(backlog.slice(0, 100));

      await service.run(sweep);
      expect(evaluated()).toEqual(backlog);
    });

    it("backs off an item the evaluation does not fix", async () => {
      const { service, sweep, stale } = setup();
      stale.mockResolvedValue(prs(1));

      const runs: number[] = [];
      for (let run = 1; run <= 16; run++) {
        const before = evaluated().length;
        await service.run(sweep);
        if (evaluated().length > before) runs.push(run);
      }

      expect(runs).toEqual([1, 2, 4, 8, 16]);
    });

    it("starts over once the sweep stopped returning the item", async () => {
      const { service, sweep, stale } = setup();
      stale.mockResolvedValue(prs(1));
      await service.run(sweep);
      await service.run(sweep);

      stale.mockResolvedValueOnce([]);
      await service.run(sweep);
      await service.run(sweep);
      await service.run(sweep);

      expect(evaluated()).toEqual([1, 1, 1, 1]);
    });
  });
});
