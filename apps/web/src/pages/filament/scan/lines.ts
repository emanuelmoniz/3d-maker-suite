import type { ScanCatalogHit, ScanDatabaseHit, SpoolBatchLine } from "@3d-maker-suite/core";
import { parseCode } from "@3d-maker-suite/core";
import { shownCode } from "../../../lib/filamentCodes.ts";
import { dateInputToIso } from "../../../lib/format.ts";

/** The scanned code a line adds to its color (a catalog hit's color already has it: no code). */
export type ScanCode = NonNullable<SpoolBatchLine["code"]>;

/** Where a line's color comes from: the Catalog's color, a database's, one filled in by hand, or none. */
export type ScanSource =
  | { kind: "catalog"; colorId: string }
  | {
      kind: "database";
      integrationId: string;
      brand: string;
      material: string;
      name: string;
      colorName: string;
    }
  | { kind: "manual"; manual: ManualSource }
  | { kind: "none" };

/** What the "fill in by hand" form holds: brand by id or name, material, name, color name and hex. */
export type ManualSource = Extract<SpoolBatchLine["source"], { manual: unknown }>["manual"];

/** What a line shows of its filament. */
export type Look = {
  brand: string;
  brandId: string | null;
  material: string;
  materialId: string | null;
  name: string;
  colorName: string;
  colorHex: string;
};

/**
 * One line of the scan list: its source, the code, how many, and what Edit changed. The line shows
 * its current look; `hit` keeps the one the lookup found, so `spool` holds only what Edit changed.
 */
export type ScanLine = Look & {
  key: string;
  source: ScanSource;
  code?: ScanCode;
  quantity: number;
  hit: Look;
  /** The weight the box says; the spool starts at 1,000 g unless Edit says otherwise. */
  grams: number | null;
  /** The price the line was bought for, as text; absent follows the default, "" is none on purpose. */
  price?: string;
  /** The purchase date in the date input's format; absent follows the default, "" is none on purpose. */
  purchased?: string;
  /** What Edit changed on the color, only the changed fields. */
  spool?: SpoolBatchLine["spool"];
  saveToCatalog?: boolean;
  /** The line's code was suggested to the database (Step 26b): the save stamps it. */
  suggested?: boolean;
};

export const STORE = "scan-list";
export const DEFAULTS_STORE = "scan-defaults";
export const DEFAULT_GRAMS = 1000;

/** The list lives in the browser until it is saved or cleared. */
export const readStored = (): ScanLine[] => {
  try {
    const raw = sessionStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as ScanLine[]) : [];
  } catch {
    return [];
  }
};

/** The fields every spool of the list gets; they live in the browser the way the list does. */
export type ScanDefaults = { purchased: string; price: string; location: string };

export const EMPTY_DEFAULTS: ScanDefaults = { purchased: "", price: "", location: "" };

export const readDefaults = (): ScanDefaults => {
  try {
    const raw = sessionStorage.getItem(DEFAULTS_STORE);
    return raw ? (JSON.parse(raw) as ScanDefaults) : EMPTY_DEFAULTS;
  } catch {
    return EMPTY_DEFAULTS;
  }
};

/** Two lines are the same spool source: the Catalog's color, the database's five names, or a hand's
 * fields and brand (the same name and color of two brands are two lines). */
export const sameSource = (a: ScanSource, b: ScanSource) => {
  if (a.kind !== b.kind) return false;
  if (a.kind === "catalog") return b.kind === "catalog" && a.colorId === b.colorId;
  if (a.kind === "database")
    return (
      b.kind === "database" &&
      a.integrationId === b.integrationId &&
      a.brand === b.brand &&
      a.material === b.material &&
      a.name === b.name &&
      a.colorName === b.colorName
    );
  if (a.kind === "manual")
    return (
      b.kind === "manual" &&
      a.manual.brandId === b.manual.brandId &&
      (a.manual.brandName ?? "").toLowerCase() === (b.manual.brandName ?? "").toLowerCase() &&
      a.manual.materialId === b.manual.materialId &&
      a.manual.name === b.manual.name &&
      a.manual.colorName === b.manual.colorName &&
      a.manual.colorHex === b.manual.colorHex
    );
  return false;
};

export const lookOf = (hit: ScanCatalogHit | ScanDatabaseHit): Look => ({
  brand: hit.brand,
  brandId: hit.brandId,
  material: hit.material,
  materialId: hit.materialId,
  name: hit.name,
  colorName: hit.colorName,
  colorHex: hit.colorHex,
});

const fromCatalog = (hit: ScanCatalogHit): ScanLine => ({
  key: crypto.randomUUID(),
  source: { kind: "catalog", colorId: hit.colorId },
  quantity: 1,
  ...lookOf(hit),
  hit: lookOf(hit),
  grams: hit.grams,
});

