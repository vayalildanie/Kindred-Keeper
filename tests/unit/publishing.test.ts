// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const REPO = "vayalildanie/Kindred-Keeper";
const read = (file: string) => (existsSync(file) ? readFileSync(file, "utf8") : "");

interface Step {
  uses?: string;
  run?: string;
  with?: Record<string, string>;
  env?: Record<string, string>;
}
interface Job {
  if?: string;
  needs?: string;
  environment?: { name: string };
  steps: Step[];
}
const jobs = (file: string): Record<string, Job> => parse(read(file))?.jobs ?? {};

/** Whether a job's `if:` lets this event through; GitHub's == and && read the same in JavaScript. */
const runs = (condition: string, github: object) => Boolean(new Function("github", `return ${condition}`)(github));

const afterTests = (change: object = {}) => ({
  event_name: "workflow_run",
  repository: REPO,
  ref: "refs/heads/main",
  event: { workflow_run: { conclusion: "success", event: "push", head_branch: "main", head_repository: { full_name: REPO }, ...change } },
});

describe.each([".github/workflows/pages.yml", ".github/workflows/cloudflare.yml"])("%s", (file) => {
  const build = () => jobs(file).build?.if ?? "true";

  it("publishes a push to main whose tests passed", () => expect(runs(build(), afterTests())).toBe(true));
  it("publishes by hand, from main only", () => {
    const byHand = { event_name: "workflow_dispatch", repository: REPO, event: { workflow_run: {} } }; // GitHub reads a missing value as empty
    expect(runs(build(), { ...byHand, ref: "refs/heads/main" })).toBe(true);
    expect(runs(build(), { ...byHand, ref: "refs/heads/other" })).toBe(false);
  });
  it.each([
    ["the tests failed", { conclusion: "failure" }],
    ["it was a pull request", { event: "pull_request" }],
    ["it came from someone's copy, on a branch called main", { event: "pull_request", head_repository: { full_name: "stranger/Kindred-Keeper" } }],
    ["the push was to a copy", { head_repository: { full_name: "stranger/Kindred-Keeper" } }],
  ])("publishes nothing when %s", (_, change) => expect(runs(build(), afterTests(change))).toBe(false));

  it("the deploy job waits for the build", () => expect(jobs(file).deploy?.needs).toBe("build"));
});

describe("the site at kindred-keeper.dev", () => {
  const file = ".github/workflows/cloudflare.yml";
  const settings = () => JSON.parse(read("wrangler.jsonc").replace(/^\s*\/\/.*$/gm, "") || "{}");

  it("is built for the root address", () => {
    expect(jobs(file).build?.steps.some((s) => s.run === "npm run build")).toBe(true);
    expect(read(file)).not.toMatch(/^\s*NEXT_PUBLIC_BASE_PATH\s*:/m);
  });
  it("the token is only in the deploy job, which installs none of the project's packages", () => {
    expect(JSON.stringify(jobs(file).build)).not.toContain("secrets.");
    expect(jobs(file).deploy?.environment?.name).toBe("cloudflare");
    expect(JSON.stringify(jobs(file).deploy)).toContain("secrets.CLOUDFLARE_API_TOKEN");
    expect(JSON.stringify(jobs(file).deploy)).not.toMatch(/npm (ci|install)/);
  });
  it("the action that gets the token is fixed to one exact version", () => {
    const action = jobs(file).deploy?.steps.find((s) => s.uses?.startsWith("cloudflare/wrangler-action@"));
    expect(action?.uses).toMatch(/@[0-9a-f]{40}$/);
    expect(action?.with?.wranglerVersion).toMatch(/^\d+\.\d+\.\d+$/);
  });
  it("serves out/ from the kindred-keeper project, with the app's own 404 page", () => {
    expect(settings()).toMatchObject({ name: "kindred-keeper", assets: { directory: "./out", not_found_handling: "404-page" } });
  });
  it("leaves the domain to the dashboard: the token may not change it", () => {
    expect(settings().name).toBeDefined();
    expect(settings()).not.toHaveProperty("routes");
    expect(settings()).not.toHaveProperty("route");
  });
  it("answers at the domain only, not at a second workers.dev address", () => {
    expect(settings()).toMatchObject({ workers_dev: false, preview_urls: false });
  });
  it("only files whose names change with their content are kept for long", () => {
    const rules = read("public/_headers").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
    expect(rules).toEqual(["/_next/static/*", "  Cache-Control: public, max-age=31536000, immutable"]);
  });
});
