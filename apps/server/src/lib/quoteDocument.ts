import { readFileSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import {
  type Address,
  addDays,
  addressVars,
  companyAddressVars,
  DOCUMENT_TYPES,
  type DocumentPreviewInput,
  type DocumentSectionOf,
  type DocumentTemplate,
  defaultLinesTable,
  defaultTotals,
  documentTemplateFor,
  fillInlines,
  fillTemplate,
  formatDayIn,
  formatMinorIn,
  formatPercentIn,
  lineVariable,
  localDay,
  type Preferences,
  QUOTE_LABOR_LINE_KEY,
  QUOTE_UPLOAD_PREFIX,
  type Quote,
  type QuoteDocumentLabels,
  type QuoteDocumentLine,
  type QuoteDocumentTotals,
  type QuoteLineColumnKey,
  quoteDocumentLines,
  quoteDocumentTotals,
  quoteLineValues,
  quoteOverridesSchema,
  type RichInline,
  splitByWeight,
  toMinor,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { eq, inArray } from "drizzle-orm";
import { brandingFile } from "../routes/branding.ts";
import { defaultAccent } from "./accent.ts";
import { formatValue, type ValueFormat } from "./document/format.ts";
import type { Logo } from "./document/logo.ts";
import { type DocumentInput, renderDocument } from "./document/renderDocument.ts";
import type { SectionData, TotalsRow } from "./document/sections.ts";
import { readPreferences } from "./preferences.ts";
import { quoteDocPath, quoteTitle, withProjectDetails } from "./quotes.ts";
import { templateImageFile } from "./templateImages.ts";
import { documentTemplatesOf } from "./templates.ts";

const { projects, clients } = schema;

/**
 * Everything a quote's PDF says, worked out and in words (6.4.0 Step 22): its variables, its lines
 * and totals; the template's sections lay it out (6.5.0 Step 5, `renderDocument`).
 */
export type QuoteDocumentModel = DocumentInput;

export interface Party extends Address {
  name: string;
  vat: string | null;
  email: string | null;
  phone: string;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * The images a document can show, read once each when first drawn: the company logo, and since
 * 6.5.0 Step 10 the images uploaded for templates.
 */
const documentImages = (dataDir: string): SectionData["image"] => {
  const read = new Map<string, Logo | null>();
  return (source) => {
    if (read.has(source)) return read.get(source) ?? null;
    const file =
      source === "companyLogo"
        ? brandingFile(dataDir, "company-logo")
        : templateImageFile(dataDir, source);
    const image: Logo | null = file
      ? {
          data: readFileSync(file),
          type: file.endsWith(".svg") ? "svg" : file.endsWith(".png") ? "png" : "jpg",
        }
      : null;
    read.set(source, image);
    return image;
  };
};

const words = (text: string): RichInline[] => (text ? [{ type: "text", text }] : []);

/**
 * The lines table's cells in the template's columns (6.5.0 Step 9): a header is the column's own
 * text, else the value's name in the labels' words; a value column writes the line's value in the
 * column's decimals, a text column is filled with the document's variables and the line's values
 * (`line.<key>`, as their columns write them).
 */
function linesTable(
  s: DocumentSectionOf<"linesTable"> | undefined,
  labels: QuoteDocumentLabels,
  lines: QuoteDocumentLine[],
  vars: Record<string, string>,
  f: ValueFormat,
): SectionData["lines"] {
  const table = DOCUMENT_TYPES.quote.tables.lines;
  const columns = s?.columns ?? defaultLinesTable("quote").columns;
  return {
    header: columns.map((c) =>
      words(
        c.header ||
          (c.source.type === "value"
            ? (labels.columns[c.source.key as QuoteLineColumnKey] ?? "")
            : ""),
      ),
    ),
    rows: lines.map((l) => {
      const values = quoteLineValues(l, labels);
      const lineVars = Object.fromEntries(
        table.columns.map((c) => [
          lineVariable(c.key),
          formatValue(values[c.key as QuoteLineColumnKey] ?? null, f),
        ]),
      );
      return columns.map((c) =>
        c.source.type === "value"
          ? words(formatValue(values[c.source.key as QuoteLineColumnKey] ?? null, f, c.decimals))
          : (fillInlines(c.source.content, { ...vars, ...lineVars }) ?? []),
      );
    }),
  };
}

/**
 * The totals' rows in words, in the template's order (6.5.0 Step 9): those it shows, each labelled
 * with its own text (`{{discount.percent}}`, `{{tax.name}}` and `{{tax.rate}}` filled) or the
 * labels' words. A row with nothing to show is left out: the subtotal without discounts, the net
 * without taxes, a discount the quote doesn't give.
 */
function totalsText(
  p: Preferences,
  labels: QuoteDocumentLabels,
  t: QuoteDocumentTotals,
  s: DocumentSectionOf<"totals"> | undefined,
): TotalsRow[] {
  const fill = (text: string, vars: Record<string, string>) => fillTemplate(text, vars).text;
  const money = (minor: number) => formatMinorIn(p.language, minor, p.currency);
  const percent = (n: number) => formatPercentIn(p.language, n);
  const settings = s?.rows ?? defaultTotals("quote").rows;
  return settings.flatMap((r): TotalsRow[] => {
    if (!r.show) return [];
    const row = (label: string, value: number) => ({
      label,
      value: money(value),
      bold: r.bold,
      total: r.key === "total",
    });
    switch (r.key) {
      case "subtotal":
        return t.subtotal != null ? [row(r.label || labels.subtotal, t.subtotal)] : [];
      case "discountProduction":
      case "discountLabour": {
        const target = r.key === "discountProduction" ? "production" : "labour";
        const d = t.discounts.find((x) => x.target === target);
        if (!d) return [];
        const pct = d.type === "percent" ? percent(d.value) : "";
        const name = target === "production" ? labels.discountProduction : labels.discountLabour;
        const label = r.label
          ? fill(r.label, { "discount.percent": pct })
          : pct
            ? fill(labels.discountPercent, { label: name, percent: pct })
            : name;
        // Not `-amount`: a discount of nothing would read "-0.00".
        return [row(label, 0 - d.amount)];
      }
      case "net":
        return t.net != null ? [row(r.label || labels.net, t.net)] : [];
      case "taxes":
        return t.taxes.map((x) => {
          const rate = percent(x.percent);
          return row(
            r.label
              ? fill(r.label, { "tax.name": x.name, "tax.rate": rate })
              : fill(labels.taxLine, { name: x.name, percent: rate }),
            x.amount,
          );
        });
      case "total":
        return [row(r.label || labels.total, t.total)];
      default:
        return [];
    }
  });
}

/** The template's one section of `type`, in its body. */
const sectionOf = <T extends "linesTable" | "totals">(t: DocumentTemplate, type: T) =>
  t.content.body.sections.find((x): x is DocumentSectionOf<T> => x.type === type);

/**
 * The model from a template and what the document is about: the variables its sections can use
 * (company, client or the generic client, the quote's number, days, total and notes), filled in.
 */
function documentModel(
  p: Preferences,
  t: DocumentTemplate,
  labels: QuoteDocumentLabels,
  image: SectionData["image"],
  accent: string,
  d: {
    number: string;
    date: string;
    validUntil: string;
    client: Party | null;
    clientReference: string | null;
    lines: QuoteDocumentLine[];
    totals: QuoteDocumentTotals;
    notes: string | null;
  },
): QuoteDocumentModel {
  const day = (x: string) => formatDayIn(p.language, p.dateFormat, x);
  const vars = {
    "company.name": p.companyName,
    ...companyAddressVars(p),
    "company.vat": p.companyVat,
    "company.email": p.companyEmail,
    "company.phone": p.companyPhone,
    "company.website": p.companyWebsite,
    "client.name": d.client?.name ?? t.content.options.genericClient,
    ...addressVars("client", d.client ?? {}),
    "client.vat": d.client?.vat ?? "",
    "client.email": d.client?.email ?? "",
    "client.phone": d.client?.phone ?? "",
    "quote.number": d.number,
    "quote.date": day(d.date),
    "quote.validUntil": day(d.validUntil),
    "quote.total": formatMinorIn(p.language, d.totals.total, p.currency),
    "quote.notes": d.notes ?? "",
    "quote.clientReference": d.clientReference ?? "",
  };
  return {
    format: t.format,
    layout: t.layout,
    content: { ...t.content, page: { ...t.content.page, accent: t.content.page.accent ?? accent } },
    locale: p.language,
    info: { title: d.number, author: p.companyName, name: t.name },
    vars,
    image,
    lines: linesTable(sectionOf(t, "linesTable"), labels, d.lines, vars, {
      locale: p.language,
      currency: p.currency,
      units: p.units,
      hours: labels.hours,
      taxIncluded: labels.taxIncluded,
    }),
    totals: totalsText(p, labels, d.totals, sectionOf(t, "totals")),
  };
}

/** A quote's projects in its order (names only, no numbers) and its client, as its documents name them. */
export function quoteParties(db: Db, q: Pick<Quote, "projectIds" | "clientId">) {
  const names = q.projectIds.length
    ? db
        .select({ id: projects.id, name: projects.name })
        .from(projects)
        .where(inArray(projects.id, q.projectIds))
        .all()
    : [];
  const row = q.clientId
    ? db.select().from(clients).where(eq(clients.id, q.clientId)).get()
    : undefined;
  const client: Party | null = row
    ? {
        name: row.name,
        addressLine1: row.addressLine1,
        addressLine2: row.addressLine2,
        postalCode: row.postalCode,
        city: row.city,
        country: row.country,
        vat: row.vat,
        email: row.email,
        phone: row.mobile,
      }
    : null;
  return { projects: q.projectIds.flatMap((id) => names.filter((n) => n.id === id)), client };
}

/**
 * The model of a quote's document: its saved lines and totals, its projects' names (no numbers),
 * its client, the company details and logo, in the language and date format of `userId`, laid out
 * by the template the quote picked, or the default one (6.4.0 Step 22a).
 */
export function quoteDocumentModel(
  db: Db,
  dataDir: string,
  q: Quote,
  labels: QuoteDocumentLabels,
  userId?: string,
  today = localDay(new Date().toISOString()),
): QuoteDocumentModel {
  const p = readPreferences(db, userId);
  const { projects: ordered, client } = quoteParties(db, q);
  const hours = num(q.form.laborHours);
  const rate = num(q.form.laborRate);
  const projectHours = num(q.form.projectLaborHours);
  const projectRate = num(q.form.projectLaborRate);
  const template = documentTemplateFor(documentTemplatesOf(db), "quote", q.documentTemplateId);
  // Overrides typed on the form (name over the project's, or a manual line's own name); absent or
  // malformed on a quote saved before them, so its lines take the live project names as before.
  const overrides = quoteOverridesSchema.safeParse(q.form.overrides);
  const names = overrides.success
    ? {
        ...Object.fromEntries(overrides.data.manual?.map((m) => [m.id, m.name]) ?? []),
        ...overrides.data.names,
      }
    : undefined;
  // The uploaded files' names for the document's lines (6.6.0 Step 25); anything else in the form
  // is ignored, and quotes saved before it have no names, so the uploads line keeps its default.
  const formUploads = q.form.uploads;
  const uploads = Array.isArray(formUploads)
    ? formUploads.flatMap((u): { key: string; name: string }[] =>
        typeof u === "object" &&
        u !== null &&
        typeof (u as { id?: unknown }).id === "string" &&
        typeof (u as { name?: unknown }).name === "string"
          ? [
              {
                key: `${QUOTE_UPLOAD_PREFIX}${(u as { id: string }).id}`,
                name: (u as { name: string }).name,
              },
            ]
          : [],
      )
    : [];
  // A quote saved before Step 6 has no copy of its projects: they are read as they are now.
  const missing = q.projectIds.filter((id) => !q.quote.details?.[id]?.project);
  const live = withProjectDetails(db, { ...q.quote, details: {} }, missing).details ?? {};
  const details = { ...q.quote.details };
  for (const [id, d] of Object.entries(live)) details[id] = { ...details[id], ...d };
  return documentModel(p, template, labels, documentImages(dataDir), defaultAccent(db), {
    number: quoteTitle(q),
    date: today,
    validUntil: q.validUntil ?? addDays(today, p.quoteValidityDays),
    client,
    clientReference: q.clientReference,
    lines: quoteDocumentLines(
      { ...q.quote, details },
      {
        projects: ordered,
        ...(names && { names }),
        ...(uploads.length && { uploads }),
        ...(overrides.success && { priced: Object.keys(overrides.data.prices ?? {}) }),
        ...(hours != null && rate != null && { labor: { hours, ratePerHour: toMinor(rate) } }),
        ...(projectHours != null &&
          projectRate != null && {
            projectLabor: { hours: projectHours, ratePerHour: toMinor(projectRate) },
          }),
        cost: q.cost,
        clientReference: q.clientReference,
      },
    ),
    totals: quoteDocumentTotals(q.quote),
    notes: q.notes,
  });
}

/**
 * A template's preview (6.4.0 Step 22a): the real company details and logo, a made-up client and
 * quote: two projects, labour, a production discount and the first tax, as a quote would have them.
 */
export function sampleDocumentModel(
  db: Db,
  dataDir: string,
  input: DocumentPreviewInput,
  userId?: string,
  today = localDay(new Date().toISOString()),
): QuoteDocumentModel {
  const p = readPreferences(db, userId);
  const tax = p.taxesEnabled ? p.taxes[0] : undefined;
  const quantity = 2;
  const clientReference = "PO-1042";
  // Every value a line can show (6.5.0 Step 6), made up around the prices the preview always had.
  const projectLines = input.sample.projects.map((name, i): QuoteDocumentLine => {
    const unitPrice = Math.max(100, 1250 - i * 420);
    const cost = Math.round(unitPrice * 0.6);
    const failureMargin = Math.round(unitPrice * 0.1);
    const material = Math.round(cost * 0.6);
    const energy = Math.round(cost * 0.15);
    const wear = Math.round(cost * 0.15);
    const grams = 80 + i * 35;
    return {
      kind: "project",
      target: "production",
      key: `sample-${i + 1}`,
      name,
      quantity,
      hours: false,
      unitPrice,
      amount: unitPrice * quantity,
      discount: null,
      tax: null,
      project: { name, number: i + 1, description: null, tags: [] },
      clientReference,
      plates: 1 + (i % 3),
      materials: [
        { material: "PLA", colorName: "Black", colorHex: "#1a1a1a", grams: grams - 20 },
        { material: "PETG", colorName: null, colorHex: "#2f6fd6", grams: 20 },
      ],
      grams,
      meters: Math.round(grams * 33.5) / 100,
      printTimeSeconds: 3600 * (2 + i) + 900,
      cost: {
        total: cost,
        parts: { material, energy, wear, maintenance: cost - material - energy - wear },
      },
      failureMargin,
      markup: unitPrice - cost - failureMargin,
    };
  });
  const labor: QuoteDocumentLine = {
    kind: "labor",
    target: "labour",
    key: QUOTE_LABOR_LINE_KEY,
    quantity: 1.5,
    hours: true,
    unitPrice: 2000,
    amount: 3000,
    discount: null,
    tax: null,
    project: null,
    clientReference,
    plates: null,
    materials: null,
    grams: null,
    meters: null,
    printTimeSeconds: null,
    cost: null,
    failureMargin: null,
    markup: null,
  };
  const production = projectLines.reduce((n, l) => n + l.amount, 0);
  const subtotal = production + labor.amount;
  const discount = Math.round(production / 10);
  const net = subtotal - discount;
  const taxAmount = tax ? Math.round((net * tax.percent) / 100) : 0;
  // The discount over the projects, the tax over every line, each adding up as a quote's do.
  const off = splitByWeight(
    discount,
    projectLines.map((l) => l.amount),
  );
  const lines = [...projectLines, labor].map((l, i) => ({
    ...l,
    ...(l.kind === "project" && { discount: { amount: off[i] ?? 0, percent: 10 } }),
  }));
  const taxes = splitByWeight(
    taxAmount,
    lines.map((l) => l.amount - (l.discount?.amount ?? 0)),
  );
  const s = input.sample.client;
  return documentModel(
    p,
    input.template,
    input.labels,
    documentImages(dataDir),
    defaultAccent(db),
    {
      number: `${today.slice(0, 4)}/001`,
      date: today,
      validUntil: addDays(today, p.quoteValidityDays),
      client: s,
      clientReference,
      lines: lines.map((l, i) => ({
        ...l,
        tax: tax
          ? { name: tax.name, percent: tax.percent, included: false, amount: taxes[i] ?? 0 }
          : null,
      })),
      totals: {
        subtotal,
        discounts: [{ target: "production", type: "percent", value: 10, amount: discount }],
        ...(tax && { net }),
        taxes: tax ? [{ name: tax.name, percent: tax.percent, amount: taxAmount }] : [],
        total: net + taxAmount,
      },
      notes: input.sample.notes.trim() || null,
    },
  );
}

/** Writes the PDF where downloads read it; through a temporary file, so no half file is served. */
export async function saveQuoteDoc(dataDir: string, id: string, pdf: Buffer) {
  const file = quoteDocPath(dataDir, id);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, pdf);
  await rename(`${file}.tmp`, file);
}

/** The quote's document, laid out by its template's sections, with where each section was drawn. */
export function renderQuoteDocument(
  m: QuoteDocumentModel,
  warn: (message: string) => void = () => {},
) {
  return renderDocument(m, warn);
}

/** The quote's PDF, laid out by its template's sections. */
export async function renderQuotePdf(
  m: QuoteDocumentModel,
  warn: (message: string) => void = () => {},
): Promise<Buffer> {
  return (await renderQuoteDocument(m, warn)).pdf;
}