const fromDatabase = (hit: ScanDatabaseHit, code?: ScanCode): ScanLine => ({
  key: crypto.randomUUID(),
  source: {
    kind: "database",
    integrationId: hit.integrationId,
    brand: hit.brand,
    material: hit.material,
    name: hit.name,
    colorName: hit.colorName,
  },
  code,
  quantity: 1,
  ...lookOf(hit),
  hit: lookOf(hit),
  grams: hit.grams,
});

/** A line from a lookup's hit: the Catalog's color, or the database's with the code to add. */
export const lineFor = (hit: ScanCatalogHit | ScanDatabaseHit, code?: ScanCode): ScanLine =>
  "integrationId" in hit ? fromDatabase(hit, code) : { ...fromCatalog(hit), code };

const cents = (v: string) => Math.round(Number(v) * 100);

/** The line as the batch API takes it: absent price and date add nothing (the batch's defaults
 * apply), "" is none on purpose (`null`), else the price in cents and the date as ISO. */
export const toBatchLine = (l: ScanLine): SpoolBatchLine => ({
  quantity: l.quantity,
  ...(l.price === undefined ? {} : { pricePaid: l.price === "" ? null : cents(l.price) }),
  ...(l.purchased === undefined
    ? {}
    : { purchasedAt: l.purchased === "" ? null : dateInputToIso(l.purchased) }),
  ...(l.code ? { code: l.code } : {}),
  source:
    l.source.kind === "catalog"
      ? { colorId: l.source.colorId }
      : l.source.kind === "database"
        ? {
            database: {
              integrationId: l.source.integrationId,
              brand: l.source.brand,
              material: l.source.material,
              name: l.source.name,
              colorName: l.source.colorName,
            },
          }
        : l.source.kind === "manual"
          ? { manual: l.source.manual }
          : { none: true },
  spool: l.spool ?? {},
  ...(l.saveToCatalog === undefined ? {} : { saveToCatalog: l.saveToCatalog }),
  ...(l.suggested ? { suggested: true } : {}),
});

/** What the line shows of its price and date: its own when it has one, the default's when it does not. */
export const shownOf = (line: ScanLine, defaults: ScanDefaults) => ({
  price: line.price ?? defaults.price,
  purchased: line.purchased ?? defaults.purchased,
});

/**
 * What typed text is as a line's code: `null` for an empty text, `current` itself when the text is
 * what the line shows (a filament code keeps its kind), else `parseCode`'s gtin or other;
 * `"invalid"` for a wrong check digit or a text `parseCode` refuses.
 */
export const codeOf = (raw: string, current?: ScanCode): ScanCode | "invalid" | null => {
  const text = raw.trim();
  if (!text) return null;
  if (current && text === shownCode(current.kind, current.code)) return current;
  const parsed = parseCode(text);
  if (!parsed || parsed.kind === "invalid") return "invalid";
  return { kind: parsed.kind, code: parsed.code };
};

/** What Edit changes on a line (Step 6 edits lines together the same way): an absent key changes
 * nothing. `brand: null` drops the brand, `code: null` removes the code; another code replaces it
 * and clears `suggested`, the same one keeps both. */
export type LineChange = {
  brand?: { id: string | null; name: string } | null;
  material?: { id: string; name: string };
  name?: string;
  colorName?: string;
  colorHex?: string;
  grams?: number | null;
  price?: string;
  purchased?: string;
  code?: ScanCode | null;
  saveToCatalog?: boolean;
};

/** The Brand and Material rows a window's picks named. */
export type PickedRows = {
  brand?: { id: string; name: string };
  material?: { id: string; name: string };
};

/**
 * What a window's fields (`LineFields`) change on `line`: the Edit window, and the New spool window
 * over a color its Find filled in. The brand and material keys go in only when the pick differs
 * from the one the fields opened with, and the price and date only when they differ from `defaults`
 * or the line's own, so a line that follows the default goes on following it. `saveToCatalog` is
 * read only where its checkbox shows (`canSave`).
 */
