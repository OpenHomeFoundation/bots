import { describe, expect, it } from "vitest";
import { registryConfig } from "../../../src/github/manifests/index.js";

const names = (items: readonly { name: string }[]) => items.map((item) => item.name);

describe("home-assistant/frontend", () => {
  it("runs a quiet dashboard with linked PR and blocking label rules", () => {
    const config = registryConfig.repositories["home-assistant/frontend"];

    expect(config.dashboard).toBe("quiet");
    expect(names(config.rules)).toEqual(
      expect.arrayContaining([
        "belongs-together",
        "poke-linked",
        "follow-parent",
        "blocking-labels",
      ]),
    );
    expect(names(config.commands)).toEqual(["update", "ignore", "unignore"]);
  });
});
