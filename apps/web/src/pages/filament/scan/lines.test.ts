import type { ScanCatalogHit, ScanDatabaseHit } from "@3d-maker-suite/core";
import { expect, test } from "vitest";
import { dateInputToIso } from "../../../lib/format.ts";
import {
  changeOf,
  codeOf,
  editLine,
  lineFor,
  type ScanCode,
  type ScanDefaults,
  type ScanLine,
  sameSource,
  shownOf,
  toBatchLine,
} from "./lines.ts";

const code: ScanCode = { kind: "gtin", code: "06977252427500" };

const catalogHit = (): ScanCatalogHit => ({
  colorId: "c1",
  brandId: "b1",
  brand: "Bambu Lab",
  materialId: "m1",
  material: "PLA",
  name: "PLA Basic",
  colorName: "Plum",
  colorHex: "#800080",
  grams: null,
  refill: false,
});

const databaseHit = (): ScanDatabaseHit => ({
  integrationId: "i1",
  brand: "Bambu Lab",
  brandId: "b1",
  material: "PLA",
  materialId: "m1",
  name: "PLA Basic",
  colorName: "Plum",
  colorHex: "#800080",
  grams: null,
  refill: false,
  colorId: null,
  slugs: { brand: "bambu-lab", material: "pla", name: "pla-basic", color: "plum" },
  codes: { gtin: [], articles: [] },
});

const look = {
  brand: "Bambu Lab",
  brandId: "b1",
  material: "PLA",
  materialId: "m1",
  name: "PLA Basic",
  colorName: "Plum",
  colorHex: "#800080",
};

const catalogLine = lineFor(catalogHit(), code);
const databaseLine = lineFor(databaseHit(), code);
const manualLine: ScanLine = {
  key: "m1",
  source: {
    kind: "manual",
    manual: {
      brandId: "b1",
      materialId: "m1",
      name: "PLA Basic",
      colorName: "Plum",
      colorHex: "#800080",
    },
  },
  quantity: 1,
  ...look,
  hit: look,
  grams: null,
};
const noneLine: ScanLine = {
  key: "n1",
  source: { kind: "none" },
  quantity: 1,
  brand: "",
  brandId: null,
  material: "PLA",
  materialId: "m1",
  name: "PLA Basic",
  colorName: "Plum",
  colorHex: "#800080",
  hit: { ...look, brand: "", brandId: null },
  grams: null,
  spool: {
    brandId: null,
    materialId: "m1",
    name: "PLA Basic",
    colorName: "Plum",
    colorHex: "#800080",
  },
};

const defaults = (over?: Partial<ScanDefaults>): ScanDefaults => ({
  purchased: "",
  price: "20",
  location: "",
  ...over,
});

test("shownOf: a line without its own price or date follows the defaults", () => {
  const line = { ...catalogLine };
  expect(shownOf(line, defaults())).toEqual({ price: "20", purchased: "" });
  expect(shownOf(line, defaults({ price: "25", purchased: "2026-12-01" }))).toEqual({
    price: "25",
    purchased: "2026-12-01",
  });
});

test('shownOf: the line\'s own price and date stay, "" is none', () => {
  expect(shownOf({ ...catalogLine, price: "18.5", purchased: "2026-12-04" }, defaults())).toEqual({
    price: "18.5",
    purchased: "2026-12-04",
  });
  expect(shownOf({ ...catalogLine, price: "", purchased: "" }, defaults())).toEqual({
    price: "",
    purchased: "",
  });
});

test('toBatchLine: absent adds nothing, "" is null, else cents and the date as ISO', () => {
  const plain = toBatchLine({ ...catalogLine });
  expect("pricePaid" in plain).toBe(false);
  expect("purchasedAt" in plain).toBe(false);

  const none = toBatchLine({ ...catalogLine, price: "", purchased: "" });
  expect(none.pricePaid).toBe(null);
  expect(none.purchasedAt).toBe(null);

  const own = toBatchLine({ ...catalogLine, price: "18.5", purchased: "2026-12-04" });
  expect(own.pricePaid).toBe(1850);
  expect(own.purchasedAt).toBe(dateInputToIso("2026-12-04"));
});

test("codeOf: empty is null, the shown text keeps the current code, else parseCode", () => {
  expect(codeOf("")).toBe(null);
  expect(codeOf("   ")).toBe(null);
  const article: ScanCode = { kind: "article", code: "AB-123" };
  expect(codeOf("AB-123", article)).toEqual(article);
  expect(codeOf("6977252427500", code)).toEqual(code);
  expect(codeOf("6977252427500")).toEqual({ kind: "gtin", code: "06977252427500" });
  expect(codeOf("6977252427501")).toBe("invalid");
  expect(codeOf("hello world")).toEqual({ kind: "other", code: "hello world" });
});

