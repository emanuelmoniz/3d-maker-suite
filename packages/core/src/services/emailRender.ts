import type { DocumentLogoSize } from "../schemas/documentSections.ts";
import type {
  EmailContent,
  EmailImageSource,
  EmailPage,
  EmailSection,
  EmailSectionOf,
} from "../schemas/emailSections.ts";
import type {
  RichBlock,
  RichDoc,
  RichInline,
  RichListItem,
  RichMark,
  RichTableCell,
} from "../schemas/richText.ts";
import { LINK_SCHEME_SHOWN, linkHref, SAFE_LINK } from "../schemas/richText.ts";
import { fillTemplate } from "./email.ts";
import { allVariablesEmpty, fillRichText, richHasContent } from "./richTextFill.ts";

/**
 * An email from sections (6.5.0 Step 11, ADR-0026): the sections filled with the variables, then
 * drawn as email-safe HTML (tables and inline styles, which every client reads; readable with
 * images blocked; light and dark clients) and as the plain-text part, both from the same content.
 * Pure: the web's preview and the server's sends draw the same email.
 */

type Vars = Record<string, string>;
const VARIABLE = /\{\{\s*([\w.]+)\s*\}\}/g;

/** An image the email shows: its address (`cid:…` when sent, a data URL in a preview), in px. */
export interface EmailImage {
  src: string;
  width: number;
  height: number;
  alt: string;
}
export type EmailImageResolver = (source: EmailImageSource) => EmailImage | null;

// ---------------------------------------------------------------------------------------------
// Filling

/** `text` with its variables filled and unknown names collected; `trim` each value (an address). */
function fillPlain(text: string, vars: Vars, unknown: Set<string>, trim = false) {
  return text.replace(VARIABLE, (all, name: string) => {
    if (!Object.hasOwn(vars, name)) {
      unknown.add(name);
      return all;
    }
    const value = vars[name] ?? "";
    return trim ? value.trim() : value;
  });
}

const namesIn = (text: string) => [...text.matchAll(VARIABLE)].map((m) => m[1] as string);
const isEmpty = (vars: Vars, name: string) => Object.hasOwn(vars, name) && !vars[name]?.trim();

/** Whether a button has variables and all of them are empty. */
function buttonEmpty(s: EmailSectionOf<"button">, vars: Vars) {
  const names = [...namesIn(s.label), ...namesIn(s.href)];
  return names.length > 0 && names.every((n) => isEmpty(vars, n));
}

/**
 * `content` with `vars` filled in, the rules of the documents' rich text (`fillRichText`): a value is
 * text, never formatting; a line of empty variables is left out; a name `vars` lacks stays as
 * written and is reported. A section that hides when empty is left out when it is; a button whose
 * label is empty or whose address isn't safe once filled is left out (an alert without the server's
 * public address has no link, as before).
 */
export function fillEmailContent(content: EmailContent, vars: Vars) {
  const unknown = new Set<string>();
  const sections: EmailSection[] = [];
  for (const s of content.sections) {
    switch (s.type) {
      case "text": {
        if (s.hideWhenEmpty && allVariablesEmpty(s.content, vars)) continue;
        const filled = fillRichText(s.content, vars);
        for (const n of filled.unknown) unknown.add(n);
        sections.push({ ...s, content: filled.doc });
        break;
      }
      case "columns": {
        if (
          s.hideWhenEmpty &&
          allVariablesEmpty(
            s.columns.map((c) => c.content),
            vars,
          )
        )
          continue;
        const columns = s.columns.map((c) => {
          const filled = fillRichText(c.content, vars);
          for (const n of filled.unknown) unknown.add(n);
          return { ...c, content: filled.doc };
        });
        sections.push({ ...s, columns });
        break;
      }
      case "button": {
        if (s.hideWhenEmpty && buttonEmpty(s, vars)) continue;
        const label = fillPlain(s.label, vars, unknown)
          .replace(/\s*\r?\n\s*/g, " ")
          .trim();
        const href = fillPlain(s.href, vars, unknown, true).trim();
        const safe = linkHref(href);
        if (label && safe) sections.push({ ...s, label, href: safe });
        break;
      }
      default:
        sections.push(s);
    }
  }
  return { content: { ...content, sections }, unknown: [...unknown] };
}

