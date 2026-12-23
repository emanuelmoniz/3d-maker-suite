import { BUILT_IN_ROLE_IDS, type RoleBuiltIn } from "@3d-maker-suite/core";
import { openDb, schema } from "@3d-maker-suite/db";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { hashPassword } from "./lib/password.ts";

const PW = "password123";
let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let hash: string;

beforeAll(async () => {
  hash = await hashPassword(PW);
});
beforeEach(async () => {
  db = openDb(":memory:");
  app = await buildApp(db);
});

const send = (
  method: "POST" | "PATCH" | "DELETE",
  url: string,
  payload?: Record<string, unknown>,
  headers?: Record<string, string>,
) => app.inject({ method, url, payload, headers });

const made = async (url: string, payload: Record<string, unknown>) => {
  const res = await send("POST", url, payload);
  expect(res.statusCode, res.body).toBe(201);
  return res.json();
};

/** A material, a name "PLA Matte" and its color "Plum". */
async function plum() {
  const material = await made("/api/filament-materials", { name: "PLA" });
  const name = await made("/api/filament-names", { materialId: material.id, name: "PLA Matte" });
  const color = await made("/api/filament-colors", {
    nameId: name.id,
    colorName: "Plum",
    colorHex: "#950051",
  });
  return { material, name, color };
}

const addCode = (colorId: string, kind: string, code: string, extra = {}) =>
  send("POST", "/api/filament-codes", { colorId, kind, code, ...extra });

