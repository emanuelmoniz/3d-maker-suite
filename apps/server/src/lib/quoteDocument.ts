/// <reference path="../svg-to-pdfkit.d.ts" />
import { readFileSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  addDays,
  type DateFormat,
  type DocumentFormat,
  type DocumentPreviewInput,
  type DocumentTemplate,
  documentLine,
  documentTemplateFor,
  documentText,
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
  type TextBlock,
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

/**
 * Everything the PDF says, worked out and in words; the renderer only lays it out. The template
 * (6.4.0 Step 22a) gave the paper, the title, the colour and the text blocks.
 */
export interface QuoteDocumentModel {
  format: DocumentFormat;
  locale: string;
  dateFormat: DateFormat;
  currency: string;
  labels: QuoteDocumentLabels;
  /** "2026/001" */
  number: string;
  /** The template's title, filled: "Quote". May be empty. */
  title: string;
  /** `#rrggbb` */
  accent: string;
  /** Days, `YYYY-MM-DD`. */
  date: string;
  validUntil: string;
  /** For the PDF's author. */
  companyName: string;
  /** The template's blocks, filled and read (`documentText`). */
  company: TextBlock[];
  client: TextBlock[];
  intro: TextBlock[];
  footer: TextBlock[];
  /** Null when there is none, or the template leaves it out. */
  logo: { data: Buffer; type: "png" | "jpg" | "svg" } | null;
  /** The line under the quote's details; null for the generic client or when the template hides it. */
  clientDetails: { vat: string | null; email: string | null; phone: string } | null;
  lines: QuoteDocumentLine[];
  totals: QuoteDocumentTotals;
  notes: string | null;
}

interface Party {
  name: string;
  address: string | null;
  vat: string | null;
  email: string | null;
  phone: string;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

const companyLogo = (dataDir: string): QuoteDocumentModel["logo"] => {
  const file = brandingFile(dataDir, "company-logo");
  return file
    ? {
        data: readFileSync(file),
        type: file.endsWith(".svg") ? "svg" : file.endsWith(".png") ? "png" : "jpg",
      }
    : null;
};

/**
 * The model from a template and what the document is about: the variables the blocks can use
 * (company, client or the generic client, the quote's number, days and total), filled in.
 */
function documentModel(
  p: Preferences,
  t: DocumentTemplate,
  labels: QuoteDocumentLabels,
  logo: QuoteDocumentModel["logo"],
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
  const place = [`${p.companyPostalCode} ${p.companyCity}`.trim(), p.companyCountry]
    .filter(Boolean)
    .join(", ");
  const vars: Record<string, string> = {
    "company.name": p.companyName,
    "company.address": [p.companyAddressLine1, p.companyAddressLine2, place]
      .filter(Boolean)
      .join("\n"),
    "company.vat": p.companyVat,
    "company.email": p.companyEmail,
    "company.phone": p.companyPhone,
    "company.website": p.companyWebsite,
    "client.name": d.client?.name ?? t.genericClient,
    "client.address": d.client?.address ?? "",
    "client.vat": d.client?.vat ?? "",
    "client.email": d.client?.email ?? "",
    "client.phone": d.client?.phone ?? "",
    "quote.number": d.number,
    "quote.date": day(d.date),
    "quote.validUntil": day(d.validUntil),
    "quote.total": formatMinorIn(p.language, d.totals.total, p.currency),
  };
  const blocks = (s: string) => documentText(s, vars).blocks;
  return {
    format: t.format,
    locale: p.language,
    dateFormat: p.dateFormat,
    currency: p.currency,
    labels,
    number: d.number,
    title: documentLine(t.title, vars),
    accent: t.accent,
    date: d.date,
    validUntil: d.validUntil,
    companyName: p.companyName,
    company: blocks(t.company),
    client: blocks(t.client),
    intro: blocks(t.intro),
    footer: blocks(t.footer),
    logo: t.showLogo ? logo : null,
    clientDetails:
      t.clientDetails && d.client
        ? { vat: d.client.vat, email: d.client.email, phone: d.client.phone }
        : null,
    lines: d.lines,
    totals: d.totals,
    notes: d.notes,
  };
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
  const template = documentTemplateFor(p.documentTemplates, "quote", q.documentTemplateId);
  return documentModel(p, template, labels, companyLogo(dataDir), {
    number: quoteTitle(q),
    date: today,
    validUntil: q.validUntil ?? addDays(today, p.quoteValidityDays),
    client: client
      ? {
          name: client.name,
          address: client.address,
          vat: client.vat,
          email: client.email,
          phone: client.mobile,
        }
      : null,
    lines: quoteDocumentLines(q.quote, {
      projects: ordered,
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
    client: { name: s.name, address: s.address, vat: s.vat, email: s.email, phone: s.phone },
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

// Inter (OFL, `assets/fonts`): €, accents and Latin Extended, which the PDF standard fonts lack.
const FONTS = fileURLToPath(new URL("../../assets/fonts/", import.meta.url));
let fonts: Record<"regular" | "semibold" | "italic" | "semiboldItalic", Buffer> | undefined;
const loadFonts = () => {
  fonts ??= {
    regular: readFileSync(join(FONTS, "Inter-Regular.ttf")),
    semibold: readFileSync(join(FONTS, "Inter-SemiBold.ttf")),
    italic: readFileSync(join(FONTS, "Inter-Italic.ttf")),
    semiboldItalic: readFileSync(join(FONTS, "Inter-SemiBoldItalic.ttf")),
  };
  return fonts;
};
const FONT_NAMES = {
  regular: "Inter",
  semibold: "Inter-SemiBold",
  italic: "Inter-Italic",
  semiboldItalic: "Inter-SemiBoldItalic",
} as const;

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
      Title: m.number,
      ...(m.companyName && { Author: m.companyName }),
      ...(m.title && { Subject: m.title }),
    },
  });
  for (const [key, name] of Object.entries(FONT_NAMES))
    doc.registerFont(name, f[key as keyof typeof FONT_NAMES]);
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
  const face = (bold: boolean, italic = false) =>
    FONT_NAMES[bold ? (italic ? "semiboldItalic" : "semibold") : italic ? "italic" : "regular"];
  const font = (bold: boolean, size: number, color = INK, italic = false) =>
    doc.font(face(bold, italic)).fontSize(size).fillColor(color);
  /** Text at a place; returns the y under it. */
  const put = (text: string, x: number, y: number, o: PDFKit.Mixins.TextOptions = {}) => {
    doc.text(text, x, y, { lineGap: 1.5, ...o });
    return doc.y;
  };
  const rule = (y: number, x = left, w = width, color = RULE) =>
    doc
      .moveTo(x, y)
      .lineTo(x + w, y)
      .lineWidth(0.6)
      .strokeColor(color)
      .stroke();

  /**
   * A template's text block (6.4.0 Step 22a): its runs in bold, italic or as links, list items with
   * their marker. `limit`: a line that would go past it is left out, with the ones after it (the
   * envelope window, the footer). Else a line that doesn't fit starts a new page. Returns the y under it.
   */
  const drawBlocks = (
    blocks: TextBlock[],
    x: number,
    y: number,
    o: { width: number; size: number; color: string; strong: string; limit?: number },
  ) => {
    const lineHeight = (runs: TextBlock["lines"][number], w: number) => {
      font(false, o.size);
      return doc.heightOfString(runs.map((r) => r.text).join("") || " ", {
        width: w,
        lineGap: 1.5,
      });
    };
    for (const [bi, b] of blocks.entries()) {
      if (bi > 0 && b.kind === "paragraph") y += o.size * 0.5;
      const indent = b.kind === "paragraph" ? 0 : o.size * 1.4;
      const w = o.width - indent;
      for (const [li, runs] of b.lines.entries()) {
        const h = lineHeight(runs, w);
        if (o.limit != null) {
          if (y + h > o.limit + 0.5) return y;
        } else if (y + h > bottom()) {
          doc.addPage();
          y = MARGIN;
        }
        if (li === 0 && indent) {
          font(false, o.size, o.color);
          doc.text(b.kind === "bullet" ? "•" : (b.marker ?? ""), x, y, {
            width: indent - 3,
            lineGap: 1.5,
          });
        }
        if (!runs.length) {
          y += h;
          continue;
        }
        for (const [i, r] of runs.entries()) {
          font(r.bold, o.size, r.bold || r.link ? o.strong : o.color, r.italic);
          const opts: PDFKit.Mixins.TextOptions = {
            width: w,
            lineGap: 1.5,
            continued: i < runs.length - 1,
            underline: !!r.link,
            link: r.link ?? null,
          } as PDFKit.Mixins.TextOptions;
          if (i === 0) doc.text(r.text, x + indent, y, opts);
          else doc.text(r.text, opts);
        }
        y = Math.max(doc.y, y + h);
      }
    }
    return y;
  };

  // The company on the left: the logo, then its block under it.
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
  y = drawBlocks(m.company, left, y, { width: side, size: 9, color: MUTED, strong: INK });

  // The client block on the right, where a DL envelope's window shows it; what doesn't fit is cut.
  // The client's VAT, email and phone go under the quote's details.
  const win = { ...WINDOW, width: Math.min(WINDOW.width, left + width - WINDOW.x) };
  const winBottom = win.y + win.height;
  drawBlocks(m.client, win.x, win.y, {
    width: win.width,
    size: 10,
    color: INK,
    strong: INK,
    limit: winBottom,
  });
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
  if (m.title) {
    font(true, 20, m.accent);
    y = put(m.title, left, y, { width }) + 8;
  }
  y =
    triple(y, [
      [m.labels.number, m.number],
      [m.labels.date, day(m.date)],
      [m.labels.validUntil, day(m.validUntil)],
    ]) + 12;

  // The client's details, on a line of their own.
  if (m.clientDetails) {
    font(true, 9, MUTED);
    y = put(m.labels.clientDetails, left, y) + 3;
    y =
      triple(
        y,
        [
          [m.labels.clientVat, m.clientDetails.vat ?? ""],
          [m.labels.email, m.clientDetails.email ?? ""],
          [m.labels.phone, m.clientDetails.phone],
        ],
        9.5,
      ) + 4;
  }
  y += GAP - 4;

  // The template's text above the lines.
  if (m.intro.length) {
    y = drawBlocks(m.intro, left, y, { width, size: 9.5, color: INK, strong: INK });
    y += GAP - 4;
  }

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
    // The header's line in the accent colour.
    rule(at + h + 2 * PAD, left, width, bold ? m.accent : RULE);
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
      rule(y, left + width - block, block, m.accent);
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

  // Footer and page number on every page, under the content (so no page is added). A footer
  // longer than its band is cut.
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const keep = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const fy = doc.page.height - FOOT + 22;
    rule(fy - 8);
    drawBlocks(m.footer, left, fy, {
      width: width - 110,
      size: 8,
      color: MUTED,
      strong: INK,
      limit: doc.page.height - 12,
    });
    font(false, 8, MUTED);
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
