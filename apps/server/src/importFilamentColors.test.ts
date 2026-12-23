import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ImportPreview } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { createReview } from "./import/review.ts";

let dataDir: string;
let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
beforeEach(async () => {
  dataDir = mkdtempSync(join(tmpdir(), "filament-colors-"));
  db = openDb(join(dataDir, "app.sqlite"));
  app = await buildApp(db, false, dataDir);
});
afterEach(async () => {
  await app.close();
  db.$client.close();
  rmSync(dataDir, { recursive: true, force: true });
});

const post = (url: string, payload: unknown, type = "application/json") =>
  app.inject({
    method: "POST",
    url,
    headers: { "content-type": type },
    payload: payload as string,
  });
const preview = async (csv: string) =>
  (await post("/api/import/filamentColors/preview", csv, "text/csv")).json() as ImportPreview;
const apply = (
  p: ImportPreview,
  decisions: unknown[] = p.rows
    .filter((r) => r.action !== "skip")
    .map((r) => ({ row: r.row, action: r.action, ...(r.targetId && { targetId: r.targetId }) })),
) =>
  post("/api/import/filamentColors/apply", {
    uploadId: p.uploadId,
    policy: "overwrite",
    decisions,
  });

/** Two colors of one new name, each with its codes: a barcode on Plum, an article on both. */
const FILE =
  "brand,material,name,colorName,colorHex,barcodes,articles\n" +
  "Bambu Lab,PLA,PLA Basic,Plum,#950051,6977252427500,11204\n" +
  "Bambu Lab,PLA,PLA Basic,Black,#333333,,11205\n";

/** Every code as "kind code", sorted. */
const codes = () =>
  db
    .select()
    .from(schema.filamentCodes)
    .all()
    .map((c) => `${c.kind} ${c.code}`)
    .sort();

