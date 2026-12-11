import { computeQuote } from "@3d-maker-suite/core";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { QUOTE_BODY } from "./testSeed.ts";

/**
 * Quotes whose PDF was recorded with the 6.4 renderer (6.5.0 Step 5): the sections that replaced
 * the fixed frame must give the same pages, with the same text at the same places. Each scenario
 * says how it changed the 6.4 template (`legacy`, the old fields) and makes its quote.
 */

type Inject = (o: {
  method?: string;
  url: string;
  payload?: unknown;
  headers?: Record<string, string>;
}) => Promise<{ statusCode: number; json: () => { id: string } & Record<string, unknown> }>;

/** The day every recorded document was made on. */
export const GOLDEN_NOW = new Date("2026-12-10T12:00:00Z");

/** The 6.4 built-in quote template's fields, which each scenario changed. */
export const LEGACY_BUILT_IN = {
  format: "A4",
  layout: "brandingLeft",
  title: "Quote",
  showLogo: true,
  logoSize: null,
  accent: "#111111",
  clientDetails: true,
  genericClient: "Final consumer",
  company: [
    "**{{company.name}}**",
    "{{company.addressLine1}}",
    "{{company.addressLine2}}",
    "{{company.postalCode}} {{company.city}}",
    "{{company.country}}",
    "VAT: {{company.vat}}",
    "{{company.email}}",
    "{{company.phone}}",
    "{{company.website}}",
  ].join("\n"),
  client: [
    "**{{client.name}}**",
    "{{client.addressLine1}}",
    "{{client.addressLine2}}",
    "{{client.postalCode}} {{client.city}}",
    "{{client.country}}",
  ].join("\n"),
  intro: "",
  footer: "This document is not an invoice.",
};

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const tax = (name: string, percent: number) => ({ id: name, name, percent });

const company = {
  companyName: "Impressões Łódź",
  companyAddressLine1: "Rua Augusta 10",
  companyPostalCode: "1000-001",
  companyCity: "Lisboa",
  companyCountry: "Portugal",
  companyVat: "PT501234567",
  companyEmail: "hello@example.com",
  companyPhone: "+351 210 000 000",
  companyWebsite: "https://example.com",
  dateFormat: "DD/MM/YYYY",
};

async function made(inject: Inject, url: string, payload: object) {
  const res = await inject({ method: "POST", url, payload });
  if (res.statusCode !== 201) throw new Error(`POST ${url}: ${res.statusCode}`);
  return res.json();
}

async function logo(inject: Inject) {
  await inject({
    method: "PUT",
    url: "/api/branding/company-logo",
    headers: { "content-type": "image/png" },
    payload: PNG,
  });
}

/** Two projects and uploads, labor, a discount on each target, two taxes, a client with all details. */
async function fullQuote(inject: Inject, more: object = {}) {
  const lamp = await made(inject, "/api/projects", { name: "Lamp" });
  const vase = await made(inject, "/api/projects", { name: "Vaso ő ł č" });
  const client = await made(inject, "/api/clients", {
    name: "Zoë Brontë",
    mobile: "+351 900 000 000",
    vat: "123456789",
    email: "zoe@a-long-domain.example.io",
    addressLine1: "Rua da Graça 1",
    addressLine2: "2.º Esq.",
    postalCode: "1170-165",
    city: "Lisboa",
    country: "Portugal",
  });
  // The breakdown as 6.4 worked it out and stored it, so the document is the one recorded: cost
  // 1234, labor 1.5 h × 15.00, margin 10 % (then on production and labor), markup 30 %, 3 prints,
  // 10 % off production and 5.00 off labor, IVA 23 % on production and Reduced 6 % in labor.
  const quote = {
    unitCost: 1234,
    labor: 2250,
    failureMargin: 348,
    subtotal: 3832,
    markup: 370,
    unitPrice: 4202,
    quantity: 3,
    total: 12732,
    production: [
      { projectId: lamp.id, unitCost: 700 },
      { projectId: vase.id, unitCost: 334 },
      { projectId: null, unitCost: 200 },
    ],
    discounts: [
      { target: "production", type: "percent", value: 10, amount: 586 },
      { target: "labour", type: "amount", value: 500, amount: 500 },
    ],
    tax: {
      net: 11166,
      lines: [
        { ...tax("IVA", 23), target: "production", included: false, amount: 1212 },
        { ...tax("Reduced", 6), target: "labour", included: true, amount: 354 },
      ],
    },
  };
  return made(inject, "/api/costs/quotes", {
    ...QUOTE_BODY,
    notes: "Delivery in 5 days.\nPayment on collection.",
    projectIds: [lamp.id, vase.id],
    clientId: client.id,
    validUntil: "2027-01-02",
    form: { laborHours: 1.5, laborRate: 15 },
    quote,
    ...more,
  });
}

export interface GoldenScenario {
  name: string;
  /** The 6.4 template's fields this scenario changed on the built-in. */
  legacy: Record<string, unknown>;
  /** Makes the quote (after the template is in place); returns its id. */
  setup(inject: Inject): Promise<string>;
}