test("editLine: an empty change gives each source's line back equal", () => {
  for (const line of [catalogLine, databaseLine, manualLine, noneLine]) {
    expect(editLine(line, {})).toEqual(line);
  }
});

test("editLine: catalog and database hold only what differs from hit", () => {
  const edited = { ...catalogLine, colorName: "Deep purple", spool: { colorName: "Deep purple" } };
  const back = editLine(edited, { colorName: "Plum" });
  expect(back.colorName).toBe("Plum");
  expect(back.spool?.colorName).toBe(undefined);
  expect(back.spool).toBe(undefined);

  const brand = editLine(databaseLine, { brand: { id: "b2", name: "Polymaker" } });
  expect(brand.brandId).toBe("b2");
  expect(brand.spool?.brandId).toBe("b2");
  expect(brand.source).toEqual({
    kind: "database",
    integrationId: "i1",
    brand: "Bambu Lab",
    material: "PLA",
    name: "PLA Basic",
    colorName: "Plum",
  });
});

test("editLine: a manual line's fields go into its source, not its spool", () => {
  const byName = editLine(manualLine, { brand: { id: null, name: "Polymaker" } });
  expect(byName.source).toEqual({
    kind: "manual",
    manual: {
      brandName: "Polymaker",
      materialId: "m1",
      name: "PLA Basic",
      colorName: "Plum",
      colorHex: "#800080",
    },
  });
  expect(byName.spool).toBe(undefined);

  const byId = editLine(manualLine, { brand: { id: "b2", name: "Polymaker" } });
  expect(byId.source.kind === "manual" && byId.source.manual.brandId).toBe("b2");
  expect(byId.source.kind === "manual" && byId.source.manual.brandName).toBe(undefined);

  const dropped = editLine(manualLine, { brand: null });
  expect(dropped.source.kind === "manual" && dropped.source.manual.brandId).toBe(undefined);
  expect(dropped.source.kind === "manual" && dropped.source.manual.brandName).toBe(undefined);

  const color = editLine(manualLine, { colorName: "Deep purple" });
  expect(color.colorName).toBe("Deep purple");
  expect(color.hit.colorName).toBe("Deep purple");
  expect(color.source.kind === "manual" && color.source.manual.colorName).toBe("Deep purple");
  expect(color.spool).toBe(undefined);

  // An empty name or color name is ignored: the server needs both.
  expect(editLine(manualLine, { name: "" }).name).toBe("PLA Basic");
  expect(editLine(manualLine, { colorName: "" }).colorName).toBe("Plum");
});

test("editLine: a none line's spool holds every field, so the save finds its material", () => {
  const changed = editLine(noneLine, { colorName: "Deep purple" });
  const batch = toBatchLine(changed);
  expect(batch.spool.materialId).toBe("m1");
  expect(batch.spool.colorName).toBe("Deep purple");
  expect(batch.spool.brandId).toBe(null);
});

test("editLine: grams go on initialGrams, left out when null or 1000", () => {
  expect(editLine(catalogLine, { grams: 500 }).spool?.initialGrams).toBe(500);
  expect(editLine(catalogLine, { grams: 1000 }).spool).toBe(undefined);
  expect(editLine(catalogLine, { grams: null }).spool).toBe(undefined);
});

test("editLine: an absent grams keeps the line's weight, for every source", () => {
  for (const line of [catalogLine, databaseLine, manualLine, noneLine]) {
    const heavy = editLine(line, { grams: 750 });
    expect(editLine(heavy, {})).toEqual(heavy);
    expect(editLine(heavy, { colorName: "Deep purple" }).spool?.initialGrams).toBe(750);
  }
});

test("editLine: a database brand the Catalog doesn't have keeps its name when brand is absent", () => {
  const line = lineFor({ ...databaseHit(), brandId: null, brand: "NewBrand" }, code);
  const edited = editLine(line, { colorName: "Deep purple" });
  expect(edited.brand).toBe("NewBrand");
  expect(edited.brandId).toBe(null);
  expect(edited.spool).toEqual({ colorName: "Deep purple" });
});

test("editLine: the color name and the brand change on every source", () => {
  const db = editLine(databaseLine, { colorName: "Deep purple" });
  expect(db.spool).toEqual({ colorName: "Deep purple" });
  expect(db.hit).toEqual(databaseLine.hit);

  const cat = editLine(catalogLine, { brand: { id: "b2", name: "Polymaker" } });
  expect(cat.brand).toBe("Polymaker");
  expect(cat.spool).toEqual({ brandId: "b2" });
  expect(editLine(cat, { brand: { id: "b1", name: "Bambu Lab" } }).spool).toBe(undefined);

  const none = toBatchLine(editLine(noneLine, { brand: { id: "b2", name: "Polymaker" } }));
  expect(none.spool).toEqual({
    brandId: "b2",
    materialId: "m1",
    name: "PLA Basic",
    colorName: "Plum",
    colorHex: "#800080",
  });
});

