import {
  DOCUMENT_TYPES,
  type DocumentContent,
  type DocumentLayout,
  type DocumentSection,
  documentContentProblems,
  ENVELOPE_WINDOWS,
  newSection,
  type RichBlock,
  type RichInline,
  type RichMark,
  type RichParagraph,
} from "@3d-maker-suite/core";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { goldenOf } from "../../testDocumentGolden.ts";
import { type DocumentInput, renderDocument } from "./renderDocument.ts";

// The section renderer (6.5.0 Step 5, ADR-0026), one section type at a time, on its own data.
// The built-in quote against 6.4's PDF is `documentGolden.test.ts`.

const MM = 72 / 25.4;
const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 20 * MM;
const RIGHT = A4.width - MARGIN;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const t = (text: string, ...marks: RichMark[]): RichInline => ({
  type: "text",
  text,
  ...(marks.length && { marks }),
});
const v = (name: string): RichInline => ({ type: "variable", attrs: { name } });
const p = (...content: RichInline[]): RichParagraph => ({ type: "paragraph", content });
const aligned = (textAlign: "center" | "right", ...content: RichInline[]): RichBlock => ({
  type: "paragraph",
  attrs: { textAlign },
  content,
});
const doc = (...content: RichBlock[]) => ({ type: "doc" as const, content });
const text = (id: string, ...blocks: RichBlock[]): DocumentSection => ({
  ...newSection("text", id),
  content: doc(...blocks),
});
const section = <T extends DocumentSection["type"]>(
  type: T,
  id: string,
  over: Partial<Extract<DocumentSection, { type: T }>> = {},
) => ({ ...newSection(type, id), ...over }) as DocumentSection;

/** A page with 20 mm margins, 10 pt text, no window, nothing in it but `zones`. */
function content(zones: {
  header?: DocumentSection[];
  body?: DocumentSection[];
  footer?: DocumentSection[];
  repeat?: "first" | "every";
}): DocumentContent {
  return {
    version: 1,
    page: {
      margins: { top: 20, right: 20, bottom: 20, left: 20 },
      fontSize: 10,
      accent: "#aa3300",
    },
    header: { repeat: zones.repeat ?? "first", gap: 5, sections: zones.header ?? [] },
    body: { sections: zones.body ?? [] },
    footer: { gap: 5, sections: zones.footer ?? [] },
    options: { genericClient: "Final consumer" },
  };
}

async function render(c: DocumentContent, over: Partial<DocumentInput> = {}) {
  const layout: DocumentLayout = over.layout ?? "blank";
  expect(documentContentProblems(layout, c)).toEqual([]);
  const out = await renderDocument({
    format: "A4",
    layout,
    content: c,
    locale: "en",
    info: { title: "Test", name: "Test" },
    vars: {},
    logo: null,
    lines: { columns: DOCUMENT_TYPES.quote.tables.lines.columns, header: [], rows: [] },
    formatting: {
      locale: "en",
      currency: "EUR",
      hours: "{{hours}} h",
      taxIncluded: "{{percent}} incl.",
    },
    totals: [],
    ...over,
  });
  const golden = await goldenOf(out.pdf);
  const find = (s: string) => {
    const found = golden.texts.find((x) => x.text === s);
    if (!found)
      throw new Error(`"${s}" is not in ${JSON.stringify(golden.texts.map((x) => x.text))}`);
    return found;
  };
  return { ...out, ...golden, find, has: (s: string) => golden.texts.some((x) => x.text === s) };
}

