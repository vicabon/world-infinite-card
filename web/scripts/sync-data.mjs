import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(here, "../../data");
const dstDir = resolve(here, "../public/data");

if (!existsSync(srcDir)) {
  throw new Error(`Data directory not found: ${srcDir}`);
}

mkdirSync(dstDir, { recursive: true });
cpSync(srcDir, dstDir, { recursive: true });
console.log(`[sync-data] Synced ${srcDir} -> ${dstDir}`);
