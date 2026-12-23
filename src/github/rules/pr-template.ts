import type { ItemRef } from "../../util/item-ref.js";
import { extractAllLinks, extractTasks, MAX_LINE } from "../../util/pr-body.js";
import { EventType } from "../engine/event.js";
import type { RuleContext } from "../engine/model/rule-context.js";
import { type CheckOutcome, check } from "../engine/rule.js";
import type { Rule } from "../engine/types.js";

/**
 * What the bot reads from a repo's PR template, written by hand in the repo's
 * manifest folder with `definePRTemplate`. It names the sections and
 * checkboxes the bot checks or a rule reads; the rest of the template is not
 * checked.
 *
 * Rules never name template text. They read a section or checkbox by its
 * property name, so every use can be found and a removed one fails the type
 * check. When the template rewords a heading or box, the earlier wording
 * moves to `aliases`, so PRs opened before the change still match.
 */
export interface PRTemplate<S extends PRTemplateSections = PRTemplateSections> {
  readonly sections: S;
  /** Reads a PR description through the template. */
  read(body: string | null): PRDescription<S>;
}

export type PRTemplateSections = Readonly<Record<string, PRTemplateSection>>;

export interface PRTemplateSection {
  readonly heading: string;
  /** Earlier headings of the section. */
  readonly aliases?: readonly string[];
  /** Contributors may remove the section. */
  readonly optional?: boolean;
  /** All of the section's checkboxes, when a rule reads any of them. */
  readonly checkboxes?: Readonly<Record<string, PRTemplateCheckbox>>;
}

export interface PRTemplateCheckbox {
  /** The checkbox's text, as the template has it. */
  readonly text: string;
  /** Earlier wordings of the box. */
  readonly aliases?: readonly string[];
  /** Whatever rules need to know about the box, such as the label it stands for. */
  readonly data?: unknown;
}

/** A PR description: every section and checkbox of the template, as the PR has it. */
export type PRDescription<S extends PRTemplateSections = PRTemplateSections> = {
  readonly [K in keyof S]: {
    /** The section's text, without template comments; undefined when the section is gone. */
    readonly text: string | undefined;
    /** The issues and PRs it references by URL or as `owner/repo#123`. */
    readonly links: ItemRef[];
    readonly checkboxes: S[K] extends {
      checkboxes: infer B extends Readonly<Record<string, PRTemplateCheckbox>>;
    }
      ? { readonly [N in keyof B]: B[N] & { readonly ticked: boolean } }
      : Record<never, never>;
  };
};

type HandledEvent =
  | EventType.PULL_REQUEST_OPENED
  | EventType.PULL_REQUEST_REOPENED
  | EventType.PULL_REQUEST_EDITED
  | EventType.PULL_REQUEST_SYNCHRONIZE
  | EventType.ON_DEMAND;