export const GOLDEN_SCENARIOS: GoldenScenario[] = [
  {
    // The built-in as shipped, a logo with a set width, a client with every detail, notes.
    name: "built-in, DL window, full quote",
    legacy: { logoSize: { by: "width", mm: 40 } },
    async setup(inject) {
      await inject({ method: "PATCH", url: "/api/preferences", payload: company });
      await logo(inject);
      return (await fullQuote(inject)).id;
    },
  },
  {
    // Over several pages: the header of the lines again, the totals and long notes after them.
    name: "built-in, several pages",
    legacy: { footer: "Footer text that is a little longer than the others, on every page." },
    async setup(inject) {
      await inject({ method: "PATCH", url: "/api/preferences", payload: company });
      const projects: string[] = [];
      for (let i = 1; i <= 45; i++)
        projects.push((await made(inject, "/api/projects", { name: `Part ${i}` })).id);
      const quote = computeQuote(
        4500,
        { laborHours: 0, laborRatePerHour: 0, failureMarginPct: 0, markupPct: 0, quantity: 1 },
        projects.map((projectId) => ({ projectId, unitCost: 100 })),
      );
      return (
        await made(inject, "/api/costs/quotes", {
          ...QUOTE_BODY,
          projectIds: projects,
          notes: "Long notes, ção. ".repeat(150),
          quote,
        })
      ).id;
    },
  },
  {
    // An edited template: US #10 window on Letter, Markdown in every block, a title with a variable.
    name: "edited, US #10 window, Markdown",
    legacy: {
      format: "LETTER",
      layout: "brandingRight",
      title: "Offer {{quote.number}}",
      accent: "#aa3300",
      logoSize: { by: "height", mm: 15 },
      company: [
        "**{{company.name}}**",
        "{{company.addressLine1}}",
        "{{company.postalCode}} {{company.city}}",
        "VAT: {{company.vat}}",
        "[{{company.website}}]({{company.website}})",
      ].join("\n"),
      client: [
        "Attn: **{{client.name}}**",
        "{{client.addressLine1}}",
        "{{client.addressLine2}}",
        "{{client.postalCode}} {{client.city}}",
        "{{client.country}}",
        "One line too many for the window",
        "And another",
      ].join("\n"),
      intro: [
        "Dear *{{client.name}}*,",
        "",
        "Thank you for your request. As agreed:",
        "- First [point](https://example.com/terms)",
        "- Second, **bold** and _italic_",
        "3. Third, numbered",
        "",
        "Kind regards, {{company.name}}",
      ].join("\n"),
      footer: "**Thanks** from {{company.name}} · [example.com](https://example.com)",
    },
    async setup(inject) {
      await inject({ method: "PATCH", url: "/api/preferences", payload: company });
      await logo(inject);
      return (await fullQuote(inject)).id;
    },
  },
  {
    // An edited template without a client: the generic client, no logo, no client details, no title.
    name: "edited, generic client, no logo",
    legacy: {
      title: "",
      showLogo: false,
      clientDetails: false,
      genericClient: "Walk-in customer",
      company: "{{company.name}}\n{{company.email}}",
      intro: "Prices in **euro**.",
      footer: "",
    },
    async setup(inject) {
      await inject({
        method: "PATCH",
        url: "/api/preferences",
        payload: { ...company, companyVat: "", quoteValidityDays: 15 },
      });
      await logo(inject);
      return (await made(inject, "/api/costs/quotes", { ...QUOTE_BODY, notes: null })).id;
    },
  },
];

/** A run of text on one line, pieces closer than a few points joined. y from the page's top. */
export interface GoldenText {
  page: number;
  y: number;
  x0: number;
  x1: number;
  text: string;
}
export interface GoldenImage {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface GoldenDocument {
  pages: { width: number; height: number }[];
  texts: GoldenText[];
  images: GoldenImage[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** What a PDF shows, to compare two renderers: the runs of text and the images, per page. */
export async function goldenOf(pdf: Buffer): Promise<GoldenDocument> {
  const doc = await getDocument({ data: new Uint8Array(pdf) }).promise;
  const out: GoldenDocument = { pages: [], texts: [], images: [] };
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const [, , w = 0, h = 0] = page.view as number[];
    out.pages.push({ width: r2(w), height: r2(h) });
    const { items } = await page.getTextContent();
    const pieces = items
      .flatMap((it) =>
        "str" in it && it.str.trim()
          ? [
              {
                y: h - (it.transform[5] as number),
                x0: it.transform[4] as number,
                x1: (it.transform[4] as number) + it.width,
                text: it.str,
              },
            ]
          : [],
      )
      .sort((a, b) => a.y - b.y || a.x0 - b.x0);
    const runs: Omit<GoldenText, "page">[] = [];
    for (const p of pieces) {
      const last = runs.at(-1);
      if (last && Math.abs(last.y - p.y) < 0.6 && p.x0 - last.x1 < 6) {
        last.x1 = Math.max(last.x1, p.x1);
        last.text += p.text;
      } else runs.push({ ...p });
    }
    for (const run of runs)
      out.texts.push({
        page: n,
        y: r2(run.y),
        x0: r2(run.x0),
        x1: r2(run.x1),
        text: run.text.replace(/\s+/g, ""),
      });
    const ops = await page.getOperatorList();
    let last: number[] = [];
    for (const [i, fn] of ops.fnArray.entries()) {
      if (fn === OPS.transform) last = ops.argsArray[i] as number[];
      // PDFKit draws on a flipped page (y from the top) and places an image by its bottom edge.
      if (fn === OPS.paintImageXObject) {
        const height = Math.abs(last[3] ?? 0);
        out.images.push({
          page: n,
          x: r2(last[4] ?? 0),
          y: r2((last[5] ?? 0) - height),
          width: r2(Math.abs(last[0] ?? 0)),
          height: r2(height),
        });
      }
    }
  }
  return out;
}
