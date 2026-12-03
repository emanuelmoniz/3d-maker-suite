/// <reference path="../svg-to-pdfkit.d.ts" />
import { readFileSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  addDays,
  type DateFormat,
  type DocumentFormat,
  fillTemplate,
  formatDayIn,
  formatMinorIn,
  formatNumberIn,
  formatPercentIn,
  localDay,
  type Quote,
  type QuoteDocumentLabels,
  type QuoteDocumentLine,
  type QuoteDocumentTotals,
  quoteDocumentLines,
  quoteDocumentTotals,
  toMinor,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { eq, inArray } from "drizzle-orm";
import PDFDocument from "pdfkit";
import SVGtoPDF from "svg-to-pdfkit";
import { brandingFile } from "../routes/branding.ts";
import { readPreferences } from "./preferences.ts";
import { quoteDocPath, quoteTitle } from "./quotes.ts";

const { projects, clients } = schema;

/** Everything the PDF says, worked out and in words; the renderer only lays it out. */
export interface QuoteDocumentModel {
  format: DocumentFormat;
  locale: string;
  dateFormat: DateFormat;
  currency: string;
  labels: QuoteDocumentLabels;
  /** "2026/001" */
  title: string;
  /** Days, `YYYY-MM-DD`. */
  date: string;
  validUntil: string;
  /** `address`: the street lines, then "postal code city, country". */
  company: { name: string; address: string[]; contact: string[]; vat: string };
  logo: { data: Buffer; type: "png" | "jpg" | "svg" } | null;
  /** Null: the generic client. */
  client: {
    name: string;
    address: string | null;
    vat: string | null;
    email: string | null;
    phone: string;
  } | null;
  genericClient: string;
  lines: QuoteDocumentLine[];
  totals: QuoteDocumentTotals;
  notes: string | null;
  footer: string;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * The model of a quote's document: its saved lines and totals, its projects' names (no numbers),
 * its client, the company details and logo, in the language and date format of `userId`.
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
  const names = q.projectIds.length
    ? db
        .select({ id: projects.id, name: projects.name })
        .from(projects)
        .where(inArray(projects.id, q.projectIds))
        .all()
    : [];
  const ordered = q.projectIds.flatMap((id) => names.filter((n) => n.id === id));
  const client = q.clientId
    ? db.select().from(clients).where(eq(clients.id, q.clientId)).get()
    : undefined;
  const hours = num(q.form.laborHours);
  const rate = num(q.form.laborRate);
  const logoFile = brandingFile(dataDir, "company-logo");
  const place = [`${p.companyPostalCode} ${p.companyCity}`.trim(), p.companyCountry]
    .filter(Boolean)
    .join(", ");
  return {
    format: "A4",
    locale: p.language,
    dateFormat: p.dateFormat,
    currency: p.currency,
    labels,
    title: quoteTitle(q),
    date: today,
    validUntil: q.validUntil ?? addDays(today, p.quoteValidityDays),
    company: {
      name: p.companyName,
      address: [p.companyAddressLine1, p.companyAddressLine2, place].filter(Boolean),
      contact: [p.companyEmail, p.companyPhone, p.companyWebsite].filter(Boolean),
      vat: p.companyVat,
    },
    logo: logoFile
      ? {
          data: readFileSync(logoFile),
          type: logoFile.endsWith(".svg") ? "svg" : logoFile.endsWith(".png") ? "png" : "jpg",
        }
      : null,
    client: client
      ? {
          name: client.name,
          address: client.address,
          vat: client.vat,
          email: client.email,
          phone: client.mobile,
        }
      : null,
    genericClient: p.quoteGenericClient,
    lines: quoteDocumentLines(q.quote, {
      projects: ordered,
      ...(hours != null && rate != null && { labor: { hours, ratePerHour: toMinor(rate) } }),
    }),
    totals: quoteDocumentTotals(q.quote),
    notes: q.notes,
    footer: p.quoteFooter,
  };
}

/** Writes the PDF where downloads read it; through a temporary file, so no half file is served. */
export async function saveQuoteDoc(dataDir: string, id: string, pdf: Buffer) {
  const file = quoteDocPath(dataDir, id);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, pdf);
  await rename(`${file}.tmp`, file);
}

