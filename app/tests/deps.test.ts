// imhof has two packages, Svelte and MapLibre, and nothing comes with them (tools/prune-lock.ts).
import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const ALLOWED = ["maplibre-gl", "svelte"];

test("package.json and bun.lock list only the allowed packages", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const all = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"].flatMap(k => Object.keys(pkg[k] ?? {}));
  expect(all.sort()).toEqual(ALLOWED);
  const lock = Bun.JSONC.parse(readFileSync(join(root, "bun.lock"), "utf8")) as { packages: object };
  expect(Object.keys(lock.packages).sort(), "run: bun tools/prune-lock.ts (for a Dependabot PR: oss update imhof --fix)").toEqual(ALLOWED);
});
