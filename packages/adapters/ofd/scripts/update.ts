// Refreshes the bundled copy of the Open Filament Database the app ships
// (ADR-0029, Step 21b): `pnpm filaments:update` downloads OFD's public catalog through the
// adapter's `filamentCatalog.fetch()` with the default address and writes
// `packages/adapters/ofd/bundle/ofd-filaments.json`. A failed or shrunken download keeps the
// file the repo has (a warning, exit 0), so a release goes on with what it holds.
//
// One entry per line, so a release's diff shows only what changed:
// `JSON.stringify(x, null, 2)` would put each value of a color on its own line.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type FilamentCatalog, filamentCatalogSchema } from "@3d-maker-suite/core";
import { ofdAdapter, ofdConfigSchema } from "../src/index.ts";

const BUNDLE = new URL("../bundle/ofd-filaments.json", import.meta.url);

/** The shipped file's catalog, or null when it is missing or does not fit the format. */
export function readCurrent(): FilamentCatalog | null {
  try {
    const parsed = filamentCatalogSchema.safeParse(JSON.parse(readFileSync(BUNDLE, "utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Whether the downloaded catalog replaces the shipped one. `keep` when the download failed
 * (`next` null), does not fit `filamentCatalogSchema`, or holds fewer than 90 % of the shipped
 * file's colors (a partial answer would lose codes); otherwise `replace`. With no shipped file
 * (`current` null) a valid download always replaces.
 */
export function keepOrReplace(
  current: FilamentCatalog | null,
  next: FilamentCatalog | null,
): "replace" | "keep" {
  if (next === null) return "keep";
  const parsed = filamentCatalogSchema.safeParse(next);
  if (!parsed.success) return "keep";
  if (current === null) return "replace";
  const ratio = parsed.data.colors.length / Math.max(current.colors.length, 1);
  return ratio >= 0.9 ? "replace" : "keep";
}

/** Why `keepOrReplace` kept, for the warning; `null` when it would replace. */
function keepReason(current: FilamentCatalog | null, next: unknown): string | null {
  if (next === null) return "the download failed";
  if (!filamentCatalogSchema.safeParse(next).success)
    return "the download does not fit the catalog format";
  if (current === null) return null;
  const ratio = (next as FilamentCatalog).colors.length / Math.max(current.colors.length, 1);
  if (ratio < 0.9) return `the download holds ${Math.round(ratio * 100)} % of the shipped colors`;
  return null;
}

/** The catalog as one line per brand and per color, header fields first. */
function writeBundle(catalog: FilamentCatalog): void {
  const lines: string[] = ["{"];
  for (const key of ["source", "version", "license", "notice", "attribution", "url"] as const)
    lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(catalog[key])},`);
  lines.push('  "brands": [');
  catalog.brands.forEach((entry, i) => {
    lines.push(`    ${JSON.stringify(entry)}${i < catalog.brands.length - 1 ? "," : ""}`);
  });
  lines.push("  ],");
  lines.push('  "colors": [');
  catalog.colors.forEach((entry, i) => {
    lines.push(`    ${JSON.stringify(entry)}${i < catalog.colors.length - 1 ? "," : ""}`);
  });
  lines.push("  ]");
  lines.push("}");
  mkdirSync(new URL(".", BUNDLE), { recursive: true });
  writeFileSync(BUNDLE, `${lines.join("\n")}\n`);
}

/** The download through the adapter, with the default address; null when it fails. */
async function download(): Promise<FilamentCatalog | null> {
  const scope = {
    config: ofdConfigSchema.parse({}),
    secrets: { get: async () => undefined, set: async () => {}, delete: async () => {} },
    log: { debug: console.debug, info: console.info, warn: console.warn, error: console.error },
    signal: new AbortController().signal,
  };
  try {
    return (await ofdAdapter().create?.(scope).filamentCatalog?.fetch()) ?? null;
  } catch (e) {
    console.warn(
      `ofd download failed (${e instanceof Error ? e.message : "unknown"}); keeping the shipped file`,
    );
    return null;
  }
}

async function main(): Promise<void> {
  const current = readCurrent();
  const next = await download();
  const reason = keepReason(current, next);
  if (reason !== null || keepOrReplace(current, next) === "keep") {
    console.warn(`ofd bundle kept: ${reason ?? "the download did not replace the shipped file"}`);
    process.exit(0);
  }
  const fresh = next as FilamentCatalog;
  if (current) {
    console.log(
      `ofd bundle updated: ${current.version} -> ${fresh.version}, ${current.colors.length} -> ${fresh.colors.length} colors`,
    );
  } else {
    console.log(`ofd bundle written: ${fresh.version}, ${fresh.colors.length} colors`);
  }
  writeBundle(fresh);
}

// Only when run directly (`pnpm filaments:update`); tests import the functions, never this.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  await main();