export const changeOf = (
  f: FormData,
  line: ScanLine,
  picked: PickedRows,
  defaults: ScanDefaults,
  code: ScanCode | null,
  canSave: boolean,
): LineChange => {
  const text = (k: string) => String(f.get(k) ?? "").trim();
  const brandId = text("brandId") || null;
  const brandName = picked.brand?.name ?? line.brand;
  const materialId = text("materialId") || line.materialId;
  const materialName = picked.material?.name ?? line.material;
  const shown = shownOf(line, defaults);
  const grams = text("initialGrams");
  const price = text("price");
  const purchased = text("purchased");
  return {
    ...(brandId !== line.brandId || brandName !== line.brand
      ? { brand: brandId ? { id: brandId, name: brandName } : null }
      : {}),
    ...(materialId !== line.materialId || materialName !== line.material
      ? { material: { id: materialId ?? "", name: materialName } }
      : {}),
    name: text("name"),
    colorName: text("colorName"),
    colorHex: text("colorHex"),
    grams: grams ? Math.round(Number(grams)) : null,
    ...(price !== shown.price ? { price } : {}),
    ...(purchased !== shown.purchased ? { purchased } : {}),
    code,
    ...(canSave ? { saveToCatalog: f.has("saveToCatalog") } : {}),
  };
};

/**
 * The one way a line changes. By its source: `catalog` and `database` — the look takes the change
 * and `spool` holds only what differs from `hit`; `manual` — brand, material, name, color name and
 * color go into `source.manual` (and the look and `hit`), not into `spool`, so correcting a typo
 * does not make the wrong color in the Catalog; `none` — `spool` always holds every field, never
 * only the differences, or the save fails with "Filament material not found". `grams` goes to
 * `spool.initialGrams`, left out when null or 1000, for every source.
 */
export const editLine = (line: ScanLine, change: LineChange): ScanLine => {
  const kind = line.source.kind;
  const manual = kind === "manual" ? { ...line.source.manual } : null;
  const look: Look = {
    brand: line.brand,
    brandId: line.brandId,
    material: line.material,
    materialId: line.materialId,
    name: line.name,
    colorName: line.colorName,
    colorHex: line.colorHex,
  };

  if (change.brand !== undefined) {
    const b = change.brand;
    if (b === null) {
      look.brandId = null;
      look.brand = "";
      if (manual) {
        delete manual.brandId;
        delete manual.brandName;
      }
    } else if (b.id) {
      look.brandId = b.id;
      look.brand = b.name;
      if (manual) {
        manual.brandId = b.id;
        delete manual.brandName;
      }
    } else {
      look.brandId = null;
      look.brand = b.name;
      if (manual) {
        delete manual.brandId;
        if (b.name) manual.brandName = b.name;
      }
    }
  }
  if (change.material !== undefined) {
    look.materialId = change.material.id;
    look.material = change.material.name;
    if (manual) manual.materialId = change.material.id;
  }
  // An empty name or color name is ignored on a manual line: the server needs both.
  if (change.name !== undefined && (kind !== "manual" || change.name)) {
    look.name = change.name;
    if (manual) manual.name = change.name;
  }
  if (change.colorName !== undefined && (kind !== "manual" || change.colorName)) {
    look.colorName = change.colorName;
    if (manual) manual.colorName = change.colorName;
  }
  if (change.colorHex !== undefined) {
    look.colorHex = change.colorHex;
    if (manual) manual.colorHex = change.colorHex;
  }

  const spool: SpoolBatchLine["spool"] = {};
  if (kind === "catalog" || kind === "database") {
    const hit = line.hit;
    if (look.brandId !== hit.brandId) spool.brandId = look.brandId;
    if (look.materialId && look.materialId !== hit.materialId) spool.materialId = look.materialId;
    if (look.name !== hit.name) spool.name = look.name || null;
    if (look.colorName !== hit.colorName) spool.colorName = look.colorName || null;
    if (look.colorHex !== hit.colorHex) spool.colorHex = look.colorHex;
  } else if (kind === "none") {
    spool.brandId = look.brandId;
    spool.materialId = look.materialId ?? undefined;
    spool.name = look.name || null;
    spool.colorName = look.colorName || null;
    spool.colorHex = look.colorHex;
  }
  // An absent `grams` keeps the weight the line already has.
  const grams = change.grams === undefined ? line.spool?.initialGrams : change.grams;
  if (grams !== undefined && grams !== null && grams !== DEFAULT_GRAMS) spool.initialGrams = grams;

  const next: ScanLine = {
    ...line,
    ...look,
    source: manual ? { kind: "manual", manual } : line.source,
    hit: kind === "manual" ? look : line.hit,
    spool: Object.keys(spool).length ? spool : undefined,
  };
  if (change.price !== undefined) next.price = change.price;
  if (change.purchased !== undefined) next.purchased = change.purchased;
  if (change.code !== undefined) {
    const same =
      line.code !== undefined &&
      change.code !== null &&
      line.code.kind === change.code.kind &&
      line.code.code === change.code.code;
    if (!same) {
      next.code = change.code ?? undefined;
      next.suggested = undefined;
    }
  }
  if (change.saveToCatalog !== undefined) next.saveToCatalog = change.saveToCatalog;
  return next;
};
