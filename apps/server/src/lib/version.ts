import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The repo (or image) root: its package.json is the app's version; .update/ talks to the launcher. */
export const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
export const VERSION: string = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
