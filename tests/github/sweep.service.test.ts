import { beforeEach, describe, expect, it, vi } from "vitest";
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
    "home-assistant/core": {
      rules: [alpha, rule("other")],
      commands: [],
      releaseBranches: ["rc", "master"],
    },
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

    it("hands the sweep each repository's release branches", async () => {
      const { service, sweep, stale } = setup({ rules: [alpha, beta] });
      await service.run(sweep);
      expect(stale.mock.calls.map(([context]) => context.releaseBranches)).toEqual([
        ["rc", "master"],
        [],
      ]);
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

    it("evaluates an item again on every run that returns it", async () => {
      const { service, sweep, stale } = setup();
      stale.mockResolvedValue(prs(1));

      await service.run(sweep);
      await service.run(sweep);

      expect(evaluated()).toEqual([1, 1]);
    });
  });
});
