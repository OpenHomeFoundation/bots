import { describe, expect, it } from "vitest";
import { dispatch } from "../../../src/github/engine/dispatch.js";
import { evaluatedSince, recordEvaluation } from "../../../src/github/engine/evaluations.js";
import { EventType } from "../../../src/github/engine/event.js";
import { createFakeGitHub, createMockContext } from "../helpers/mock-context.js";

const KEY = "home-assistant/core#1";

describe("evaluations", () => {
  it("knows whether an item was evaluated since a point in time", () => {
    expect(evaluatedSince(KEY, 0)).toBe(false);

    recordEvaluation(KEY, 1_000);

    expect(evaluatedSince(KEY, 1_000)).toBe(true);
    expect(evaluatedSince(KEY, 1_001)).toBe(false);
    expect(evaluatedSince("home-assistant/core#2", 0)).toBe(false);
  });

  it("forgets evaluations older than an hour", () => {
    const hour = 60 * 60 * 1000;
    recordEvaluation(KEY, 1_000);
    recordEvaluation("home-assistant/core#2", 2_000);

    recordEvaluation("home-assistant/core#3", 1_000 + hour);

    expect(evaluatedSince(KEY, 0)).toBe(false);
    expect(evaluatedSince("home-assistant/core#2", 0)).toBe(true);
  });

  it.each([
    [EventType.ON_DEMAND, true],
    [EventType.PULL_REQUEST_SYNCHRONIZE, false],
  ])("a %s dispatch counts as an evaluation: %s", async (eventType, counts) => {
    const before = Date.now();
    const context = createMockContext({
      eventType,
      github: createFakeGitHub(),
      registry: { repositories: { "home-assistant/core": { rules: [], commands: [] } } },
    });

    await dispatch(context);

    expect(evaluatedSince(`home-assistant/core#${context.number}`, before)).toBe(counts);
  });
});