// `s`: a line can hold a lone carriage return, and a pattern that fails there backtracks.
const HEADING_PATTERN = /^ {0,3}(#{1,6})\s+(.*)$/s;
const FENCE_PATTERN = /^ {0,3}(`{3,}|~{3,})(.*)$/s;

/** Case, surrounding whitespace and a trailing colon don't make a heading different. */
function normalize(heading: string): string {
  return heading.trim().replace(/:$/, "").trim().toLowerCase();
}

/**
 * Checkbox text without link targets, emphasis and case, so a restyled box
 * still matches. Strike-through stays: a struck-through box does not apply.
 */
function plainText(text: string): string {
  return text
    .replace(/\]\([^)]*\)|\]\[[^\]]*\]/g, "")
    .replace(/[[\]*`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

type Heading = { level: number; name: string };
type Line = { text: string; heading?: Heading };

/** The body without its `<!-- -->` comments. A scan, as a pattern is slow on a body of comment openers. */
function stripComments(body: string): string {
  const kept: string[] = [];
  let at = 0;
  for (;;) {
    const start = body.indexOf("<!--", at);
    const end = start === -1 ? -1 : body.indexOf("-->", start + 4);
    if (end === -1) return kept.join("") + body.slice(at);
    kept.push(body.slice(at, start));
    at = end + 3;
  }
}

function headingOf(line: string): Heading | undefined {
  const match = HEADING_PATTERN.exec(line);
  if (!match) return undefined;
  let end = match[2].trimEnd().length;
  while (match[2][end - 1] === "#") end--;
  return { level: match[1].length, name: normalize(match[2].slice(0, end)) };
}

/** Tracks fenced code blocks: a block ends at a fence of its own kind and at least its length. */
function fenceTracker(): (line: string) => boolean {
  let open: string | undefined;
  return (line) => {
    const [, fence, rest] = FENCE_PATTERN.exec(line) ?? [];
    if (!fence) return open !== undefined;
    if (open === undefined) {
      if (fence[0] === "~" || !rest.includes("`")) open = fence;
      return open !== undefined;
    }
    if (fence[0] === open[0] && fence.length >= open.length && !rest.trim()) open = undefined;
    return true;
  };
}

/**
 * Splits a PR body into its headed sections, keyed by normalized heading.
 * Template comments are stripped first: they hold the template's own
 * instructions, so a section with only its comment left is still empty.
 * A section runs until the next heading of the same or a higher level, so
 * text under a subheading (`### Details` inside `## Proposed change`) still
 * counts as the parent's content; the subheading lines themselves don't.
 * Lines inside fenced code blocks are never headings.
 */
export function parseSections(body: string | null): Map<string, string> {
  return parse(body).sections;
}

/** The sections, and how often each heading is there: a template pasted twice repeats them. */
function parse(body: string | null): {
  sections: Map<string, string>;
  counts: Map<string, number>;
} {
  const sections = new Map<string, string>();
  const counts = new Map<string, number>();
  if (!body) return { sections, counts };

  const inFence = fenceTracker();
  const lines: Line[] = stripComments(body)
    .split(/\r?\n/)
    .map((text) => ({ text, heading: inFence(text) ? undefined : headingOf(text) }));

  lines.forEach(({ heading }, start) => {
    if (!heading?.name) return;
    counts.set(heading.name, (counts.get(heading.name) ?? 0) + 1);
    if (sections.has(heading.name)) return;
    const content: string[] = [];
    for (const line of lines.slice(start + 1)) {
      if (line.heading && line.heading.level <= heading.level) break;
      if (!line.heading) content.push(line.text);
    }
    sections.set(heading.name, content.join("\n").trim());
  });
  return { sections, counts };
}

function tickedTexts(text: string | null): Set<string> {
  const ticked = extractTasks(text).filter(
    (task) => task.checked && task.description.length <= MAX_LINE,
  );
  return new Set(ticked.map((task) => plainText(task.description)));
}

function isTicked(box: PRTemplateCheckbox, ticked: Set<string>): boolean {
  return [box.text, ...(box.aliases ?? [])].some((text) => ticked.has(plainText(text)));
}

const namesOf = (section: PRTemplateSection) =>
  [section.heading, ...(section.aliases ?? [])].map(normalize);

function contentOf(section: PRTemplateSection, sections: Map<string, string>): string | undefined {
  return namesOf(section)
    .map((name) => sections.get(name))
    .find((content) => content !== undefined);
}

/** Rejects options the interfaces don't have, which inference would let through. */
type Only<T, Shape> = T & { readonly [K in Exclude<keyof T, keyof Shape>]: never };
type Checked<S extends PRTemplateSections> = {
  readonly [K in keyof S]: Only<S[K], PRTemplateSection> & {
    readonly checkboxes?: {
      readonly [N in keyof S[K]["checkboxes"]]: Only<S[K]["checkboxes"][N], PRTemplateCheckbox>;
    };
  };
};

export function definePRTemplate<const S extends PRTemplateSections>(
  sections: S & Checked<S>,
): PRTemplate<S> {
  return {
    sections,
    read: (body) => {
      const found = parseSections(body);
      const read = ([name, section]: [string, PRTemplateSection]) => {
        const text = contentOf(section, found);
        const ticked = tickedTexts(text ?? null);
        const checkboxes = Object.entries(section.checkboxes ?? {}).map(([box, checkbox]) => [
          box,
          { ...checkbox, ticked: isTicked(checkbox, ticked) },
        ]);
        return [
          name,
          {
            text,
            links: extractAllLinks(text ?? null),
            checkboxes: Object.fromEntries(checkboxes),
          },
        ];
      };
      return Object.fromEntries(Object.entries(sections).map(read)) as PRDescription<S>;
    },
  };
}

function list(headings: string[]): string {
  return headings.map((h) => `**${h}**`).join(", ");
}

export function prTemplate(config: {
  template: PRTemplate;
  /** Sections of the template that must also hold the contributor's own text. */
  requireContent?: readonly PRTemplateSection[];
}): Rule {
  const sections = Object.values(config.template.sections);
  const requireContent = new Set(config.requireContent);
  for (const section of requireContent) {
    if (!sections.includes(section)) {
      throw new Error(`requireContent: "${section.heading}" is not a section of the template.`);
    }
  }

  async function evaluate(ctx: RuleContext<HandledEvent>): Promise<CheckOutcome> {
    const { sections: found, counts } = parse(await ctx.target.body());
    const issues: string[] = [];
    for (const section of sections) {
      const content = contentOf(section, found);
      const copies = namesOf(section).reduce((sum, name) => sum + (counts.get(name) ?? 0), 0);
      if (content === undefined) {
        if (!section.optional) issues.push(`The **${section.heading}** section is missing.`);
      } else if (copies > 1) {
        issues.push(`The **${section.heading}** section is there more than once: please keep one.`);
      } else if (requireContent.has(section) && content === "") {
        issues.push(`The **${section.heading}** section is empty.`);
      }
    }

    if (issues.length === 0) {
      return { status: "pass", message: "The PR description follows the template." };
    }
    return {
      status: "fail",
      message: [
        "Please fill in the PR description using the template:",
        ...issues.map((i) => `- ${i}`),
      ].join("\n"),
    };
  }

  const asks = [
    `keep the template's ${list(sections.filter((s) => !s.optional).map((s) => s.heading))} sections`,
    ...sections.flatMap((s) => (requireContent.has(s) ? [`fill in **${s.heading}**`] : [])),
  ];

  return check({
    id: "pr-template",
    title: "PR description",
    description: `Requires the PR description to ${asks.join(", ")}.`,
    allowBots: false,
    events: [
      EventType.PULL_REQUEST_OPENED,
      EventType.PULL_REQUEST_REOPENED,
      EventType.PULL_REQUEST_EDITED,
      EventType.PULL_REQUEST_SYNCHRONIZE,
      EventType.ON_DEMAND,
    ],
    evaluate,
  });
}
