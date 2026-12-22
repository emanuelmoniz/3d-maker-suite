import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  addDays,
  BUILT_IN_DOCUMENT_TEMPLATES,
  BUILT_IN_ROLE_IDS,
  computeQuote,
  type DocumentLogoSize,
  type DocumentTemplate,
  legacyLayout,
  localDay,
  sectionsFromLegacy,
} from "@3d-maker-suite/core";
import { openDb } from "@3d-maker-suite/db";
import { sql } from "drizzle-orm";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";
import { quoteDocumentModel } from "./lib/quoteDocument.ts";
import { LEGACY_BUILT_IN } from "./testDocumentGolden.ts";
import { DOCUMENT_LABELS as LABELS } from "./testLabels.ts";
import { signedIn } from "./testRealDb.ts";
import { QUOTE_BODY } from "./testSeed.ts";

let db: ReturnType<typeof openDb>;
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "quote-doc-"));
  db = openDb(":memory:");
  app = await buildApp(db, false, dir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const send = (method: "POST" | "PATCH" | "DELETE" | "PUT", url: string, payload?: object) =>
  app.inject({ method, url, payload });
const generate = (id: string) =>
  send("POST", `/api/costs/quotes/${id}/document`, { labels: LABELS });
const download = (id: string) => app.inject(`/api/costs/quotes/${id}/document`);

const BUILT_IN = BUILT_IN_DOCUMENT_TEMPLATES.en[0] as DocumentTemplate;
/** The 6.4 template's fields, which these tests change: since 6.5.0 Step 5 they become sections. */
type Legacy = Partial<Omit<typeof LEGACY_BUILT_IN, "logoSize">> & {
  logoSize?: DocumentLogoSize | null;
};
/** A template as the API takes it, from the 6.4 built-in changed by `edits`. */
const fromLegacy = (edits: Legacy) => {
  const old = { ...LEGACY_BUILT_IN, ...edits };
  return {
    format: old.format,
    layout: legacyLayout(old.layout),
    content: sectionsFromLegacy(old, old.layout),
  };
};
/**
 * The built-in quote template changed by `edits` (6.4 fields, as sections), and new ones from
 * `more` (6.4.0 Step 22a; through the templates' API since 6.5.0 Step 2). Returns the new ones' ids.
 */
async function templates(edits: Legacy, ...more: Legacy[]) {
  await send("POST", `/api/document-templates/${BUILT_IN.id}/reset`);
  const res = await send("PATCH", `/api/document-templates/${BUILT_IN.id}`, fromLegacy(edits));
  expect(res.statusCode, res.body).toBe(200);
  const ids: string[] = [];
  for (const [i, x] of more.entries())
    ids.push(
      (
        await send("POST", "/api/document-templates", {
          name: `T${i}`,
          type: "quote",
          ...fromLegacy(x),
        })
      ).json().id,
    );
  return ids;
}

/** Each page's text, its pieces joined without any white space (pdf.js spaces cells unevenly). */
async function pagesOf(pdf: Buffer) {
  const doc = await getDocument({ data: new Uint8Array(pdf) }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    pages.push(squash(c.items.map((it) => ("str" in it ? it.str : "")).join("")));
  }
  return pages;
}

const squash = (text: string) => text.replace(/\s+/g, "");
const tax = (name: string, percent: number) => ({ id: name, name, percent });
const QUOTE_SETTINGS_NONE = {
  laborHours: 0,
  laborRatePerHour: 0,
  failureMarginPct: 0,
  markupPct: 0,
  quantity: 1,
};

/** Two projects and uploads, labor, a discount on each target and two taxes (one included). */
async function fullQuote() {
  const lamp = (await send("POST", "/api/projects", { name: "Lamp" })).json();
  const vase = (await send("POST", "/api/projects", { name: "Vaso ő ł č" })).json();
  const client = (
    await send("POST", "/api/clients", {
      name: "Zoë Brontë",
      mobile: "+351 900 000 000",
      vat: "123456789",
      email: "zoe@example.com",
      addressLine1: "Rua da Graça 1",
      postalCode: "1170-165",
      city: "Lisboa",
    })
  ).json();
  const settings = {
    laborHours: 1.5,
    laborRatePerHour: 1500,
    failureMarginPct: 10,
    markupPct: 30,
    quantity: 3,
    taxes: {
      production: { on: true, tax: tax("IVA", 23), included: false },
      labour: { on: true, tax: tax("Reduced", 6), included: true },
    },
    discounts: {
      production: { on: true, type: "percent" as const, value: 10 },
      labour: { on: true, type: "amount" as const, value: 500 },
    },
  };
  const quote = computeQuote(1234, settings, [
    { projectId: lamp.id, unitCost: 700 },
    { projectId: vase.id, unitCost: 334 },
    { projectId: null, unitCost: 200 },
  ]);
  const res = await send("POST", "/api/costs/quotes", {
    ...QUOTE_BODY,
    notes: "Delivery in 5 days.",
    projectIds: [lamp.id, vase.id],
    clientId: client.id,
    validUntil: "2027-01-02",
    form: { laborHours: 1.5, laborRate: 15 },
    quote,
  });
  expect(res.statusCode).toBe(201);
  return res.json();
}

describe("quote document", () => {
  it("prints the number, client, lines, discounts, taxes and totals", async () => {
    await send("PATCH", "/api/preferences", {
      companyName: "Impressões Łódź",
      companyPostalCode: "1000-001",
      companyCity: "Lisboa",
      companyCountry: "Portugal",
      companyVat: "PT501234567",
      dateFormat: "DD/MM/YYYY",
    });
    await templates({ footer: "Not an invoice." });
    const q = await fullQuote();
    expect(q.documentAt).toBeNull();
    expect((await download(q.id)).statusCode).toBe(404);

    const made = await generate(q.id);
    expect(made.statusCode).toBe(200);
    expect(made.json().documentAt).toEqual(expect.any(String));
    expect(made.json().updatedAt).toBe(q.updatedAt);

    const res = await download(q.id);
    expect(res.headers["content-type"]).toBe("application/pdf");
    expect(res.headers["content-disposition"]).toBe(
      `attachment; filename*=UTF-8''${new Date().getFullYear()}-001.pdf`,
    );
    const [page] = await pagesOf(res.rawPayload);
    for (const text of [
      "Impressões Łódź",
      // A line per address variable, the VAT number under them (6.4.0 Step 22a).
      "1000-001 Lisboa Portugal VAT: PT501234567",
      `Number ${new Date().getFullYear()}/001`,
      "02/01/2027",
      "Zoë Brontë",
      "Rua da Graça 1",
      // The window holds the name and address; the rest is under the quote's details.
      "Rua da Graça 1 1170-165 Lisboa Quote",
      "Client details VAT number 123456789 Email zoe@example.com Phone +351900000000",
      // Lines: each project at its share of the production price per print, then uploads, labor.
      "Lamp 3 €9.79 23% €29.37",
      "Vaso ő ł č 3 €4.67 23% €14.01",
      "Uploaded files 3 €2.81 23% €8.43",
      "Labor 4.5 h €15.00 6% incl. €67.50",
      "Subtotal€119.31",
      "Discount on production (10%)-€5.18",
      "Discount on labor-€5.00",
      "Net€105.59",
      "IVA (23%)€10.72",
      "Reduced (6%)€3.54",
      "Total€119.85",
      "Delivery in 5 days.",
      "Not an invoice.",
      "Page 1 of 1",
    ])
      expect(page).toContain(squash(text));
    // Project numbers aren't shown.
    expect(page).not.toMatch(/\b00[12]-Lamp/);
  });

  it("names each uploaded file of its own from the form (6.6.0 Step 25)", async () => {
    const quote = computeQuote(300, QUOTE_SETTINGS_NONE, [
      { projectId: null, key: "upload:aaa", unitCost: 100 },
      { projectId: null, key: "upload:bbb", unitCost: 200 },
    ]);
    const res = await send("POST", "/api/costs/quotes", {
      ...QUOTE_BODY,
      projectIds: [],
      form: {
        uploads: [
          { id: "aaa", name: "Bracket" },
          { id: "bbb", name: "Hook.3mf" },
        ],
      },
      quote,
    });
    expect(res.statusCode).toBe(201);
    const q = res.json();
    expect((await generate(q.id)).statusCode).toBe(200);
    const [page] = await pagesOf((await download(q.id)).rawPayload);
    expect(page).toContain(squash("Bracket"));
    expect(page).toContain(squash("Hook.3mf"));
    // One line per file, so the default uploads name is not there.
    expect(page).not.toContain(squash("Uploaded files"));
  });

  it("adds the project labor to the labor line, once", async () => {
    const lamp = (await send("POST", "/api/projects", { name: "Lamp" })).json();
    // labor 0.5 h × 10.00 per print (1000 over 2) + project 2 h × 10.00 (2000) = 3000.
    const quote = computeQuote(
      600,
      {
        laborHours: 0.5,
        laborRatePerHour: 1000,
        failureMarginPct: 0,
        markupPct: 0,
        quantity: 2,
        projectLaborHours: 2,
        projectLaborRatePerHour: 1000,
      },
      [{ projectId: lamp.id, unitCost: 600 }],
    );
    const q = (
      await send("POST", "/api/costs/quotes", {
        ...QUOTE_BODY,
        projectIds: [lamp.id],
        form: { laborHours: 0.5, laborRate: 10, projectLaborHours: 2, projectLaborRate: 10 },
        quote,
      })
    ).json();
    await generate(q.id);
    const [page] = await pagesOf((await download(q.id)).rawPayload);
    // One labor line: 0.5 × 2 + 2 = 3 h at 10.00, both kinds added together.
    for (const text of ["Lamp 2 €6.00 €12.00", "Labor 3 h €10.00 €30.00", "Total€42.00"])
      expect(page).toContain(squash(text));
  });

  it("uses the typed overrides for the lines, the names and the labour", async () => {
    const lamp = (await send("POST", "/api/projects", { name: "Lamp" })).json();
    const quote = computeQuote(
      600,
      {
        laborHours: 1,
        laborRatePerHour: 1000,
        failureMarginPct: 10,
        markupPct: 20,
        quantity: 2,
      },
      [
        { projectId: lamp.id, unitCost: 300 },
        { projectId: null, unitCost: 300 },
      ],
      {
        prices: { [lamp.id]: 5000, uploads: 1000 },
        labor: 2500,
        manual: [{ id: "m1", price: 700, kind: "production" }],
      },
    );
    const q = (
      await send("POST", "/api/costs/quotes", {
        ...QUOTE_BODY,
        projectIds: [lamp.id],
        form: {
          laborHours: 1,
          laborRate: 10,
          overrides: {
            names: { [lamp.id]: "Table lamp", uploads: "Gifts", labor: "Setup fee" },
            prices: { [lamp.id]: 50, uploads: 10 },
            labor: 25,
            manual: [{ id: "m1", name: "Assembly", price: 7, kind: "production" }],
          },
        },
        quote,
      })
    ).json();
    await generate(q.id);
    const [page] = await pagesOf((await download(q.id)).rawPayload);
    // Each line at its typed final, flat: no prints multiplying it, no margin or markup. The
    // overrides name the project, the uploads and the labour; the labour is one flat line; the
    // manual one follows.
    for (const text of [
      "Table lamp 1 €50.00 €50.00",
      "Gifts 1 €10.00 €10.00",
      "Assembly 1 €7.00 €7.00",
      "Setup fee 1 €25.00 €25.00",
      "Total€92.00",
    ])
      expect(page).toContain(squash(text));
    expect(page).not.toContain("Lamp");
    expect(page).not.toContain("Uploadedfiles");
    expect(page).not.toContain("Labor");
  });

  it("names the generic client, and counts Valid until from today without a saved date", async () => {
    await send("PATCH", "/api/preferences", { quoteValidityDays: 15 });
    await templates({ genericClient: "Walk-in" });
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    expect(q.validUntil).toBeNull();
    await generate(q.id);
    const [page] = await pagesOf((await download(q.id)).rawPayload);
    // No "To": the window of the envelope shows the client (6.4.0 Step 22).
    expect(page).toMatch(/^Walk-inQuote/);
    expect(page).not.toContain("Clientdetails");
    // Default date format YYYY/MM/DD; the line is "Production", the quote has no project.
    const until = addDays(localDay(new Date().toISOString()), 15).replaceAll("-", "/");
    expect(page).toContain(`Validuntil${until}`);
    expect(page).toContain("Production1€0.02€0.02");
    expect(page).not.toContain("Labor");
  });

  it("goes over several pages with the footer on each", async () => {
    await templates({ footer: "Footer text" });
    const projects = [];
    for (let i = 1; i <= 60; i++)
      projects.push((await send("POST", "/api/projects", { name: `Part ${i}` })).json().id);
    const quote = computeQuote(
      6000,
      { laborHours: 0, laborRatePerHour: 0, failureMarginPct: 0, markupPct: 0, quantity: 1 },
      projects.map((projectId) => ({ projectId, unitCost: 100 })),
    );
    const q = (
      await send("POST", "/api/costs/quotes", {
        ...QUOTE_BODY,
        projectIds: projects,
        notes: "Long notes, ção. ".repeat(200),
        quote,
      })
    ).json();
    await generate(q.id);
    const pages = await pagesOf((await download(q.id)).rawPayload);
    expect(pages.length).toBeGreaterThanOrEqual(3);
    for (const [i, page] of pages.entries()) {
      expect(page).toContain("Footertext");
      expect(page).toContain(`Page${i + 1}of${pages.length}`);
    }
    const all = pages.join("");
    for (let i = 1; i <= 60; i++) expect(all).toContain(`Part${i}1€1.00€1.00`);
    expect(all).toContain("Total€60.00");
    // The table's header again on the page it goes on to.
    expect(pages[1]).toContain("DescriptionQtyUnitpriceTaxAmount");
  });

  it("goes stale after a change, not after archiving; deleted with the quote", async () => {
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    const made = (await generate(q.id)).json();
    const at = made.documentAt;
    const patch = (body: object) => send("PATCH", `/api/costs/quotes/${q.id}`, body);

    const archived = (await patch({ archived: true })).json();
    expect(archived.archivedAt).not.toBeNull();
    expect(archived.updatedAt).toBe(made.updatedAt);

    await new Promise((r) => setTimeout(r, 5));
    const renamed = (await patch({ archived: false, notes: "Bowl" })).json();
    expect(renamed.updatedAt > at).toBe(true);

    // Again: projects alone count as a change too.
    const again = (await generate(q.id)).json();
    expect(again.documentAt > again.updatedAt).toBe(true);
    await new Promise((r) => setTimeout(r, 5));
    const project = (await send("POST", "/api/projects", { name: "Lid" })).json();
    expect((await patch({ projectIds: [project.id] })).json().updatedAt > again.documentAt).toBe(
      true,
    );
    expect((await download(q.id)).headers["content-disposition"]).toContain(
      `${new Date().getFullYear()}-001.pdf`,
    );

    const file = join(dir, "quote-docs", `${q.id}.pdf`);
    expect(existsSync(file)).toBe(true);
    expect((await send("DELETE", `/api/costs/quotes/${q.id}`)).statusCode).toBe(204);
    expect(existsSync(file)).toBe(false);
  });

  it("draws a PNG, JPEG or SVG logo; an SVG's links to files are not followed", async () => {
    // 1×1 images.
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const jpeg = Buffer.from(
      "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
      "base64",
    );
    const secret = join(dir, "secret.png");
    writeFileSync(secret, png);
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    const logo = async (type: string, body: Buffer | string) => {
      const put = await app.inject({
        method: "PUT",
        url: "/api/branding/company-logo",
        headers: { "content-type": type },
        payload: body,
      });
      expect(put.statusCode).toBe(200);
      expect((await generate(q.id)).statusCode).toBe(200);
      return (await download(q.id)).rawPayload.toString("latin1");
    };
    const image = /\/Subtype \/Image/;
    expect(await logo("image/png", png)).toMatch(image);
    expect(await logo("image/jpeg", jpeg)).toMatch(image);
    const svg = (inner: string) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="red"/>${inner}</svg>`;
    expect(await logo("image/svg+xml", svg(""))).not.toMatch(image);
    expect(
      await logo(
        "image/svg+xml",
        svg(`<image href="data:image/png;base64,${png.toString("base64")}" width="5" height="5"/>`),
      ),
    ).toMatch(image);
    for (const href of [secret, `file:///${secret.replaceAll("\\", "/")}`])
      expect(
        await logo("image/svg+xml", svg(`<image href="${href}" width="5" height="5"/>`)),
      ).not.toMatch(image);
    // A logo that can't be read is left out; the document is still made.
    expect(await logo("image/png", Buffer.from("not a png"))).not.toMatch(image);
  });

  it("prints € and Latin letters with an embedded font that has them", async () => {
    // fontkit through PDFKit, which embeds the font with it.
    const require = createRequire(createRequire(import.meta.url).resolve("pdfkit"));
    const fontkit = require("fontkit") as {
      create(b: Buffer): { hasGlyphForCodePoint(c: number): boolean };
    };
    for (const name of [
      "Inter-Regular.ttf",
      "Inter-SemiBold.ttf",
      "Inter-Italic.ttf",
      "Inter-SemiBoldItalic.ttf",
    ]) {
      const font = fontkit.create(
        readFileSync(new URL(`../assets/fonts/${name}`, import.meta.url)),
      );
      for (const c of "€çãõáéíóúâêôàüñßÇÃÕŁłŐőČčŘřŽžŚśĄąĘęİış")
        expect(font.hasGlyphForCodePoint(c.codePointAt(0) ?? 0), `${name} ${c}`).toBe(true);
    }
  });

  it("needs write to make the document, read to download it", async () => {
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    await generate(q.id);
    const { cookie } = await signedIn(db, app, "reader", { costs: "read" });
    const as = (o: object) => app.inject({ ...o, headers: { cookie } });
    expect((await as({ url: `/api/costs/quotes/${q.id}/document` })).statusCode).toBe(200);
    expect(
      (
        await as({
          method: "POST",
          url: `/api/costs/quotes/${q.id}/document`,
          payload: { labels: LABELS },
        })
      ).statusCode,
    ).toBe(403);
    const writer = await signedIn(db, app, "writer", { costs: "write" });
    const made = await app.inject({
      method: "POST",
      url: `/api/costs/quotes/${q.id}/document`,
      payload: { labels: LABELS },
      headers: { cookie: writer.cookie },
    });
    expect(made.statusCode).toBe(200);
  });

  it("keeps each project as quoted and the client's reference; an older quote still makes its document", async () => {
    const lamp = (
      await send("POST", "/api/projects", { name: "Lamp", description: "A desk lamp" })
    ).json();
    const tags = await Promise.all(
      ["Home", "Gifts"].map(
        async (name) => (await send("POST", "/api/tags", { name, color: "#ff0000" })).json().id,
      ),
    );
    expect(
      (await send("PUT", `/api/tags/taggings/project/${lamp.id}`, { tagIds: tags })).statusCode,
    ).toBe(200);
    const figures = { grams: 120, printTimeSeconds: 8100, plates: 2, meters: null };
    const made = await send("POST", "/api/costs/quotes", {
      ...QUOTE_BODY,
      projectIds: [lamp.id],
      clientReference: "  PO-77 ",
      quote: { ...QUOTE_BODY.quote, details: { [lamp.id]: figures } },
    });
    expect(made.statusCode, made.body).toBe(201);
    const q = made.json();
    expect(q.clientReference).toBe("PO-77");
    // The browser's figures, and the project as it was when saved (tags by name).
    expect(q.quote.details[lamp.id]).toEqual({
      ...figures,
      project: {
        name: "Lamp",
        number: lamp.number,
        description: "A desk lamp",
        tags: ["Gifts", "Home"],
        updatedAt: expect.any(String),
        // No plates: no setup to go out of date (6.5.0 Step 6b).
        setupAt: null,
      },
    });
    const line = async () => {
      await generate(q.id);
      return (await pagesOf((await download(q.id)).rawPayload))[0] ?? "";
    };
    // Renamed after the quote: the document says what was quoted, until the price is saved again.
    await send("PATCH", `/api/projects/${lamp.id}`, { name: "Desk lamp" });
    expect(await line()).toContain("Lamp1€0.02");
    expect(await line()).not.toContain("Desklamp");
    const again = await send("PATCH", `/api/costs/quotes/${q.id}`, { quote: QUOTE_BODY.quote });
    expect(again.json().quote.details[lamp.id].project.name).toBe("Desk lamp");
    expect(await line()).toContain("Desklamp1€0.02");
    // Emptied: no reference.
    expect(
      (await send("PATCH", `/api/costs/quotes/${q.id}`, { clientReference: " " })).json(),
    ).toMatchObject({ clientReference: null });

    // As a quote saved before 6.5.0 Step 6 is stored: no details, no reference.
    db.run(sql`UPDATE quotes SET quote = json_remove(quote, '$.details'), client_reference = NULL`);
    const old = await app.inject(`/api/costs/quotes/${q.id}`);
    expect(old.statusCode).toBe(200);
    expect(old.json()).toMatchObject({ clientReference: null });
    expect(old.json().quote.details).toBeUndefined();
    // Its line takes the project as it is now.
    expect(await line()).toContain("Desklamp1€0.02");
  });

  it("prices and splits each added line by its kind (6.5.0 Step 12b)", async () => {
    const quote = computeQuote(
      0,
      {
        laborHours: 0,
        laborRatePerHour: 0,
        failureMarginPct: 10,
        markupPct: 0,
        quantity: 1,
        discounts: { production: { on: true, type: "percent", value: 10 } },
        taxes: {
          production: { on: true, tax: tax("IVA", 23), included: false },
          labour: { on: true, tax: tax("Reduced", 6), included: false },
          other: { on: true, tax: tax("Zero", 5), included: false },
        },
      },
      [],
      {
        manual: [
          { id: "p", price: 1000, kind: "production" },
          { id: "l", price: 500, kind: "labour" },
          { id: "o", price: 900, kind: "other" },
        ],
      },
    );
    const q = (
      await send("POST", "/api/costs/quotes", {
        ...QUOTE_BODY,
        form: {
          overrides: {
            manual: [
              { id: "p", name: "Parts", price: 10, kind: "production" },
              { id: "l", name: "Assembly", price: 5, kind: "labour" },
              { id: "o", name: "Shipping", price: 9, kind: "other" },
            ],
          },
        },
        quote,
      })
    ).json();
    await templates({});
    await generate(q.id);
    const [page] = await pagesOf((await download(q.id)).rawPayload);
    // Production 10.00 less 10 %, IVA 23 % on 9.00; labor 5.00 at 6 %; other 9.00 at 5 %, no discount.
    for (const text of [
      "Parts 1 €10.00 23% €10.00",
      "Assembly 1 €5.00 6% €5.00",
      "Shipping 1 €9.00 5% €9.00",
      "Discount on production (10%)-€1.00",
      "IVA (23%)€2.07",
      "Reduced (6%)€0.30",
      "Zero (5%)€0.45",
      "Total€25.82",
    ])
      expect(page).toContain(squash(text));
  });

  it("an added line saved before Step 12b: Other after the upgrade, its stored price kept", async () => {
    const vat = { on: true, tax: tax("IVA", 23), included: false };
    const quote = computeQuote(0, { ...QUOTE_SETTINGS_NONE, taxes: { production: vat } }, [], {
      manual: [{ id: "m1", price: 900, kind: "production" }],
    });
    const q = (
      await send("POST", "/api/costs/quotes", {
        ...QUOTE_BODY,
        form: {
          taxes: { production: vat },
          overrides: { manual: [{ id: "m1", name: "Box", price: 9, kind: "production" }] },
        },
        quote,
      })
    ).json();
    // As 6.5.0-alpha.1 stored it: no kind on the line, no tax on other, no target in the prices.
    db.run(sql`UPDATE quotes SET
      form = json_remove(form, '$.overrides.manual[0].kind'),
      quote = json_remove(quote, '$.lines[0].target')`);
    const migration = readFileSync(
      new URL("../../../packages/db/migrations/0175_quote_line_kinds.sql", import.meta.url),
      "utf8",
    );
    for (const statement of migration.split("--> statement-breakpoint")) db.run(sql.raw(statement));

    const res = await app.inject(`/api/costs/quotes/${q.id}`);
    expect(res.statusCode).toBe(200);
    const read = res.json();
    expect(read.form.overrides.manual).toEqual([
      { id: "m1", name: "Box", price: 9, kind: "other" },
    ]);
    expect(read.form.taxes.other).toEqual(vat);
    // The prices as saved: the line was production then, under IVA; nothing went stale.
    expect(read.quote.lines).toEqual([{ key: "m1", kind: "manual", unitPrice: 900, quantity: 1 }]);
    expect(read.quote.total).toBe(900 + 207);
    expect(read.updatedAt).toBe(q.updatedAt);
    expect((await generate(q.id)).statusCode).toBe(200);
    const [page] = await pagesOf((await download(q.id)).rawPayload);
    for (const text of ["Box 1 €9.00 23% €9.00", "IVA (23%)€2.07", "Total€11.07"])
      expect(page).toContain(squash(text));
  });

  it("refuses labels it doesn't know or misses", async () => {
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    const { labor: _, ...missing } = LABELS;
    // A column's header too (6.5.0 Step 6): every column the type offers has one.
    const { grams: __, ...columns } = LABELS.columns;
    for (const labels of [missing, { ...LABELS, columns }])
      expect(
        (await send("POST", `/api/costs/quotes/${q.id}/document`, { labels })).statusCode,
      ).toBe(400);
    expect(
      (await send("POST", `/api/costs/quotes/${q.id}/document`, { labels: { ...LABELS, x: "y" } }))
        .statusCode,
    ).toBe(400);
  });
});

describe("document templates (6.4.0 Step 22a)", () => {
  const sizeOf = async (pdf: Buffer) => {
    const doc = await getDocument({ data: new Uint8Array(pdf) }).promise;
    const [, , w, h] = (await doc.getPage(1)).view as number[];
    return [Math.round(w ?? 0), Math.round(h ?? 0)];
  };
  const A4 = [595, 842];
  const LETTER = [612, 792];
  const SAMPLE = {
    client: {
      name: "Sample Client",
      addressLine1: "1 Sample Street",
      addressLine2: "",
      postalCode: "",
      city: "Sampletown",
      country: "",
      vat: "999999999",
      email: "client@example.com",
      phone: "+1 555 0100",
    },
    projects: ["Desk lamp", "Phone stand"],
    notes: "Sample notes.",
  };
  const preview = (template: object, headers: Record<string, string> = {}) =>
    app.inject({
      method: "POST",
      url: "/api/costs/document-templates/preview",
      payload: { template, labels: LABELS, sample: SAMPLE },
      headers,
    });

  it("lays the page out on A4 or Letter, as the default template says", async () => {
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    await generate(q.id);
    expect(await sizeOf((await download(q.id)).rawPayload)).toEqual(A4);
    await templates({ format: "LETTER" });
    await generate(q.id);
    expect(await sizeOf((await download(q.id)).rawPayload)).toEqual(LETTER);
  });

  it("fills the title and blocks; Markdown, lists, and a line of empty variables left out", async () => {
    await send("PATCH", "/api/preferences", { companyName: "Acme", companyVat: "" });
    await templates({
      title: "Offer {{quote.number}}",
      intro: "Dear *{{client.name}}*,\n\n- First [point](https://example.com)\n2. Second",
      footer: "**Thanks** from {{company.name}}",
    });
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    await generate(q.id);
    const [page] = await pagesOf((await download(q.id)).rawPayload);
    const year = new Date().getFullYear();
    expect(page).toContain(`Offer${year}/001`);
    expect(page).toContain("DearFinalconsumer,•Firstpoint2.Second");
    expect(page).toContain("ThanksfromAcme");
    // No VAT number: its line goes, label and all.
    expect(page).not.toContain("VAT");
    // No Markdown signs left.
    expect(page).not.toMatch(/[*[\]]/);
  });

  it("uses the quote's own template, the default once it is removed; picking one is a change", async () => {
    const [letter] = await templates({}, { title: "Letter one", format: "LETTER" });
    const q = (
      await send("POST", "/api/costs/quotes", { ...QUOTE_BODY, documentTemplateId: letter })
    ).json();
    expect(q.documentTemplateId).toBe(letter);
    const made = (await generate(q.id)).json();
    let pdf = (await download(q.id)).rawPayload;
    expect(await sizeOf(pdf)).toEqual(LETTER);
    expect((await pagesOf(pdf))[0]).toContain("Letterone");

    expect((await send("DELETE", `/api/document-templates/${letter}`)).statusCode).toBe(204);
    await generate(q.id);
    pdf = (await download(q.id)).rawPayload;
    expect(await sizeOf(pdf)).toEqual(A4);
    expect((await pagesOf(pdf))[0]).toContain("Quote");

    await new Promise((r) => setTimeout(r, 5));
    const picked = (
      await send("PATCH", `/api/costs/quotes/${q.id}`, { documentTemplateId: null })
    ).json();
    expect(picked.updatedAt > made.documentAt).toBe(true);
  });

  it("leaves the logo out when the template says so", async () => {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    await app.inject({
      method: "PUT",
      url: "/api/branding/company-logo",
      headers: { "content-type": "image/png" },
      payload: png,
    });
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    const image = /\/Subtype \/Image/;
    await generate(q.id);
    expect((await download(q.id)).rawPayload.toString("latin1")).toMatch(image);
    await templates({ showLogo: false });
    await generate(q.id);
    expect((await download(q.id)).rawPayload.toString("latin1")).not.toMatch(image);
  });

  /** Where each piece of text starts on page 1: x from the left, y from the top, in points. */
  const placesOf = async (pdf: Buffer) => {
    const page = await (await getDocument({ data: new Uint8Array(pdf) }).promise).getPage(1);
    const height = (page.view as number[])[3] ?? 0;
    const { items } = await page.getTextContent();
    return new Map(
      items.flatMap((it) =>
        "str" in it && it.str.trim()
          ? [
              [
                it.str.trim(),
                { x: it.transform[4] as number, y: height - (it.transform[5] as number) },
              ],
            ]
          : [],
      ),
    );
  };
  /** The drawn images of page 1: left edge and size, in points. */
  const imagesOf = async (pdf: Buffer) => {
    const page = await (await getDocument({ data: new Uint8Array(pdf) }).promise).getPage(1);
    const ops = await page.getOperatorList();
    const out: { x: number; width: number; height: number }[] = [];
    let last: number[] = [];
    for (const [i, fn] of ops.fnArray.entries()) {
      if (fn === OPS.transform) last = ops.argsArray[i] as number[];
      if (fn === OPS.paintImageXObject)
        out.push({
          x: last[4] ?? 0,
          width: Math.abs(last[0] ?? 0),
          height: Math.abs(last[3] ?? 0),
        });
    }
    return out;
  };
  const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  const MM = 72 / 25.4;

  it("puts the branding left and the client in a DL window, or right and the client in a US #10 window", async () => {
    await send("PATCH", "/api/preferences", { companyName: "Acme" });
    const client = (
      await send("POST", "/api/clients", {
        name: "Zoe",
        mobile: "1",
        email: "zoe@a-long-domain.io",
      })
    ).json();
    const q = (
      await send("POST", "/api/costs/quotes", { ...QUOTE_BODY, clientId: client.id })
    ).json();
    await generate(q.id);
    let at = await placesOf((await download(q.id)).rawPayload);
    // The date, its label and the client's email with its label start together.
    const email = at.get("zoe@a-long-domain.io")?.x ?? 0;
    expect(at.get("Date")?.x).toBeCloseTo(email, 1);
    expect(at.get("Email")?.x).toBeCloseTo(email, 1);
    // Branding on the left (the default): the client 110 mm in, 50 mm down (to its first baseline).
    expect(at.get("Acme")?.x).toBeCloseTo(50, 0);
    expect(at.get("Zoe")?.x).toBeCloseTo(110 * MM, 0);
    expect(at.get("Zoe")?.y).toBeGreaterThan(50 * MM);
    expect(at.get("Zoe")?.y).toBeLessThan(50 * MM + 14);

    await templates({ layout: "brandingRight", format: "LETTER" });
    await generate(q.id);
    at = await placesOf((await download(q.id)).rawPayload);
    // 7/8 in in, 2 in down; the company ends on the right margin.
    expect(at.get("Zoe")?.x).toBeCloseTo(0.875 * 72, 0);
    expect(at.get("Zoe")?.y).toBeGreaterThan(144);
    expect(at.get("Zoe")?.y).toBeLessThan(144 + 14);
    expect(at.get("Acme")?.x).toBeGreaterThan(400);
  });

  it("sizes the logo by width or height, within the branding's column", async () => {
    await app.inject({
      method: "PUT",
      url: "/api/branding/company-logo",
      headers: { "content-type": "image/png" },
      payload: PNG,
    });
    const q = (await send("POST", "/api/costs/quotes", QUOTE_BODY)).json();
    const logo = async (edits: Legacy) => {
      await templates(edits);
      await generate(q.id);
      const [image] = await imagesOf((await download(q.id)).rawPayload);
      return image;
    };
    // Automatic never enlarges a picture: 1 × 1 point.
    expect((await logo({}))?.width).toBeCloseTo(1, 1);
    expect((await logo({ logoSize: { by: "width", mm: 50 } }))?.width).toBeCloseTo(50 * MM, 1);
    const tall = await logo({ logoSize: { by: "height", mm: 20 } });
    expect(tall?.height).toBeCloseTo(20 * MM, 1);
    expect(tall?.width).toBeCloseTo(20 * MM, 1);
    // Too big: no higher than 60 mm (this logo is square)...
    expect((await logo({ logoSize: { by: "width", mm: 150 } }))?.height).toBeCloseTo(60 * MM, 1);
    // ...and no wider than the column right of the US window, ending on the right margin
    // (A4: 595.28 - 50; the column starts 15 pt after the window, 7/8 in + 4 1/2 in).
    const right = await logo({ layout: "brandingRight", logoSize: { by: "width", mm: 150 } });
    expect(right?.width).toBeCloseTo(595.28 - 50 - (0.875 * 72 + 4.5 * 72 + 15), 1);
    expect((right?.x ?? 0) + (right?.width ?? 0)).toBeCloseTo(595.28 - 50, 0);
  });

  it("previews an unsaved template on sample data with the real company, keeping nothing", async () => {
    await send("PATCH", "/api/preferences", { companyName: "Acme" });
    const res = await preview({
      ...BUILT_IN,
      ...fromLegacy({ format: "LETTER", title: "Draft title" }),
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toMatch(/^application\/json/);
    expect(res.headers["cache-control"]).toBe("no-store");
    const body = res.json();
    const pdf = Buffer.from(body.pdf, "base64");
    expect(await sizeOf(pdf)).toEqual(LETTER);
    expect(body.page).toEqual({ width: 612, height: 792 });
    // Every section that drew something says where, for the editor (6.5.0 Step 8); the logo
    // draws nothing here, with no company logo set.
    const content = BUILT_IN.content;
    const ids = new Set(body.boxes.map((b: { sectionId: string }) => b.sectionId));
    for (const s of [...content.header.sections, ...content.footer.sections])
      if (s.type !== "image") expect(ids).toContain(s.id);
    expect(ids).toContain(content.body.sections.find((s) => s.type === "linesTable")?.id);
    for (const b of body.boxes) {
      expect(b.page).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(612 + 0.5);
      expect(b.y + b.height).toBeLessThanOrEqual(792 + 0.5);
    }
    const [page] = await pagesOf(pdf);
    for (const text of ["Acme", "Sample Client", "Sampletown", "Draft title", "Desk lamp"])
      expect(page).toContain(squash(text));
    expect(page).toContain("Discountonproduction(10%)");
    expect(existsSync(join(dir, "quote-docs"))).toBe(false);
    // The saved templates didn't change.
    const saved = (await app.inject("/api/document-templates")).json();
    expect(saved).toEqual([expect.objectContaining({ ...BUILT_IN, builtIn: true })]);
  });

  it("draws the template's columns, formats and units, and its totals rows (6.5.0 Step 9)", async () => {
    await send("PATCH", "/api/preferences", { units: "imperial" });
    const column = (id: string, key: string, decimals: number | null = null) => ({
      id,
      source: { type: "value", key },
      header: "",
      width: { type: "auto" },
      align: "right",
      decimals,
    });
    const body = BUILT_IN.content.body.sections.map((x) => {
      if (x.type === "linesTable")
        return {
          ...x,
          columns: [
            { ...column("d", "description"), width: { type: "share", share: 1 }, align: "left" },
            column("g", "grams", 1),
            column("t", "printTime", 2),
            {
              ...column("i", "description"),
              source: {
                type: "text",
                content: [
                  { type: "text", text: "#" },
                  { type: "variable", attrs: { name: "line.projectName" } },
                ],
              },
              header: "Info",
            },
          ],
        };
      if (x.type === "totals")
        return {
          ...x,
          rows: [...x.rows]
            .reverse()
            .map((r) =>
              r.key === "net"
                ? { ...r, show: false }
                : r.key === "discountProduction"
                  ? { ...r, label: "Less {{discount.percent}}" }
                  : r,
            ),
        };
      return x;
    });
    const res = await preview({
      ...BUILT_IN,
      content: { ...BUILT_IN.content, body: { sections: body } },
    });
    expect(res.statusCode).toBe(200);
    const [page = ""] = await pagesOf(Buffer.from(res.json().pdf, "base64"));
    // 80 g in ounces, one decimal; 2 h 15 min in hours, two.
    expect(page).toContain("2.8oz");
    expect(page).toContain("2.25h");
    expect(page).toContain("Info");
    expect(page).toContain("#Desklamp");
    expect(page).toContain("Less10%");
    expect(page).not.toContain("Net");
    // The total first now, the subtotal last.
    expect(page.indexOf("Total")).toBeLessThan(page.indexOf("Subtotal"));
  });

  it("needs Quotes Manage to change or preview templates, Read to list them", async () => {
    const writer = await signedIn(db, app, "writer", { costs: "write" });
    const manager = await signedIn(db, app, "manager", { costs: "manage" });
    const patch = (cookie: string) =>
      app.inject({
        method: "PATCH",
        url: `/api/document-templates/${BUILT_IN.id}`,
        payload: { name: "Offer" },
        headers: { cookie },
      });
    expect((await preview(BUILT_IN, { cookie: writer.cookie })).statusCode).toBe(403);
    expect((await patch(writer.cookie)).statusCode).toBe(403);
    expect(
      (await app.inject({ url: "/api/document-templates", headers: { cookie: writer.cookie } }))
        .statusCode,
    ).toBe(200);
    expect((await preview(BUILT_IN, { cookie: manager.cookie })).statusCode).toBe(200);
    expect((await patch(manager.cookie)).statusCode).toBe(200);
  });

  it("a template's null accent takes the default accent, the company's with accounts (6.7.0 Step 3c)", async () => {
    const q = await fullQuote();
    const patchAccent = (accent: string | null, cookie?: string) =>
      app.inject({
        method: "PATCH",
        url: `/api/document-templates/${BUILT_IN.id}`,
        payload: { content: { ...BUILT_IN.content, page: { ...BUILT_IN.content.page, accent } } },
        ...(cookie && { headers: { cookie } }),
      });
    expect((await patchAccent(null)).statusCode).toBe(200);
    // No accounts: the app's accent, through `accentHex`.
    await send("PATCH", "/api/preferences", { accent: "#aa3300" });
    expect(quoteDocumentModel(db, dir, q, LABELS).content.page.accent).toBe("#aa3300");
    // Accounts on: the company's accent, not the caller's own.
    const admin = await signedIn(db, app, "admin", {}, BUILT_IN_ROLE_IDS.admin);
    const editor = await signedIn(db, app, "editor", {});
    const patchPrefs = (payload: object, cookie: string) =>
      app.inject({ method: "PATCH", url: "/api/preferences", payload, headers: { cookie } });
    expect((await patchPrefs({ companyAccent: "#6e5ba1" }, admin.cookie)).statusCode).toBe(200);
    expect((await patchPrefs({ accent: "#9d4b5a" }, editor.cookie)).statusCode).toBe(200);
    expect(quoteDocumentModel(db, dir, q, LABELS, editor.user.id).content.page.accent).toBe(
      "#6e5ba1",
    );
    // A template's own color stays.
    const manager = await signedIn(db, app, "manager", { costs: "manage" });
    expect((await patchAccent("#123456", manager.cookie)).statusCode).toBe(200);
    expect(quoteDocumentModel(db, dir, q, LABELS).content.page.accent).toBe("#123456");
  });
});