describe("filament names, colors and codes (ADR-0029)", () => {
  it("a name, a color and a gtin code, listed with their texts and counts", async () => {
    const { material, name, color } = await plum();
    expect(name).toMatchObject({ brandId: null, brand: "", material: "PLA", colors: 0 });
    expect(color).toMatchObject({
      name: "PLA Matte",
      brand: "",
      material: "PLA",
      colorName: "Plum",
      codes: 0,
      source: "hand",
    });

    const code = await addCode(color.id, "gtin", "6977252427500");
    expect(code.statusCode, code.body).toBe(201);
    expect(code.json()).toMatchObject({ kind: "gtin", code: "06977252427500", refill: false });

    const names = (await app.inject(`/api/filament-names?materialId=${material.id}`)).json();
    expect(names.items.map((n: { colors: number }) => n.colors)).toEqual([1]);
    const colors = (await app.inject(`/api/filament-colors?nameId=${name.id}`)).json();
    expect(colors.items.map((c: { codes: number }) => c.codes)).toEqual([1]);
    const listed = (await app.inject(`/api/filament-codes?colorId=${color.id}`)).json();
    expect(listed).toHaveLength(1);
  });

  it("two brands may both have PLA Matte; the same brand may not", async () => {
    const material = await made("/api/filament-materials", { name: "PLA" });
    const a = await made("/api/filament-brands", { name: "Acme" });
    const b = await made("/api/filament-brands", { name: "Bolt" });
    const body = (brandId: string | null) => ({
      brandId,
      materialId: material.id,
      name: "PLA Matte",
    });
    await made("/api/filament-names", body(a.id));
    await made("/api/filament-names", body(b.id));
    const twice = await send("POST", "/api/filament-names", { ...body(a.id), name: "pla matte" });
    expect([twice.statusCode, twice.json().error.code]).toEqual([409, "duplicate"]);
    // No brand is one more, once.
    await made("/api/filament-names", body(null));
    const generic = await send("POST", "/api/filament-names", body(null));
    expect(generic.statusCode).toBe(409);
    const unknown = await send("POST", "/api/filament-names", {
      ...body(null),
      materialId: crypto.randomUUID(),
    });
    expect([unknown.statusCode, unknown.json().error.code]).toEqual([400, "invalid_reference"]);
  });

  it("a code is stored as parseCode and articleKey give it", async () => {
    const { color } = await plum();
    const bad = await addCode(color.id, "gtin", "6977252427501");
    expect([bad.statusCode, bad.json().error.code]).toEqual([400, "invalid_code"]);
    const text = await addCode(color.id, "gtin", "not a barcode");
    expect([text.statusCode, text.json().error.code]).toEqual([400, "invalid_code"]);
    const empty = await addCode(color.id, "article", "  ");
    expect(empty.statusCode).toBe(400);

    const article = await addCode(color.id, "article", " 11204 ");
    expect(article.json()).toMatchObject({ kind: "article", code: "11204" });
    const spaced = await addCode(color.id, "article", "ab 12");
    expect(spaced.json().code).toBe("AB12");
    // 12 digits (a UPC-A): 14 digits stored.
    const upc = await addCode(color.id, "gtin", "036000291452", { grams: 1000, refill: true });
    expect(upc.json()).toMatchObject({ code: "00036000291452", grams: 1000, refill: true });
    // Other text stays text.
    const other = await addCode(color.id, "other", "BOX  7");
    expect(other.json()).toMatchObject({ kind: "other", code: "BOX 7" });

    const dup = await addCode(color.id, "article", "11204");
    expect([dup.statusCode, dup.json().error.code]).toEqual([409, "duplicate"]);
    const unknown = await addCode(crypto.randomUUID(), "article", "1");
    expect([unknown.statusCode, unknown.json().error.code]).toEqual([400, "invalid_reference"]);

    // By kind, then code.
    const listed = (await app.inject(`/api/filament-codes?colorId=${color.id}`)).json();
    expect(listed.map((c: { kind: string; code: string }) => `${c.kind}:${c.code}`)).toEqual([
      "article:11204",
      "article:AB12",
      "gtin:00036000291452",
      "other:BOX 7",
    ]);
  });

  it("the same code may sit on a second color; a code's weight and refill can change", async () => {
    const { name, color } = await plum();
    const other = await made("/api/filament-colors", { nameId: name.id, colorName: "Sage" });
    expect(other.colorHex).toBe("#808080");
    const first = await addCode(color.id, "gtin", "6977252427500");
    const second = await addCode(other.id, "gtin", "6977252427500");
    expect([first.statusCode, second.statusCode]).toEqual([201, 201]);

    const patched = await send("PATCH", `/api/filament-codes/${first.json().id}`, {
      grams: 250,
      refill: true,
    });
    expect(patched.json()).toMatchObject({ grams: 250, refill: true });
    // An edit sets the weight and refill and clears the suggestion mark (Step 53).
    const stamped = await send("PATCH", `/api/filament-codes/${first.json().id}`, {
      suggestedAt: "2026-12-20T10:00:00.000Z",
    });
    expect(stamped.json().suggestedAt).toBe("2026-12-20T10:00:00.000Z");
    const edited = await send("PATCH", `/api/filament-codes/${first.json().id}`, {
      grams: 750,
      refill: false,
      suggestedAt: null,
    });
    expect(edited.json()).toMatchObject({ grams: 750, refill: false, suggestedAt: null });
    // The code itself is not editable.
    const code = await send("PATCH", `/api/filament-codes/${first.json().id}`, { code: "1" });
    expect(code.statusCode).toBe(400);
    expect((await send("DELETE", `/api/filament-codes/${first.json().id}`)).statusCode).toBe(204);
    expect((await send("DELETE", `/api/filament-codes/${first.json().id}`)).statusCode).toBe(404);
  });

  it("deleting a color deletes its codes and empties a spool's colorId", async () => {
    const { material, color } = await plum();
    await addCode(color.id, "article", "11204");
    const spool = await made("/api/filament/spools", {
      materialId: material.id,
      colorId: color.id,
      initialGrams: 1000,
    });
    expect(spool.colorId).toBe(color.id);
    const unknown = await send("POST", "/api/filament/spools", {
      materialId: material.id,
      colorId: crypto.randomUUID(),
    });
    expect([unknown.statusCode, unknown.json().error.code]).toEqual([400, "invalid_reference"]);

    expect((await send("DELETE", `/api/filament-colors/${color.id}`)).statusCode).toBe(204);
    expect(db.select().from(schema.filamentCodes).all()).toEqual([]);
    const after = (await app.inject(`/api/filament/spools/${spool.id}`)).json();
    expect(after).toMatchObject({ colorId: null, materialId: material.id });
  });

  it("deleting a name with colors is refused, and lists them", async () => {
    const { name, color } = await plum();
    const res = await send("DELETE", `/api/filament-names/${name.id}`);
    expect([res.statusCode, res.json().error.code]).toEqual([409, "in_use"]);
    expect(res.json().error.details.dependents).toMatchObject([
      { type: "filamentColor", total: 1, items: [{ id: color.id, label: "Plum" }] },
    ]);
    await send("DELETE", `/api/filament-colors/${color.id}`);
    expect((await send("DELETE", `/api/filament-names/${name.id}`)).statusCode).toBe(204);
  });

  it("a brand or material with a name is in use", async () => {
    const brand = await made("/api/filament-brands", { name: "Acme" });
    const material = await made("/api/filament-materials", { name: "PLA" });
    await made("/api/filament-names", {
      brandId: brand.id,
      materialId: material.id,
      name: "Matte",
    });
    for (const url of [
      `/api/filament-brands/${brand.id}`,
      `/api/filament-materials/${material.id}`,
    ]) {
      const res = await send("DELETE", url);
      expect(res.statusCode, url).toBe(409);
      expect(res.json().error.details.dependents[0].type).toBe("filamentName");
    }
  });

  it("filters and sorts a color list by its name's brand and material", async () => {
    const material = await made("/api/filament-materials", { name: "PLA" });
    const brand = await made("/api/filament-brands", { name: "Acme" });
    const a = await made("/api/filament-names", {
      brandId: brand.id,
      materialId: material.id,
      name: "Matte",
    });
    const b = await made("/api/filament-names", { materialId: material.id, name: "Basic" });
    await made("/api/filament-colors", { nameId: a.id, colorName: "Red" });
    await made("/api/filament-colors", { nameId: b.id, colorName: "Blue" });
    const names = async (query: string) =>
      (await app.inject(`/api/filament-colors?${query}`))
        .json()
        .items.map((c: { colorName: string }) => c.colorName);
    expect(await names(`brandId=${brand.id}`)).toEqual(["Red"]);
    expect(await names("brandId=~acm")).toEqual(["Red"]);
    expect(await names("sort=brand")).toEqual(["Blue", "Red"]);
    expect(await names("sort=-colorName")).toEqual(["Red", "Blue"]);
    expect(await names("colorName=blu")).toEqual(["Blue"]);
  });
});