// ---------------------------------------------------------------------------------------------
// HTML

/** Text and attribute values: nothing a value holds can become markup. */
const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
const HEX = /^#[0-9a-f]{6}$/i;
const colour = (c: string | null | undefined, fallback: string) =>
  c && HEX.test(c) ? c : fallback;
/** Millimetres and points in CSS pixels. */
const mmPx = (mm: number) => Math.round((mm * 96) / 25.4);
const ptPx = (pt: number) => (pt * 96) / 72;
const pt = (n: number) => `${Math.round(n * 100) / 100}pt`;

const INK = "#1f2328";
const RULE = "#d9d9d9";
const CELL_RULE = "#bfbfbf";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
/** The card's padding left and right, px. */
const PAD = 24;
/** An image at its automatic size fits in this box, never enlarged (the documents' 180 × 70 pt). */
const AUTO_IMAGE = { width: 240, height: 93 };

/** Black or white, whichever reads on `bg`. */
function contrast(bg: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(bg.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#111111" : "#ffffff";
}

interface Ctx {
  /** The page as drawn: its accent filled in. */
  page: EmailPage & { accent: string };
  /** The section's text: points and colour. */
  size: number;
  color: string;
  spacing: number;
  images: EmailImageResolver;
  used: Set<EmailImageSource>;
  /** The widest an image may be, px. */
  maxWidth: number;
}

function inlineHtml(n: RichInline, ctx: Ctx): string {
  if (n.type === "hardBreak") return "<br>";
  let out = esc(n.type === "text" ? n.text : `{{${n.attrs.name}}}`);
  let link: string | undefined;
  for (const m of (n.marks ?? []) as RichMark[]) {
    if (m.type === "bold") out = `<strong>${out}</strong>`;
    else if (m.type === "italic") out = `<em>${out}</em>`;
    else if (m.type === "underline") out = `<u>${out}</u>`;
    else if (m.type === "strike") out = `<s>${out}</s>`;
    else if (m.type === "textStyle") {
      const style = [
        m.attrs.color && HEX.test(m.attrs.color) && `color:${m.attrs.color}`,
        m.attrs.fontSize && /^\d{1,2}(\.\d{1,2})?pt$/.test(m.attrs.fontSize)
          ? `font-size:${m.attrs.fontSize}`
          : "",
      ].filter(Boolean);
      if (style.length) out = `<span style="${style.join(";")}">${out}</span>`;
    } else if (m.type === "link" && SAFE_LINK.test(m.attrs.href)) link = m.attrs.href;
  }
  return link
    ? `<a href="${esc(link)}" style="color:${ctx.page.accent};text-decoration:underline">${out}</a>`
    : out;
}

const inlinesHtml = (content: RichInline[] | undefined, ctx: Ctx) =>
  content?.length ? content.map((n) => inlineHtml(n, ctx)).join("") : "&nbsp;";

const textStyle = (ctx: Ctx, size = ctx.size, color = ctx.color) =>
  `font-family:${FONT};font-size:${pt(size)};line-height:1.5;color:${color}`;
const alignOf = (a: string | null | undefined) =>
  a === "center" || a === "right" ? `;text-align:${a}` : "";

/** The image's size in px: by one side in mm, or automatic, never wider than the card allows. */
function imageSize(
  img: EmailImage,
  size: DocumentLogoSize | { width: number } | null,
  max: number,
) {
  const ratio = img.width > 0 && img.height > 0 ? img.height / img.width : 0.4;
  let width: number;
  if (size && "by" in size)
    width = size.by === "width" ? mmPx(size.mm) : mmPx(size.mm) / (ratio || 1);
  else if (size) width = mmPx(size.width);
  else
    width = Math.min(
      img.width || AUTO_IMAGE.width,
      AUTO_IMAGE.width,
      ratio ? AUTO_IMAGE.height / ratio : AUTO_IMAGE.width,
    );
  width = Math.max(1, Math.min(width, max));
  return { width: Math.round(width), height: Math.max(1, Math.round(width * ratio)) };
}

function imageHtml(
  source: EmailImageSource,
  size: DocumentLogoSize | { width: number } | null,
  align: string | null | undefined,
  ctx: Ctx,
) {
  const img = ctx.images(source);
  if (!img) return "";
  ctx.used.add(source);
  const { width, height } = imageSize(img, size, ctx.maxWidth);
  const a = align === "center" || align === "right" ? align : "left";
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="${a}">` +
    `<img src="${esc(img.src)}" alt="${esc(img.alt)}" width="${width}" height="${height}" style="display:block;border:0;outline:none;text-decoration:none;height:auto;max-width:100%;${a === "center" ? "margin:0 auto" : a === "right" ? "margin-left:auto" : ""}">` +
    "</td></tr></table>"
  );
}

function listHtml(
  block: Extract<RichBlock, { type: "bulletList" | "orderedList" }>,
  ctx: Ctx,
): string {
  const tag = block.type === "bulletList" ? "ul" : "ol";
  const start =
    block.type === "orderedList" && block.attrs?.start && block.attrs.start !== 1
      ? ` start="${block.attrs.start}"`
      : "";
  const items = block.content.map((item: RichListItem): string => {
    const inner: string = item.content
      .map((b) =>
        b.type === "paragraph"
          ? `<p style="margin:0;${textStyle(ctx)}${alignOf(b.attrs?.textAlign)}">${inlinesHtml(b.content, ctx)}</p>`
          : listHtml(b, ctx),
      )
      .join("");
    return `<li style="margin:0;${textStyle(ctx)}">${inner}</li>`;
  });
  return `<${tag}${start} style="margin:0;padding-left:24px;${textStyle(ctx)}">${items.join("")}</${tag}>`;
}

/** A cell's width as a share of the table, when the editor gave every column one. */
function columnShares(table: Extract<RichBlock, { type: "table" }>) {
  const first = table.content[0]?.content ?? [];
  const widths = first.flatMap((c) => {
    const span = c.attrs?.colspan ?? 1;
    const w = c.attrs?.colwidth;
    return w && w.length === span && w.every((x) => x > 0) ? w : Array(span).fill(0);
  });
  const total = widths.reduce((s, w) => s + w, 0);
  return widths.every((w) => w > 0) && total > 0 ? widths.map((w) => w / total) : null;
}

function cellHtml(cell: RichTableCell, col: number, shares: number[] | null, ctx: Ctx) {
  const a = cell.attrs ?? {};
  const span = a.colspan ?? 1;
  const tag = cell.type === "tableHeader" ? "th" : "td";
  const sides = a.borders ?? ["top", "right", "bottom", "left"];
  const rule = colour(a.borderColor, CELL_RULE);
  const style = [
    "padding:4px 6px",
    "vertical-align:top",
    "text-align:left",
    ...sides.map((s) => `border-${s}:1px solid ${rule}`),
    a.backgroundColor && HEX.test(a.backgroundColor) && `background-color:${a.backgroundColor}`,
    tag === "th" && "font-weight:bold",
  ].filter(Boolean);
  const width = shares
    ? ` width="${Math.round(shares.slice(col, col + span).reduce((s, w) => s + w, 0) * 100)}%"`
    : "";
  const attrs = `${span > 1 ? ` colspan="${span}"` : ""}${(a.rowspan ?? 1) > 1 ? ` rowspan="${a.rowspan}"` : ""}${width}`;
  const inner = cell.content.map((b, i) => blockHtml(b, ctx, i === 0)).join("");
  return `<${tag}${attrs} style="${style.join(";")}">${inner}</${tag}>`;
}

function tableHtml(table: Extract<RichBlock, { type: "table" }>, ctx: Ctx) {
  const shares = columnShares(table);
  const rows = table.content.map((row) => {
    let col = 0;
    const cells = row.content.map((cell) => {
      const html = cellHtml(cell, col, shares, ctx);
      col += cell.attrs?.colspan ?? 1;
      return html;
    });
    return `<tr>${cells.join("")}</tr>`;
  });
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;${textStyle(ctx)}">${rows.join("")}</table>`;
}

function blockHtml(block: RichBlock, ctx: Ctx, first: boolean): string {
  const top = first ? 0 : mmPx(ctx.spacing);
  const wrap = (html: string) => (top ? `<div style="margin:${top}px 0 0 0">${html}</div>` : html);
  switch (block.type) {
    case "paragraph":
      return `<p style="margin:${top}px 0 0 0;${textStyle(ctx)}${alignOf(block.attrs?.textAlign)}">${inlinesHtml(block.content, ctx)}</p>`;
    case "heading": {
      const size = ctx.size * ({ 1: 1.6, 2: 1.3, 3: 1.1 } as const)[block.attrs.level];
      const tag = `h${block.attrs.level}`;
      return `<${tag} style="margin:${top}px 0 0 0;font-weight:bold;${textStyle(ctx, size, ctx.page.accent)}${alignOf(block.attrs.textAlign)}">${inlinesHtml(block.content, ctx)}</${tag}>`;
    }
    case "bulletList":
    case "orderedList":
      return wrap(listHtml(block, ctx));
    case "table":
      return wrap(tableHtml(block, ctx));
    case "image":
      return wrap(
        imageHtml(
          block.attrs.src,
          block.attrs.width ? { width: block.attrs.width } : null,
          block.attrs.align,
          ctx,
        ),
      );
  }
}

const docHtml = (doc: RichDoc, ctx: Ctx) =>
  doc.content.map((b, i) => blockHtml(b, ctx, i === 0)).join("");

type TextLike = Pick<EmailSectionOf<"text">, "fontSize" | "color" | "paragraphSpacing">;
const textCtx = (s: TextLike, base: Ctx): Ctx => ({
  ...base,
  size: s.fontSize ?? base.page.fontSize,
  color: colour(s.color, INK),
  spacing: s.paragraphSpacing,
});

/** The inside of one section's row; "" draws nothing. */
function sectionHtml(s: EmailSection, base: Ctx): string {
  switch (s.type) {
    case "text":
      return richHasContent(s.content) ? docHtml(s.content, textCtx(s, base)) : "";
    case "columns": {
      const ctx = textCtx(s, base);
      if (!s.columns.some((c) => richHasContent(c.content))) return "";
      const total = s.columns.reduce((n, c) => n + c.share, 0);
      const gap = mmPx(s.gap);
      const cells = s.columns.map((c, i) => {
        const left = i ? Math.round(gap / 2) : 0;
        const right = i < s.columns.length - 1 ? Math.round(gap / 2) : 0;
        const share = c.share / total;
        const inner = docHtml(c.content, {
          ...ctx,
          maxWidth: Math.max(40, Math.floor(ctx.maxWidth * share) - left - right),
        });
        return `<td class="em-col" width="${Math.round(share * 100)}%" valign="top" style="padding:0 ${right}px 0 ${left}px;vertical-align:top">${inner || "&nbsp;"}</td>`;
      });
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cells.join("")}</tr></table>`;
    }
    case "image":
      return imageHtml(s.source, s.size, s.align, base);
    case "button": {
      if (!SAFE_LINK.test(s.href) || !s.label.trim()) return "";
      const bg = colour(s.color, base.page.accent);
      const fg = contrast(bg);
      return (
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${s.align}" style="margin:${s.align === "center" ? "0 auto" : s.align === "right" ? "0 0 0 auto" : "0"}"><tr>` +
        `<td bgcolor="${bg}" style="border-radius:6px;background-color:${bg}">` +
        `<a href="${esc(s.href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:${pt(base.page.fontSize)};font-weight:bold;line-height:1.2;color:${fg};text-decoration:none;border-radius:6px">${esc(s.label)}</a>` +
        "</td></tr></table>"
      );
    }
    case "divider": {
      const px = Math.max(1, Math.round(ptPx(s.thickness)));
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="em-rule" style="border-top:${px}px solid ${colour(s.color, RULE)};font-size:0;line-height:0;height:0">&nbsp;</td></tr></table>`;
    }
    case "spacer": {
      const px = mmPx(s.height);
      return px ? `<div style="height:${px}px;line-height:${px}px;font-size:0">&nbsp;</div>` : "";
    }
  }
}

/** Dark clients that honour it get a dark card and light ink; a colour the person set stays. */
const STYLE = `
:root{color-scheme:light dark;supported-color-schemes:light dark}
body{margin:0;padding:0}
@media (max-width:620px){
.em-card{width:100%!important}
.em-col{display:block!important;width:100%!important;padding:0 0 12px 0!important}
.em-pad{padding-left:16px!important;padding-right:16px!important}
}
@media (prefers-color-scheme:dark){
.em-bg{background-color:#121316!important}
.em-card{background-color:#1d1f23!important}
.em-ink,.em-ink p,.em-ink li,.em-ink td,.em-ink th{color:#e6e6e6!important}
.em-rule{border-top-color:#3b3e44!important}
}
[data-ogsc] .em-ink,[data-ogsc] .em-ink p,[data-ogsc] .em-ink li,[data-ogsc] .em-ink td{color:#e6e6e6!important}
[data-ogsb] .em-bg{background-color:#121316!important}
[data-ogsb] .em-card{background-color:#1d1f23!important}
`
  .trim()
  .replace(/\n/g, "");

export interface EmailHtmlOptions {
  images?: EmailImageResolver;
  /** The `lang` of the document: the reader's language. */
  lang?: string;
  /** The `<title>`: some clients show it. */
  subject?: string;
  /** The default accent, for a template that uses it (its page accent null). */
  accent?: string;
}

/** Filled `content` as an email's HTML, and the images it uses (to attach). */
export function renderEmailHtml(content: EmailContent, o: EmailHtmlOptions = {}) {
  const page = {
    ...content.page,
    accent: colour(content.page.accent ?? o.accent, "#1f4e79"),
    background: colour(content.page.background, "#f3f4f6"),
  };
  const used = new Set<EmailImageSource>();
  const base: Ctx = {
    page,
    size: page.fontSize,
    color: INK,
    spacing: 1.5,
    images: o.images ?? (() => null),
    used,
    maxWidth: page.width - 2 * PAD,
  };
  const rows = content.sections.flatMap((s) => {
    const inner = sectionHtml(s, base);
    if (!inner) return [];
    // Text in the default ink turns light in a dark client; a colour the person set stays.
    const ink = (s.type === "text" || s.type === "columns") && !s.color;
    const pad = `${mmPx(s.spaceAbove)}px ${PAD}px ${mmPx(s.spaceBelow)}px ${PAD}px`;
    return [
      `<tr><td class="em-pad${ink ? " em-ink" : ""}" style="padding:${pad}">${inner}</td></tr>`,
    ];
  });
  const lang = o.lang && /^[a-zA-Z-]{2,20}$/.test(o.lang) ? o.lang : "en";
  const html =
    `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8">` +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">' +
    `<title>${esc(o.subject ?? "")}</title><style>${STYLE}</style></head>` +
    `<body style="margin:0;padding:0;background-color:${page.background}">` +
    `<table role="presentation" class="em-bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${page.background}" style="background-color:${page.background}"><tr><td align="center" style="padding:24px 8px">` +
    `<table role="presentation" class="em-card" width="${page.width}" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:${page.width}px;max-width:100%;background-color:#ffffff;border-radius:8px">` +
    `<tr><td style="height:${PAD}px;line-height:${PAD}px;font-size:0">&nbsp;</td></tr>` +
    rows.join("") +
    `<tr><td style="height:${PAD}px;line-height:${PAD}px;font-size:0">&nbsp;</td></tr>` +
    "</table></td></tr></table></body></html>";
  return { html, images: [...used] };
}

// ---------------------------------------------------------------------------------------------
// Plain text

/** Without the scheme a reader doesn't need to see twice: `mailto:a@b` against `a@b`. */
const bare = (href: string) => href.replace(LINK_SCHEME_SHOWN, "");

function inlinesText(content: RichInline[] | undefined) {
  let out = "";
  let label = "";
  let href: string | undefined;
  const flush = () => {
    if (href === undefined) return;
    const shown = label.trim();
    out +=
      shown && shown !== href && shown !== bare(href) && shown !== href.replace(/^https:\/\//i, "")
        ? `${label} (${bare(href)})`
        : bare(href);
    label = "";
    href = undefined;
  };
  for (const n of content ?? []) {
    const link = n.marks?.find((m) => m.type === "link");
    const linkHref =
      link?.type === "link" && SAFE_LINK.test(link.attrs.href) ? link.attrs.href : undefined;
    if (linkHref !== href) flush();
    const piece =
      n.type === "hardBreak" ? "\n" : n.type === "text" ? n.text : `{{${n.attrs.name}}}`;
    if (linkHref !== undefined) {
      href = linkHref;
      label += piece;
    } else out += piece;
  }
  flush();
  return out;
}

function blockText(block: RichBlock, depth = 0): string {
  switch (block.type) {
    case "paragraph":
    case "heading":
      return inlinesText(block.content);
    case "bulletList":
    case "orderedList": {
      let n = block.type === "orderedList" ? (block.attrs?.start ?? 1) : 0;
      const indent = "  ".repeat(depth);
      return block.content
        .map((item) => {
          const marker = block.type === "orderedList" ? `${n++}. ` : "- ";
          return item.content
            .map((b, i) =>
              b.type === "paragraph"
                ? `${indent}${i ? " ".repeat(marker.length) : marker}${inlinesText(b.content).replace(/\n/g, `\n${indent}${" ".repeat(marker.length)}`)}`
                : blockText(b, depth + 1),
            )
            .join("\n");
        })
        .join("\n");
    }
    case "table":
      return block.content
        .map((row) =>
          row.content
            .map((cell) =>
              cell.content
                .map((b) => blockText(b))
                .join(" ")
                .replace(/\s*\n\s*/g, " ")
                .trim(),
            )
            .join(" | "),
        )
        .join("\n");
    case "image":
      return "";
  }
}

const docText = (doc: RichDoc) =>
  doc.content
    .map((b) => blockText(b))
    .filter((s) => s.trim())
    .join("\n\n");

/** Filled `content` as the email's plain-text part. */
export function renderEmailText(content: EmailContent) {
  const parts = content.sections.map((s) => {
    switch (s.type) {
      case "text":
        return docText(s.content);
      case "columns":
        return s.columns
          .map((c) => docText(c.content))
          .filter((x) => x.trim())
          .join("\n\n");
      case "button":
        return SAFE_LINK.test(s.href) ? `${s.label}: ${bare(s.href)}` : "";
      case "divider":
        return "----------";
      default:
        return "";
    }
  });
  return parts
    .filter((x) => x.trim())
    .join("\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------------------------------------------------------------------------------------------

/**
 * An email from a template: the subject filled on one line, the message filled and drawn as HTML
 * and as text, the variables `vars` lacks, and the images the HTML uses (to attach).
 */
export function renderEmail(
  t: { subject: string; content: EmailContent },
  vars: Vars,
  o: Omit<EmailHtmlOptions, "subject"> = {},
) {
  const subject = fillTemplate(t.subject, vars);
  const filled = fillEmailContent(t.content, vars);
  const oneLine = subject.text.replace(/\s*\r?\n\s*/g, " ").trim();
  const { html, images } = renderEmailHtml(filled.content, { ...o, subject: oneLine });
  return {
    subject: oneLine,
    html,
    text: renderEmailText(filled.content),
    unknown: [...new Set([...subject.unknown, ...filled.unknown])],
    images,
  };
}