describe("document renderer (6.5.0 Step 5)", () => {
  it("text: marks, alignment, lists and links; the first heading is the subject", async () => {
    const r = await render(
      content({
        body: [
          text(
            "t",
            { type: "heading", attrs: { level: 1 }, content: [t("Big title")] } as RichBlock,
            p(t("Wide", { type: "bold" })),
            p(t("Wide")),
            aligned("center", t("Middle")),
            aligned("right", t("End")),
            { type: "bulletList", content: [{ type: "listItem", content: [p(t("Bullet"))] }] },
            {
              type: "orderedList",
              attrs: { start: 3 },
              content: [{ type: "listItem", content: [p(t("Third"))] }],
            },
            p(t("Site", { type: "link", attrs: { href: "https://example.test" } })),
          ),
        ],
      }),
    );
    const bold = r.texts.filter((x) => x.text === "Wide");
    expect(bold).toHaveLength(2);
    const [b, n] = bold as [(typeof bold)[0], (typeof bold)[0]];
    expect(b.x1 - b.x0).toBeGreaterThan(n.x1 - n.x0);
    const mid = r.find("Middle");
    expect((mid.x0 + mid.x1) / 2).toBeCloseTo(A4.width / 2, 0);
    expect(r.find("End").x1).toBeCloseTo(RIGHT, 0);
    expect(r.find("•").x0).toBeCloseTo(MARGIN, 0);
    expect(r.find("Bullet").x0).toBeCloseTo(MARGIN + 14, 0);
    expect(r.find("3.Third").x0).toBeCloseTo(MARGIN, 0);

    const pdf = await getDocument({ data: new Uint8Array(r.pdf) }).promise;
    const links = await (await pdf.getPage(1)).getAnnotations();
    expect(links.map((a) => a.url)).toEqual(["https://example.test/"]);
    const { info } = (await pdf.getMetadata()) as { info: { Subject?: string } };
    expect(info.Subject).toBe("Big title");
  });

  it("columns side by side; details rows: one left out, an empty value a dash, middles aligned", async () => {
    const field = (label: string, name: string) => ({ label, value: [v(name)] });
    const row = (fields: { label: string; value: RichInline[] }[]) => ({
      heading: "",
      fields,
      valueSize: 10,
      spaceBelow: 2,
    });
    const r = await render(
      content({
        body: [
          section("columns", "cols", {
            gap: 5,
            columns: [
              { share: 3, content: doc(p(t("Leftcol"))) },
              { share: 1, content: doc(aligned("right", t("Rightcol"))) },
            ],
          }),
          section("details", "details", {
            rows: [
              row([field("Number", "a.one"), field("Date", "a.long"), field("Until", "a.three")]),
              row([field("Gone", "b.none"), field("Away", "b.none")]),
              row([field("Vat", "c.one"), field("Mail", "c.short"), field("Phone", "c.none")]),
            ],
          }),
        ],
      }),
      {
        vars: {
          "a.one": "Q-1",
          "a.long": "10 December 2026",
          "a.three": "X",
          "c.one": "PT1",
          "c.short": "z",
          "b.none": "",
          "c.none": "",
        },
      },
    );
    expect(r.find("Leftcol").y).toBeCloseTo(r.find("Rightcol").y, 1);
    expect(r.find("Leftcol").x0).toBeCloseTo(MARGIN, 0);
    expect(r.find("Rightcol").x1).toBeCloseTo(RIGHT, 0);

    expect(r.has("Gone")).toBe(false);
    expect(r.find("—").x1).toBeCloseTo(RIGHT, 0);
    // The middle fields start together, centred on the widest of them.
    expect(r.find("z").x0).toBeCloseTo(r.find("10December2026").x0, 1);
    expect(r.find("Mail").x0).toBeCloseTo(r.find("Date").x0, 1);
    const centre = (r.find("10December2026").x0 + r.find("10December2026").x1) / 2;
    expect(centre).toBeCloseTo(A4.width / 2, 0);
  });

  it("the logo in the header beside the window; the window's text cut at its bottom", async () => {
    const lines = Array.from({ length: 12 }, (_, i) => p(t(`Line${i + 1}`)));
    const r = await render(
      content({
        header: [
          section("image", "logo", { size: { by: "width", mm: 30 } }),
          { ...newSection("envelopeWindow", "window"), content: doc(...lines) },
        ],
        body: [text("after", p(t("Body")))],
      }),
      { layout: "euEnvelope", logo: { data: PNG, type: "png" } },
    );
    const w = ENVELOPE_WINDOWS.euEnvelope;
    expect(r.images).toEqual([{ page: 1, x: 56.69, y: 56.69, width: 85.04, height: 85.04 }]);
    expect(r.find("Line1").x0).toBeCloseTo(w.x * MM, 0);
    const shown = r.texts.filter((x) => x.text.startsWith("Line"));
    expect(shown.length).toBeGreaterThan(3);
    expect(shown.length).toBeLessThan(12);
    for (const x of shown) expect(x.y).toBeLessThan((w.y + w.height) * MM);
    // The body starts under the window and the header.
    expect(r.find("Body").y).toBeGreaterThan((w.y + w.height + 5) * MM);
    const box = r.boxes.find((b) => b.sectionId === "window");
    expect(box).toMatchObject({ page: 0, x: w.x * MM, y: w.y * MM });
    expect(box?.height).toBeLessThanOrEqual(w.height * MM);
  });

  it("tables: merged cells, the header again on each page, a row never split", async () => {
    const cell = (type: "tableCell" | "tableHeader", content: RichBlock[], colspan = 1) => ({
      type,
      attrs: { colspan, rowspan: 1, colwidth: null },
      content,
    });
    const rows = Array.from({ length: 30 }, (_, i) => ({
      type: "tableRow" as const,
      content: [
        cell("tableCell", [p(t(`r${i}a`), { type: "hardBreak" }, t(`r${i}b`))]),
        cell("tableCell", [p(t("x"))]),
      ],
    }));
    const r = await render(
      content({
        body: [
          text("table", {
            type: "table",
            content: [
              {
                type: "tableRow",
                content: [
                  cell("tableHeader", [p(t("HeadA"))]),
                  cell("tableHeader", [p(t("HeadB"))]),
                ],
              },
              {
                type: "tableRow",
                content: [cell("tableCell", [aligned("right", t("Merged"))], 2)],
              },
              ...rows,
            ],
          } as RichBlock),
        ],
      }),
    );
    expect(r.pages.length).toBe(2);
    expect(r.texts.filter((x) => x.text === "HeadA").map((x) => x.page)).toEqual([1, 2]);
    // Over both columns: it ends at the table's right edge, less the padding.
    expect(r.find("Merged").x1).toBeCloseTo(RIGHT - 4, 0);
    for (let i = 0; i < 30; i++) expect(r.find(`r${i}a`).page).toBe(r.find(`r${i}b`).page);
    const reported = r.boxes.filter((b) => b.sectionId === "table").map((b) => b.page);
    expect(reported).toEqual([0, 1]);
  });

  it("spacer, divider, page break and keep together", async () => {
    const many = (prefix: string, n: number) =>
      Array.from({ length: n }, (_, i) => p(t(`${prefix}${i}`)));
    const r = await render(
      content({
        body: [
          text("a", p(t("Above"))),
          section("spacer", "gap", { height: 20 }),
          text("b", p(t("Below"))),
          section("divider", "rule", { thickness: 2 }),
          section("pageBreak", "break"),
          text("c", p(t("Second"))),
          // Fills page 2 to a few lines from its foot.
          section("spacer", "fill", { height: 235 }),
          { ...text("kept", ...many("k", 6)), keepTogether: true },
          section("spacer", "fill2", { height: 215 }),
          text("split", ...many("s", 6)),
        ],
      }),
    );
    const lineHeight = r.find("Below").y - r.find("Above").y - 20 * MM;
    expect(lineHeight).toBeGreaterThan(10);
    expect(lineHeight).toBeLessThan(15);
    expect(r.boxes.find((b) => b.sectionId === "rule")).toMatchObject({ page: 0, height: 2 });
    expect(r.find("Second").page).toBe(2);
    // Kept together: on the next page as a whole; the other section goes over the break.
    expect(new Set(Array.from({ length: 6 }, (_, i) => r.find(`k${i}`).page))).toEqual(
      new Set([3]),
    );
    expect(new Set(Array.from({ length: 6 }, (_, i) => r.find(`s${i}`).page))).toEqual(
      new Set([3, 4]),
    );
  });

  it("a header on every page, the page numbers in the footer, a section hidden when empty", async () => {
    const r = await render(
      content({
        repeat: "every",
        header: [text("head", p(t("Letterhead")))],
        body: [
          text("one", p(t("One"))),
          { ...text("notes", p(v("quote.notes"))), hideWhenEmpty: true },
          section("pageBreak", "b1"),
          text("two", p(t("Two"))),
          section("pageBreak", "b2"),
          text("three", p(t("Three"))),
        ],
        footer: [
          text("foot", aligned("right", t("Page "), v("page.number"), t(" of "), v("page.count"))),
        ],
      }),
      { vars: { "quote.notes": "" } },
    );
    expect(r.pages.length).toBe(3);
    for (const n of [1, 2, 3]) {
      expect(r.texts.filter((x) => x.page === n).map((x) => x.text)).toContain("Letterhead");
      const foot = r.find(`Page${n}of3`);
      expect(foot).toMatchObject({ page: n });
      expect(foot.x1).toBeCloseTo(RIGHT, 0);
      expect(foot.y).toBeGreaterThan(A4.height - MARGIN);
    }
    // Under the header on every page, not only the first.
    expect(r.find("Two").y).toBeCloseTo(r.find("One").y, 1);
    const by = (id: string) => r.boxes.filter((b) => b.sectionId === id).map((b) => b.page);
    expect(by("head")).toEqual([0, 1, 2]);
    expect(by("foot")).toEqual([0, 1, 2]);
    expect(by("three")).toEqual([2]);
    expect(by("notes")).toEqual([]);
  });
});