describe("import of filament colors", () => {
  it("a file of two colors of one new name creates the brand, material, name, colors and codes", async () => {
    const p = await preview(FILE);
    expect(p.rows.map((r) => [r.status, r.action])).toEqual([
      ["new", "create"],
      ["new", "create"],
    ]);
    expect(p.missing).toMatchObject({
      filamentBrands: ["Bambu Lab"],
      filamentMaterials: ["PLA"],
      filamentNames: ["PLA Basic"],
    });
    expect((await apply(p)).json()).toMatchObject({ created: 2, updated: 0 });

    const brand = db
      .select()
      .from(schema.filamentBrands)
      .all()
      .find((b) => b.name === "Bambu Lab");
    const material = db
      .select()
      .from(schema.filamentMaterials)
      .all()
      .find((m) => m.name === "PLA");
    const name = db
      .select()
      .from(schema.filamentNames)
      .all()
      .find((n) => n.name === "PLA Basic");
    expect([brand, material, name].every(Boolean)).toBe(true);
    expect(name?.brandId).toBe(brand?.id);
    expect(name?.materialId).toBe(material?.id);
    const colors = db.select().from(schema.filamentColors).all();
    expect(colors).toHaveLength(2);
    expect(colors.every((c) => c.nameId === name?.id)).toBe(true);
    expect(colors.map((c) => `${c.colorName} ${c.colorHex}`).sort()).toEqual([
      "Black #333333",
      "Plum #950051",
    ]);
    expect(codes()).toEqual(["article 11204", "article 11205", "gtin 06977252427500"]);
  });

  it("the same file again is identical and changes nothing", async () => {
    await apply(await preview(FILE));
    const p = await preview(FILE);
    expect(p.rows.map((r) => [r.status, r.action])).toEqual([
      ["identical", "skip"],
      ["identical", "skip"],
    ]);
    expect(db.select().from(schema.filamentNames).all()).toHaveLength(1);
    expect(db.select().from(schema.filamentColors).all()).toHaveLength(2);
    expect(codes()).toHaveLength(3);
  });

  it("a barcode that is not a valid gtin marks the row invalid", async () => {
    const p = await preview(
      "brand,material,name,colorName,colorHex,barcodes\nBambu Lab,PLA,PLA Basic,Plum,#950051,6977252427501\n",
    );
    expect(p.rows.map((r) => [r.status, r.errors])).toEqual([
      ["invalid", [{ column: "barcodes", code: "invalid_code" }]],
    ]);
  });

  it("a code added by hand stays when a file without it is imported", async () => {
    await apply(await preview(FILE));
    const plum = db
      .select()
      .from(schema.filamentColors)
      .all()
      .find((c) => c.colorName === "Plum");
    expect(plum).toBeDefined();
    const made = await post("/api/filament-codes", {
      colorId: plum?.id,
      kind: "gtin",
      code: "6924747913345",
    });
    expect(made.statusCode, made.body).toBe(201);
    // The file changes Plum's hex and carries no barcode for it: the update writes the hex, adds
    // nothing, and the hand-added code stays.
    const p = await preview(FILE.replace("#950051", "#950052"));
    expect(p.rows.map((r) => r.status)).toEqual(["changed", "identical"]);
    const done = await apply(p, [{ row: 2, action: "update", targetId: p.rows[0]?.targetId }]);
    expect(done.json()).toMatchObject({ created: 0, updated: 1 });
    expect(
      db
        .select()
        .from(schema.filamentColors)
        .all()
        .find((c) => c.colorName === "Plum")?.colorHex,
    ).toBe("#950052");
    expect(codes()).toEqual([
      "article 11204",
      "article 11205",
      "gtin 06924747913345",
      "gtin 06977252427500",
    ]);
  });

  it("codes written another way, or without one added by hand, are no change", async () => {
    await apply(await preview(FILE));
    const plum = db
      .select()
      .from(schema.filamentColors)
      .all()
      .find((c) => c.colorName === "Plum");
    await post("/api/filament-codes", { colorId: plum?.id, kind: "article", code: "A-1" });
    // The 14-digit form of Plum's barcode, its article in another case and order, no "A-1".
    const p = await preview(
      "brand,material,name,colorName,colorHex,barcodes,articles\n" +
        'Bambu Lab,PLA,PLA Basic,Plum,#950051,06977252427500,"11204, 11204"\n',
    );
    expect(p.rows.map((r) => r.status)).toEqual(["identical"]);
    // A new code is a change, and the update adds it.
    const q = await preview(
      "brand,material,name,colorName,colorHex,barcodes\n" +
        "Bambu Lab,PLA,PLA Basic,Plum,#950051,6924747913345\n",
    );
    expect(q.rows.map((r) => r.status)).toEqual(["changed"]);
    await apply(q);
    expect(codes()).toEqual([
      "article 11204",
      "article 11205",
      "article A-1",
      "gtin 06924747913345",
      "gtin 06977252427500",
    ]);
  });

  it("export then import is identical", async () => {
    await apply(await preview(FILE));
    const exported = await post("/api/import/filamentColors/export?format=json", {
      labels: {},
      sheets: { data: "d", lists: "l", instructions: "i" },
      instructions: [["x"]],
    });
    expect(exported.statusCode, exported.body).toBe(200);
    const p = (
      await post("/api/import/filamentColors/preview", exported.json())
    ).json() as ImportPreview;
    expect(p.rows.map((r) => [r.status, r.errors])).toEqual([
      ["identical", []],
      ["identical", []],
    ]);
  });

  it("a source row's sizes write the codes with their grams and refill", async () => {
    const review = createReview(db, dataDir);
    const uploadId = review.save({
      entity: "filamentColors",
      ignoredHeaders: [],
      rows: [
        {
          n: 1,
          raw: {
            brand: "Bambu Lab",
            material: "PLA",
            name: "PLA Basic",
            colorName: "Sizes",
            colorHex: "#444444",
            sizes: [
              ["06977252427500", "11204", 1000, 1],
              [null, "11206", null, 0],
            ],
          },
        },
      ],
    });
    const done = await post("/api/import/filamentColors/apply", {
      uploadId,
      policy: "overwrite",
      decisions: [{ row: 1, action: "create" }],
    });
    expect(done.json()).toMatchObject({ created: 1, updated: 0 });
    expect(
      db
        .select()
        .from(schema.filamentCodes)
        .all()
        .map((c) => [c.kind, c.code, c.grams, c.refill])
        .sort(),
    ).toEqual([
      ["article", "11204", 1000, true],
      ["article", "11206", null, false],
      ["gtin", "06977252427500", 1000, true],
    ]);
  });

  /** The database's row for Marine Blue: each code in the cells (for the review) and in the sizes. */
  const MARINE = {
    brand: "Bambu Lab",
    material: "PLA",
    name: "PLA Matte",
    colorName: "Marine Blue",
    colorHex: "#00358e",
    barcodes: "06975337031369, 06975337030089",
    articles: "11600",
    sizes: [
      ["06975337031369", "11600", 1000, 0],
      ["06975337031369", "11600", 1000, 1],
      ["06975337030089", null, 1000, 1],
    ],
  };
  const applyRow = async (raw: Record<string, unknown>, decision: Record<string, unknown>) => {
    const uploadId = createReview(db, dataDir).save({
      entity: "filamentColors",
      ignoredHeaders: [],
      rows: [{ n: 1, raw }],
    });
    return post("/api/import/filamentColors/apply", {
      uploadId,
      policy: "overwrite",
      decisions: [{ row: 1, ...decision }],
    });
  };
  /** Every code as "kind code grams refill", sorted. */
  const weighed = () =>
    db
      .select()
      .from(schema.filamentCodes)
      .all()
      .map((c) => `${c.kind} ${c.code} ${c.grams} ${c.refill}`)
      .sort();

  it("a row with the cells and the sizes writes each code with its weight and refill", async () => {
    const done = await applyRow(MARINE, { action: "create" });
    expect(done.json()).toMatchObject({ created: 1, updated: 0 });
    expect(weighed()).toEqual([
      "article 11600 1000 true",
      "gtin 06975337030089 1000 true",
      "gtin 06975337031369 1000 true",
    ]);
  });

  it("the same row over codes stored without a weight fills them, and a set weight stays", async () => {
    const file =
      "brand,material,name,colorName,colorHex,barcodes,articles\n" +
      'Bambu Lab,PLA,PLA Matte,Marine Blue,#00358e,"6975337031369, 6975337030089",11600\n';
    await apply(await preview(file));
    expect(weighed()).toEqual([
      "article 11600 null false",
      "gtin 06975337030089 null false",
      "gtin 06975337031369 null false",
    ]);
    const color = db.select().from(schema.filamentColors).get();
    expect(color).toBeDefined();
    // One code with a weight the user set.
    db.update(schema.filamentCodes)
      .set({ grams: 750, refill: false })
      .where(eq(schema.filamentCodes.code, "06975337031369"))
      .run();
    const done = await applyRow(
      { ...MARINE, colorHex: "#00358f" },
      { action: "update", targetId: color?.id },
    );
    expect(done.json()).toMatchObject({ created: 0, updated: 1 });
    expect(weighed()).toEqual([
      "article 11600 1000 true",
      "gtin 06975337030089 1000 true",
      "gtin 06975337031369 750 false",
    ]);
  });

  it("a file row (cells only) over a stored weight keeps it", async () => {
    await applyRow(MARINE, { action: "create" });
    const color = db.select().from(schema.filamentColors).get();
    const { sizes: _sizes, ...cellsOnly } = MARINE;
    await applyRow(
      { ...cellsOnly, colorHex: "#00358f" },
      { action: "update", targetId: color?.id },
    );
    expect(weighed()).toEqual([
      "article 11600 1000 true",
      "gtin 06975337030089 1000 true",
      "gtin 06975337031369 1000 true",
    ]);
  });
});
