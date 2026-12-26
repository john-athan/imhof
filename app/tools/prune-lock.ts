// Keeps the packages of our packages out of bun.lock. The same script as oss-kit/templates/shared/bun-app/tools/.
//   bun tools/prune-lock.ts         rewrite bun.lock, after adding or bumping a package
//   oss update imhof --fix          the same for an open Dependabot PR, pushed to its branch (--merge does it too)
//
// Svelte and MapLibre declare over 30 packages between them, and the build needs none: the Svelte compiler and
// maplibre-gl's dist files are self-contained, and build.ts stands in for the one helper the Svelte runtime
// imports. Bun has no setting that skips a package's dependencies, but `bun install --frozen-lockfile` installs
// what bun.lock lists and no more, checking each sha512 (F-Droid's build does just that). So this removes every
// entry that package.json does not name. A version bump, by Dependabot or `bun update`, lists them again, and
// tests/deps.test.ts fails until it is run once more.
import { join } from "node:path";

const file = join(import.meta.dir, "..", "bun.lock");
const text = await Bun.file(file).text();
const lock = Bun.JSONC.parse(text) as { workspaces: Record<string, Record<string, Record<string, string>>> };
const keep = Object.keys({ ...lock.workspaces[""]!.dependencies, ...lock.workspaces[""]!.devDependencies });
const entry = /^    "([^"]+)": \[/;
const kept = text.split("\n")
  .filter(l => { const m = l.match(entry); return !m || keep.includes(m[1]!); })
  .map(l => entry.test(l) ? l.replace(/, \{.*\}, "sha512-/, ', {}, "sha512-') : l)
  .join("\n").replace(/\n{3,}/g, "\n\n").replace(/"packages": \{\n\n/, '"packages": {\n').replace(/\n\n  \}\n/, "\n  }\n");
await Bun.write(file, kept);
console.log(`bun.lock lists ${keep.join(", ")}`);
