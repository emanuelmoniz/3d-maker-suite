import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { legacyLayout, sectionsFromLegacy } from "@3d-maker-suite/core";
import { openDb } from "@3d-maker-suite/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.ts";
import {
  GOLDEN_NOW,
  GOLDEN_SCENARIOS,
  type GoldenDocument,
  goldenOf,
  LEGACY_BUILT_IN,
} from "./testDocumentGolden.ts";
import { DOCUMENT_LABELS } from "./testLabels.ts";

/**
 * 6.5.0 Step 5: the 6.4 templates, converted to sections, draw what the 6.4 renderer drew: the same
 * pages, the same text at the same places (within a point and a half), the same images. The
 * fixture was recorded with the 6.4 renderer before it was replaced.
 */

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/quote-document-6.4.json", import.meta.url), "utf8"),
) as Record<string, GoldenDocument>;
const TOLERANCE = 1.5;

let dir: string;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: GOLDEN_NOW });
  dir = mkdtempSync(join(tmpdir(), "golden-"));
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(dir, { recursive: true, force: true });
});

/** What differs between two documents, in words; empty when they match. */
function differences(was: GoldenDocument, now: GoldenDocument) {
  const out: string[] = [];
  if (was.pages.length !== now.pages.length)
    out.push(`pages: ${was.pages.length} before, ${now.pages.length} now`);
  const left = [...now.texts];
  for (const t of was.texts) {
    const i = left.findIndex(
      (n) => n.page === t.page && n.text === t.text && Math.abs(n.y - t.y) <= TOLERANCE,
    );
    if (i < 0) {
      const near = now.texts.find((n) => n.text === t.text);
      out.push(
        `missing p${t.page} y${t.y} x${t.x0}-${t.x1} "${t.text}"${near ? ` (now p${near.page} y${near.y} x${near.x0}-${near.x1})` : ""}`,
      );
      continue;
    }
    const n = left.splice(i, 1)[0] as (typeof left)[number];
    if (Math.abs(n.x0 - t.x0) > TOLERANCE || Math.abs(n.x1 - t.x1) > TOLERANCE)
      out.push(`moved p${t.page} "${t.text}": x${t.x0}-${t.x1} before, x${n.x0}-${n.x1} now`);
  }
  for (const n of left) out.push(`extra p${n.page} y${n.y} x${n.x0}-${n.x1} "${n.text}"`);
  if (was.images.length !== now.images.length)
    out.push(`images: ${was.images.length} before, ${now.images.length} now`);
  for (const [i, img] of was.images.entries()) {
    const n = now.images[i];
    if (
      !n ||
      Math.abs(n.x - img.x) > TOLERANCE ||
      Math.abs(n.y - img.y) > TOLERANCE ||
      Math.abs(n.width - img.width) > TOLERANCE ||
      Math.abs(n.height - img.height) > TOLERANCE
    )
      out.push(`image ${i}: ${JSON.stringify(img)} before, ${JSON.stringify(n)} now`);
  }
  return out;
}

describe("6.4 templates as sections (6.5.0 Step 5)", () => {
  for (const s of GOLDEN_SCENARIOS)
    it(`draws ${s.name} as 6.4 did`, async () => {
      const db = openDb(":memory:");
      const app = await buildApp(db, false, dir);
      const old = { ...LEGACY_BUILT_IN, ...s.legacy };
      const patched = await app.inject({
        method: "PATCH",
        url: "/api/document-templates/builtin-quote",
        payload: {
          format: old.format,
          layout: legacyLayout(old.layout),
          content: sectionsFromLegacy(old, old.layout),
        },
      });
      expect(patched.statusCode, patched.body).toBe(200);
      const inject = (o: object) => app.inject(o as never) as never;
      const id = await s.setup(inject);
      const made = await app.inject({
        method: "POST",
        url: `/api/costs/quotes/${id}/document`,
        payload: { labels: DOCUMENT_LABELS },
      });
      expect(made.statusCode, made.body).toBe(200);
      const pdf = (await app.inject(`/api/costs/quotes/${id}/document`)).rawPayload;
      expect(differences(fixture[s.name] as GoldenDocument, await goldenOf(pdf))).toEqual([]);
      await app.close();
    });
});