// Inter (OFL, `assets/fonts`): €, accents and Latin Extended, which the PDF standard fonts lack.
const FONTS = fileURLToPath(new URL("../../assets/fonts/", import.meta.url));
let fonts: { regular: Buffer; semibold: Buffer } | undefined;
const loadFonts = () => {
  fonts ??= {
    regular: readFileSync(join(FONTS, "Inter-Regular.ttf")),
    semibold: readFileSync(join(FONTS, "Inter-SemiBold.ttf")),
  };
  return fonts;
};

const INK = "#111111";
const MUTED = "#666666";
const RULE = "#d9d9d9";
const MARGIN = 50;
/** Room under the content for the footer and the page number. */
const FOOT = 72;
const LOGO = { width: 180, height: 70 };
const GAP = 22;
const MM = 72 / 25.4;
/**
 * The address seen through the right window of a DL envelope, from the page's top left corner:
 * 110 mm in, 50 mm down, 85 × 40 mm (6.4.0 Step 22). Kept inside the right margin.
 */
const WINDOW = { x: 110 * MM, y: 50 * MM, width: 85 * MM, height: 40 * MM };

/**
 * Only images inside the SVG (`data:` PNG or JPEG) are drawn: a link to a file or a URL gives an
 * empty image, which PDFKit refuses and the logo goes on without.
 */
type ImageSize = { width: number; height: number };
const svgImage = (link: string) => {
  const m = /^data:image\/(png|jpe?g);base64,(.*)$/is.exec(link.trim());
  return m?.[2] ? Buffer.from(m[2].replace(/\s+/g, ""), "base64") : Buffer.alloc(0);
};