describe("rights (ADR-0029)", () => {
  const userApp = async (role: RoleBuiltIn) => {
    const u = db
      .insert(schema.users)
      .values({
        email: `${role}@x.io`,
        displayName: role,
        roleId: BUILT_IN_ROLE_IDS[role],
        passwordHash: hash,
      })
      .returning()
      .get();
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: u.email, password: PW },
    });
    return String(res.headers["set-cookie"] ?? "").split(";")[0] ?? "";
  };

  it("an Editor adds and deletes codes but no names or colors; a Viewer only reads", async () => {
    // The first user turns the accounts on: an Admin makes the rows.
    const admin = await userApp("admin");
    const as = (cookie: string) => ({
      get: (url: string) => app.inject({ url, headers: { cookie } }),
      send: (method: "POST" | "PATCH" | "DELETE", url: string, payload?: Record<string, unknown>) =>
        app.inject({ method, url, payload, headers: { cookie } }),
    });
    const a = as(admin);
    const material = (await a.send("POST", "/api/filament-materials", { name: "PLA" })).json();
    const nameRes = await a.send("POST", "/api/filament-names", {
      materialId: material.id,
      name: "PLA Matte",
    });
    expect(nameRes.statusCode, nameRes.body).toBe(201);
    const color = (
      await a.send("POST", "/api/filament-colors", { nameId: nameRes.json().id, colorName: "Plum" })
    ).json();

    const editor = as(await userApp("editor"));
    const viewer = as(await userApp("viewer"));

    const added = await editor.send("POST", "/api/filament-codes", {
      colorId: color.id,
      kind: "article",
      code: "11204",
    });
    expect(added.statusCode, added.body).toBe(201);
    expect(
      (
        await editor.send("POST", "/api/filament-names", {
          materialId: material.id,
          name: "PLA Basic",
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await editor.send("POST", "/api/filament-colors", {
          nameId: nameRes.json().id,
          colorName: "X",
        })
      ).statusCode,
    ).toBe(403);
    expect((await editor.get("/api/filament-names")).statusCode).toBe(200);
    expect((await editor.get("/api/filament-colors")).statusCode).toBe(200);

    expect((await viewer.get(`/api/filament-codes?colorId=${color.id}`)).json()).toHaveLength(1);
    const refused = await viewer.send("POST", "/api/filament-codes", {
      colorId: color.id,
      kind: "article",
      code: "2",
    });
    expect(refused.statusCode).toBe(403);
    expect((await viewer.send("DELETE", `/api/filament-codes/${added.json().id}`)).statusCode).toBe(
      403,
    );

    expect((await editor.send("DELETE", `/api/filament-codes/${added.json().id}`)).statusCode).toBe(
      204,
    );
    // An Admin can do everything.
    expect((await a.send("DELETE", `/api/filament-colors/${color.id}`)).statusCode).toBe(204);
    expect((await a.send("DELETE", `/api/filament-names/${nameRes.json().id}`)).statusCode).toBe(
      204,
    );
    expect(
      db
        .select()
        .from(schema.filamentNames)
        .where(eq(schema.filamentNames.name, "PLA Matte"))
        .all(),
    ).toEqual([]);
  });
});

describe("filament databases (Step 22)", () => {
  const userApp = async (role: RoleBuiltIn) => {
    const u = db
      .insert(schema.users)
      .values({
        email: `${role}@x.io`,
        displayName: role,
        roleId: BUILT_IN_ROLE_IDS[role],
        passwordHash: hash,
      })
      .returning()
      .get();
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: u.email, password: PW },
    });
    return String(res.headers["set-cookie"] ?? "").split(";")[0] ?? "";
  };

  it("a Viewer lists the filament databases; an Editor may not refresh", async () => {
    const viewer = { cookie: await userApp("viewer") };
    const editor = { cookie: await userApp("editor") };
    const listed = await app.inject({
      url: "/api/catalog/filament-databases",
      headers: { cookie: viewer.cookie },
    });
    expect(listed.statusCode, listed.body).toBe(200);
    expect(listed.json()).toEqual([]);
    const refreshed = await app.inject({
      method: "POST",
      url: `/api/catalog/filament-databases/${crypto.randomUUID()}/refresh`,
      headers: { cookie: editor.cookie },
    });
    expect(refreshed.statusCode).toBe(403);
  });
});