test("editLine: code null removes it, another clears suggested, the same keeps both", () => {
  const suggested = { ...catalogLine, code, suggested: true };
  expect(editLine(suggested, { code: null }).code).toBe(undefined);
  expect(editLine(suggested, { code: null }).suggested).toBe(undefined);
  const other = editLine(suggested, { code: { kind: "other", code: "abc" } });
  expect(other.code).toEqual({ kind: "other", code: "abc" });
  expect(other.suggested).toBe(undefined);
  const same = editLine(suggested, { code });
  expect(same.code).toEqual(code);
  expect(same.suggested).toBe(true);
});

test("editLine: the New spool window's manual line, with a price of its own and with none", () => {
  // What the window's Add builds: the base line, then the weight, price, date and code on it.
  const base: ScanLine = {
    key: "w1",
    source: {
      kind: "manual",
      manual: {
        brandId: "b1",
        materialId: "m1",
        name: "PLA Basic",
        colorName: "Plum",
        colorHex: "#808080",
      },
    },
    quantity: 1,
    ...look,
    hit: look,
    grams: null,
  };
  // Untouched defaults: no price or date of its own (the defaults apply), the scanned code on it.
  const plain = editLine(base, { grams: 1000, code });
  expect(plain.price).toBe(undefined);
  expect(plain.purchased).toBe(undefined);
  expect(shownOf(plain, defaults())).toEqual({ price: "20", purchased: "" });
  expect(plain.code).toEqual(code);
  expect(plain.spool).toBe(undefined);
  // Its own price and date, and the weight the box says.
  const own = editLine(base, { grams: 750, price: "18.5", purchased: "2026-12-04", code });
  expect(own.price).toBe("18.5");
  expect(own.purchased).toBe("2026-12-04");
  expect(own.spool?.initialGrams).toBe(750);
  const batch = toBatchLine(own);
  expect(batch.pricePaid).toBe(1850);
  expect(batch.purchasedAt).toBe(dateInputToIso("2026-12-04"));
  expect(batch.code).toEqual(code);
});

test("editLine: price, purchased and saveToCatalog take the change's texts", () => {
  expect(editLine(catalogLine, { price: "18.5" }).price).toBe("18.5");
  expect(editLine(catalogLine, { purchased: "" }).purchased).toBe("");
  expect(editLine(catalogLine, {}).price).toBe(undefined);
  expect(editLine(catalogLine, { saveToCatalog: false }).saveToCatalog).toBe(false);
});

test("sameSource: the same name and color of two brands are two lines", () => {
  const byId = manualLine.source;
  const byName = {
    kind: "manual",
    manual: {
      brandName: "bambu lab",
      materialId: "m1",
      name: "PLA Basic",
      colorName: "Plum",
      colorHex: "#800080",
    },
  } as const;
  expect(sameSource(byId, byName)).toBe(false);
  const sameBrand = {
    kind: "manual",
    manual: {
      brandName: "Bambu Lab",
      materialId: "m1",
      name: "PLA Basic",
      colorName: "Plum",
      colorHex: "#800080",
    },
  } as const;
  expect(sameSource(byName, sameBrand)).toBe(true);
  const otherBrand = {
    kind: "manual",
    manual: {
      brandName: "Polymaker",
      materialId: "m1",
      name: "PLA Basic",
      colorName: "Plum",
      colorHex: "#800080",
    },
  } as const;
  expect(sameSource(sameBrand, otherBrand)).toBe(false);
});

const formOf = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const asShown = {
  brandId: "b1",
  materialId: "m1",
  name: "PLA Basic",
  colorName: "Plum",
  colorHex: "#800080",
  initialGrams: "1000",
  price: "20",
  purchased: "2026/05/02",
};
const pageDefaults: ScanDefaults = { price: "20", purchased: "2026/05/02", location: "" };

test("changeOf: fields left as they are change nothing, and the line follows the defaults", () => {
  const line = lineFor(databaseHit(), code);
  const next = editLine(line, changeOf(formOf(asShown), line, {}, pageDefaults, code, false));
  expect(next.price).toBeUndefined();
  expect(next.purchased).toBeUndefined();
  expect(toBatchLine(next)).toEqual(toBatchLine(line));
});

test("changeOf: a found color's changed fields go on its line", () => {
  const line = lineFor(databaseHit());
  const f = formOf({ ...asShown, colorName: "Dark plum", initialGrams: "750", price: "15" });
  const next = editLine(line, changeOf(f, line, {}, pageDefaults, code, true));
  expect(next).toMatchObject({
    source: line.source,
    code,
    price: "15",
    saveToCatalog: false,
    spool: { colorName: "Dark plum", initialGrams: 750 },
  });
});
