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
  type DocumentTemplate,
  documentTemplateFor,
  fillTemplate,
  formatDayIn,
  formatMinorIn,
  formatNumberIn,
  formatPercentIn,
  localDay,
  type Preferences,
  type Quote,
  type QuoteDocumentLabels,
  type QuoteDocumentLine,
  type QuoteDocumentTotals,
  quoteDocumentLines,
  quoteDocumentTotals,
  quoteOverridesSchema,
  toMinor,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { eq, inArray } from "drizzle-orm";
import { brandingFile } from "../routes/branding.ts";
import type { Logo } from "./document/logo.ts";
import { type DocumentInput, renderDocument } from "./document/renderDocument.ts";
import type { TotalsRow } from "./document/sections.ts";
import { readPreferences } from "./preferences.ts";
import { quoteDocPath, quoteTitle } from "./quotes.ts";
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

const companyLogo = (dataDir: string): Logo | null => {
  const file = brandingFile(dataDir, "company-logo");
  return file
    ? {
        data: readFileSync(file),
        type: file.endsWith(".svg") ? "svg" : file.endsWith(".png") ? "png" : "jpg",
      }
    : null;
};

/** The lines as the table shows them: the description, quantity, unit price, tax and amount. */
function linesText(p: Preferences, labels: QuoteDocumentLabels, lines: QuoteDocumentLine[]) {
  const fill = (text: string, vars: Record<string, string>) => fillTemplate(text, vars).text;
  const money = (minor: number) => formatMinorIn(p.language, minor, p.currency);
  const percent = (n: number) => formatPercentIn(p.language, n);
  const columns = DOCUMENT_TYPES.quote.tables.lines.columns;
  return {
    columns,
    header: columns.map((c) => labels[c.key as keyof QuoteDocumentLabels]),
    rows: lines.map((l) => [
      l.kind === "labor"
        ? // An override names the labour line; without one it stays "Labor".
          (l.name ?? labels.labor)
        : l.kind === "uploads"
          ? // An override names the uploads line; without one it stays "Uploaded files".
            (l.name ?? labels.uploadedFiles)
          : l.kind === "production"
            ? labels.production
            : (l.name ?? ""),
      l.hours
        ? fill(labels.hours, {
            hours: formatNumberIn(p.language, l.quantity, { maximumFractionDigits: 2 }),
          })
        : formatNumberIn(p.language, l.quantity),
      money(l.unitPrice),
      l.tax
        ? l.tax.included
          ? fill(labels.taxIncluded, { percent: percent(l.tax.percent) })
          : percent(l.tax.percent)
        : "",
      money(l.amount),
    ]),
  };
}

/** The totals' rows in words: subtotal, each discount, net, each tax, total. */
function totalsText(
  p: Preferences,
  labels: QuoteDocumentLabels,
  t: QuoteDocumentTotals,
): TotalsRow[] {
  const fill = (text: string, vars: Record<string, string>) => fillTemplate(text, vars).text;
  const money = (minor: number) => formatMinorIn(p.language, minor, p.currency);
  const percent = (n: number) => formatPercentIn(p.language, n);
  const row = (label: string, value: number, strong: boolean) => ({
    label,
    value: money(value),
    strong,
  });
  return [
    ...(t.subtotal != null ? [row(labels.subtotal, t.subtotal, false)] : []),
    ...t.discounts.map((d) => {
      const label = d.target === "production" ? labels.discountProduction : labels.discountLabour;
      const text =
        d.type === "percent"
          ? fill(labels.discountPercent, { label, percent: percent(d.value) })
          : label;
      // Not `-amount`: a discount of nothing would read "-0.00".
      return row(text, 0 - d.amount, false);
    }),
    ...(t.net != null ? [row(labels.net, t.net, true)] : []),
    ...t.taxes.map((r) =>
      row(fill(labels.taxLine, { name: r.name, percent: percent(r.percent) }), r.amount, false),
    ),
    row(labels.total, t.total, true),
  ];
}

/**
 * The model from a template and what the document is about: the variables its sections can use
 * (company, client or the generic client, the quote's number, days, total and notes), filled in.
 */
function documentModel(
  p: Preferences,
  t: DocumentTemplate,
  labels: QuoteDocumentLabels,
  logo: Logo | null,
  d: {
    number: string;
    date: string;
    validUntil: string;
    client: Party | null;
    lines: QuoteDocumentLine[];
    totals: QuoteDocumentTotals;
    notes: string | null;
  },
): QuoteDocumentModel {
  const day = (x: string) => formatDayIn(p.language, p.dateFormat, x);
  return {
    format: t.format,
    layout: t.layout,
    content: t.content,
    locale: p.language,
    info: { title: d.number, author: p.companyName, name: t.name },
    vars: {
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
    },
    logo,
    lines: linesText(p, labels, d.lines),
    totals: totalsText(p, labels, d.totals),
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
  return documentModel(p, template, labels, companyLogo(dataDir), {
    number: quoteTitle(q),
    date: today,
    validUntil: q.validUntil ?? addDays(today, p.quoteValidityDays),
    client,
    lines: quoteDocumentLines(q.quote, {
      projects: ordered,
      ...(names && { names }),
      ...(hours != null && rate != null && { labor: { hours, ratePerHour: toMinor(rate) } }),
    }),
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
  const lineTax = tax ? { percent: tax.percent, included: false } : null;
  const quantity = 2;
  const lines: QuoteDocumentLine[] = [
    ...input.sample.projects.map((name, i) => {
      const unitPrice = Math.max(100, 1250 - i * 420);
      return {
        kind: "project" as const,
        name,
        quantity,
        hours: false,
        unitPrice,
        amount: unitPrice * quantity,
        tax: lineTax,
      };
    }),
    {
      kind: "labor",
      quantity: 1.5,
      hours: true,
      unitPrice: 2000,
      amount: 3000,
      tax: lineTax,
    },
  ];
  const production = lines.filter((l) => l.kind === "project").reduce((n, l) => n + l.amount, 0);
  const subtotal = lines.reduce((n, l) => n + l.amount, 0);
  const discount = Math.round(production / 10);
  const net = subtotal - discount;
  const taxAmount = tax ? Math.round((net * tax.percent) / 100) : 0;
  const s = input.sample.client;
  return documentModel(p, input.template, input.labels, companyLogo(dataDir), {
    number: `${today.slice(0, 4)}/001`,
    date: today,
    validUntil: addDays(today, p.quoteValidityDays),
    client: s,
    lines,
    totals: {
      subtotal,
      discounts: [{ target: "production", type: "percent", value: 10, amount: discount }],
      ...(tax && { net }),
      taxes: tax ? [{ name: tax.name, percent: tax.percent, amount: taxAmount }] : [],
      total: net + taxAmount,
    },
    notes: input.sample.notes.trim() || null,
  });
}

/** Writes the PDF where downloads read it; through a temporary file, so no half file is served. */
export async function saveQuoteDoc(dataDir: string, id: string, pdf: Buffer) {
  const file = quoteDocPath(dataDir, id);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, pdf);
  await rename(`${file}.tmp`, file);
}

/** The quote's PDF, laid out by its template's sections. */
export async function renderQuotePdf(
  m: QuoteDocumentModel,
  warn: (message: string) => void = () => {},
): Promise<Buffer> {
  return (await renderDocument(m, warn)).pdf;
}