/** The quote's PDF, laid out on `format` paper with the company logo, lines, totals and footer. */
export function renderQuotePdf(
  m: QuoteDocumentModel,
  warn: (message: string) => void = () => {},
): Promise<Buffer> {
  const f = loadFonts();
  const doc = new PDFDocument({
    size: m.format,
    margins: { top: MARGIN, left: MARGIN, right: MARGIN, bottom: FOOT },
    bufferPages: true,
    lang: m.locale,
    displayTitle: true,
    info: {
      Title: m.title,
      ...(m.company.name && { Author: m.company.name }),
      Subject: m.labels.title,
    },
  });
  doc.registerFont("Inter", f.regular);
  doc.registerFont("Inter-SemiBold", f.semibold);
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const fill = (text: string, vars: Record<string, string>) => fillTemplate(text, vars).text;
  const money = (minor: number) => formatMinorIn(m.locale, minor, m.currency);
  const percent = (p: number) => formatPercentIn(m.locale, p);
  const day = (d: string) => formatDayIn(m.locale, m.dateFormat, d);
  const left = MARGIN;
  const width = doc.page.width - 2 * MARGIN;
  const bottom = () => doc.page.height - FOOT;
  const font = (bold: boolean, size: number, color = INK) =>
    doc
      .font(bold ? "Inter-SemiBold" : "Inter")
      .fontSize(size)
      .fillColor(color);
  /** Text at a place; returns the y under it. */
  const put = (text: string, x: number, y: number, o: PDFKit.Mixins.TextOptions = {}) => {
    doc.text(text, x, y, { lineGap: 1.5, ...o });
    return doc.y;
  };
  const rule = (y: number, x = left, w = width) =>
    doc
      .moveTo(x, y)
      .lineTo(x + w, y)
      .lineWidth(0.6)
      .strokeColor(RULE)
      .stroke();

  // The company on the left: the logo, then its details under it.
  let y = MARGIN;
  if (m.logo) {
    try {
      if (m.logo.type === "svg") {
        SVGtoPDF(doc, m.logo.data.toString("utf8"), left, MARGIN, {
          ...LOGO,
          preserveAspectRatio: "xMinYMin meet",
          imageCallback: svgImage,
          fontCallback: (_family: string, bold: boolean) => (bold ? "Inter-SemiBold" : "Inter"),
          warningCallback: (w: string) => warn(`company logo: ${w}`),
        });
        y = MARGIN + LOGO.height;
      } else {
        // In PDFKit, not in its types: the size, to put the company's details under the logo.
        const img = (doc as unknown as { openImage(src: Buffer): ImageSize }).openImage(
          m.logo.data,
        );
        const scale = Math.min(LOGO.width / img.width, LOGO.height / img.height, 1);
        doc.image(m.logo.data, left, MARGIN, { width: img.width * scale });
        y = MARGIN + img.height * scale;
      }
      y += 10;
    } catch (e) {
      warn(`company logo left out: ${(e as Error).message}`);
    }
  }
  // Up to the window, with some room before it.
  const side = WINDOW.x - left - 15;
  font(true, 11);
  if (m.company.name) y = put(m.company.name, left, y, { width: side }) + 1;
  font(false, 8.5, MUTED);
  // The VAT number right under the address, then the contacts.
  for (const line of [
    ...m.company.address,
    ...(m.company.vat ? [fill(m.labels.vat, { vat: m.company.vat })] : []),
    ...m.company.contact,
  ].filter((l) => l.trim()))
    y = put(line, left, y, { width: side });

  // The client's name and address on the right, where a DL envelope's window shows them; what
  // doesn't fit is cut. Its VAT, email and phone go under the quote's details.
  const win = { ...WINDOW, width: Math.min(WINDOW.width, left + width - WINDOW.x) };
  const winBottom = win.y + win.height;
  font(true, 10.5);
  let cy = put(m.client?.name ?? m.genericClient, win.x, win.y, {
    width: win.width,
    height: win.height,
    ellipsis: true,
  });
  font(false, 9.5);
  if (m.client)
    for (const line of (m.client.address?.split(/\r?\n/) ?? []).filter((l) => l.trim())) {
      const room = winBottom - cy;
      if (room < doc.currentLineHeight(true)) break;
      cy = put(line, win.x, cy, { width: win.width, height: room, ellipsis: true });
    }
  y = Math.max(y, winBottom) + GAP;

  // Three labelled values on one line: on the left, centred on the page, and on the right margin.
  // Each label lines up with its value's start, except on the right margin, where both end there.
  const third = width / 3;
  const triple = (at: number, cells: (readonly [string, string])[], size = 10.5) => {
    let under = at;
    for (const [i, [label, text]] of cells.entries()) {
      // A dash for a field the client doesn't have, so no label stands alone.
      const value = text || "—";
      font(true, size);
      const x =
        i === 1
          ? left + width / 2 - Math.min(doc.widthOfString(value), third) / 2
          : left + i * third;
      const o = {
        width: i === 1 ? left + 2 * third - x : third,
        align: i === 2 ? ("right" as const) : ("left" as const),
      };
      font(false, 8.5, MUTED);
      const vy = put(label, x, at, o);
      font(true, size);
      under = Math.max(under, put(value, x, vy + 1, o));
    }
    return under;
  };

  // The title, then the number, date and validity on one line.
  font(true, 20);
  y = put(m.labels.title, left, y) + 8;
  y =
    triple(y, [
      [m.labels.number, m.title],
      [m.labels.date, day(m.date)],
      [m.labels.validUntil, day(m.validUntil)],
    ]) + 12;

  // The client's details, on a line of their own.
  if (m.client) {
    font(true, 9, MUTED);
    y = put(m.labels.clientDetails, left, y) + 3;
    y =
      triple(
        y,
        [
          [m.labels.clientVat, m.client.vat ?? ""],
          [m.labels.email, m.client.email ?? ""],
          [m.labels.phone, m.client.phone],
        ],
        9.5,
      ) + 4;
  }
  y += GAP - 4;

  // The lines, with their header again on each new page.
  const cols = [
    { key: "description", w: width - 280, align: "left" },
    { key: "quantity", w: 55, align: "right" },
    { key: "unitPrice", w: 80, align: "right" },
    { key: "tax", w: 60, align: "right" },
    { key: "amount", w: 85, align: "right" },
  ] as const;
  const PAD = 5;
  const row = (cells: string[], bold: boolean, at: number) => {
    let x = left;
    let h = 0;
    font(bold, 9.5, bold ? MUTED : INK);
    for (const [i, c] of cols.entries())
      h = Math.max(h, doc.heightOfString(cells[i] ?? "", { width: c.w - 2 * PAD, lineGap: 1.5 }));
    if (at + h + 2 * PAD > bottom()) {
      doc.addPage();
      return null;
    }
    for (const [i, c] of cols.entries()) {
      put(cells[i] ?? "", x + PAD, at + PAD, { width: c.w - 2 * PAD, align: c.align });
      x += c.w;
    }
    rule(at + h + 2 * PAD);
    return at + h + 2 * PAD;
  };
  const header = cols.map((c) => m.labels[c.key]);
  const headerAt = (at: number) => row(header, true, at) ?? (row(header, true, MARGIN) as number);
  y = headerAt(y);
  for (const l of m.lines) {
    const cells = [
      l.kind === "labor"
        ? m.labels.labor
        : l.kind === "uploads"
          ? m.labels.uploadedFiles
          : l.kind === "production"
            ? m.labels.production
            : (l.name ?? ""),
      l.hours
        ? fill(m.labels.hours, {
            hours: formatNumberIn(m.locale, l.quantity, { maximumFractionDigits: 2 }),
          })
        : formatNumberIn(m.locale, l.quantity),
      money(l.unitPrice),
      l.tax
        ? l.tax.included
          ? fill(m.labels.taxIncluded, { percent: percent(l.tax.percent) })
          : percent(l.tax.percent)
        : "",
      money(l.amount),
    ];
    const next = row(cells, false, y);
    y = next ?? (row(cells, false, headerAt(MARGIN)) as number);
  }

  // The totals, kept together on the right.
  const t = m.totals;
  const totals: [string, number, boolean][] = [
    ...(t.subtotal != null ? [[m.labels.subtotal, t.subtotal, false] as const] : []),
    ...t.discounts.map((d) => {
      const label =
        d.target === "production" ? m.labels.discountProduction : m.labels.discountLabour;
      const text =
        d.type === "percent"
          ? fill(m.labels.discountPercent, { label, percent: percent(d.value) })
          : label;
      // Not `-amount`: a discount of nothing would read "-0.00".
      return [text, 0 - d.amount, false] as const;
    }),
    ...(t.net != null ? [[m.labels.net, t.net, true] as const] : []),
    ...t.taxes.map(
      (r) =>
        [
          fill(m.labels.taxLine, { name: r.name, percent: percent(r.percent) }),
          r.amount,
          false,
        ] as const,
    ),
    [m.labels.total, t.total, true],
  ].map((r) => [...r] as [string, number, boolean]);
  const block = 260;
  const step = 17;
  y += 10;
  if (y + totals.length * step + 8 > bottom()) {
    doc.addPage();
    y = MARGIN;
  }
  for (const [i, [label, value, strong]] of totals.entries()) {
    const last = i === totals.length - 1;
    if (last) {
      rule(y, left + width - block, block);
      y += 5;
    }
    font(strong, last ? 11.5 : 9.5);
    put(label, left + width - block, y, { width: block - 100 });
    put(money(value), left + width - 100, y, { width: 100 - PAD, align: "right" });
    y += last ? step + 2 : step;
  }

  // Notes: as long as they are, over as many pages as they need.
  if (m.notes) {
    y += GAP;
    if (y + 40 > bottom()) {
      doc.addPage();
      y = MARGIN;
    }
    font(true, 9, MUTED);
    y = put(m.labels.notes, left, y);
    font(false, 9.5);
    put(m.notes, left, y + 2, { width });
  }

  // Footer and page number on every page, under the content (so no page is added).
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const keep = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const fy = doc.page.height - FOOT + 22;
    rule(fy - 8);
    font(false, 8, MUTED);
    if (m.footer) put(m.footer, left, fy, { width: width - 110 });
    put(
      fill(m.labels.page, { page: String(i + 1), pages: String(range.count) }),
      left + width - 100,
      fy,
      {
        width: 100,
        align: "right",
      },
    );
    doc.page.margins.bottom = keep;
  }
  doc.end();
  return done;
}
