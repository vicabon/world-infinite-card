import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(here, "../../data");
const dstDir = resolve(here, "../public/data");

if (!existsSync(srcDir)) {
  throw new Error(`Data directory not found: ${srcDir}`);
}

mkdirSync(dstDir, { recursive: true });
// The browser needs only these public datasets.
rmSync(resolve(dstDir, "fingerprints.json"), { force: true });
for (const file of ["banks", "cards", "shared_policies", "network_baselines", "changelog", "health"]) {
  copyFileSync(resolve(srcDir, `${file}.json`), resolve(dstDir, `${file}.json`));
}
console.log(`[sync-data] Synced ${srcDir} -> ${dstDir}`);
