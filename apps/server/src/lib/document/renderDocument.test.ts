import {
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
    version: 2,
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

async function render(
  c: DocumentContent,
  over: Partial<DocumentInput> = {},
  warn: (message: string) => void = () => {},
) {
  const layout: DocumentLayout = over.layout ?? "blank";
  expect(documentContentProblems(layout, c)).toEqual([]);
  const out = await renderDocument(
    {
      format: "A4",
      layout,
      content: c,
      locale: "en",
      info: { title: "Test", name: "Test" },
      vars: {},
      image: () => null,
      lines: { header: [], rows: [] },
      totals: [],
      ...over,
    },
    warn,
  );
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
      {
        layout: "euEnvelope",
        image: (src) => (src === "companyLogo" ? { data: PNG, type: "png" } : null),
      },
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

describe("lines table, totals and tables over pages (6.5.0 Step 9)", () => {
  const words = (text: string): RichInline[] => [t(text)];
  const br: RichInline = { type: "hardBreak" };

  it("lines table: the template's columns, widths and alignment; the header on each page", async () => {
    const lines = newSection("linesTable", "lines");
    const r = await render(
      content({
        body: [
          {
            ...lines,
            columns: [
              {
                ...lines.columns[0],
                id: "a",
                width: { type: "fixed", mm: 40 },
                align: "left",
              } as (typeof lines.columns)[0],
              {
                id: "b",
                source: { type: "text", content: [] },
                header: "",
                width: { type: "auto" },
                align: "center",
                decimals: null,
              },
              {
                id: "c",
                source: { type: "value", key: "amount" },
                header: "",
                width: { type: "share", share: 1 },
                align: "right",
                decimals: null,
              },
            ],
            style: { ...lines.style, padding: 2, borders: "grid", stripe: "#eeeeee" },
          },
        ],
      }),
      {
        lines: {
          header: [words("Desc"), words("Ref"), words("Amt")],
          rows: Array.from({ length: 70 }, (_, i) => [
            [t(`d${i}`), br, t(`e${i}`)],
            words(`ref${i}`),
            words(`a${i}`),
          ]),
        },
      },
    );
    const pad = 2 * MM;
    expect(r.pages.length).toBeGreaterThan(1);
    expect(r.texts.filter((x) => x.text === "Desc").map((x) => x.page)).toEqual(
      r.pages.map((_, i) => i + 1),
    );
    expect(r.find("Desc").x0).toBeCloseTo(MARGIN + pad, 0);
    // The automatic column starts where the fixed one ends; the share takes the rest.
    expect(r.find("ref0").x0).toBeGreaterThan(MARGIN + 40 * MM + pad - 1);
    expect(r.find("ref0").x1).toBeLessThan(MARGIN + 40 * MM + 2 * pad + 40);
    expect(r.find("a0").x1).toBeCloseTo(RIGHT - pad, 0);
    // Centred in its column: the header and a cell share a centre.
    const centre = (x: { x0: number; x1: number }) => (x.x0 + x.x1) / 2;
    expect(centre(r.find("Ref"))).toBeCloseTo(centre(r.find("ref0")), 0);
    for (let i = 0; i < 70; i++) expect(r.find(`d${i}`).page).toBe(r.find(`e${i}`).page);
  });

  it("totals: the rows the type gave, the block where the template puts it, the total stressed", async () => {
    const totals = newSection("totals", "totals");
    const rows = [
      { label: "Net", value: "€1.00", bold: true, total: false },
      { label: "Grand", value: "€2.00", bold: true, total: true },
    ];
    const r = await render(
      content({
        body: [
          {
            ...totals,
            align: "left",
            width: 80,
            total: { fontSize: 19, rule: true, color: "#aa0000" },
          },
        ],
      }),
      { totals: rows },
    );
    expect(r.find("Net").x0).toBeCloseTo(MARGIN, 0);
    expect(r.find("€1.00").x1).toBeCloseTo(MARGIN + 80 * MM - 5, 0);
    const width = (x: { x0: number; x1: number }) => x.x1 - x.x0;
    expect(width(r.find("€2.00"))).toBeGreaterThan(width(r.find("€1.00")) * 1.6);
    expect(r.find("Grand").y - r.find("Net").y).toBeGreaterThan(9.5 + 7.5);

    const centred = await render(content({ body: [{ ...totals, align: "center", width: 80 }] }), {
      totals: rows,
    });
    expect(centred.find("Net").x0).toBeCloseTo((A4.width - 80 * MM) / 2, 0);
    const none = await render(content({ body: [totals] }), { totals: [] });
    expect(none.boxes.filter((b) => b.sectionId === "totals")).toEqual([]);
  });

  it("a table in text: rows a merged cell ties stay together over the page break", async () => {
    const cell = (content: RichBlock[], rowspan = 1) => ({
      type: "tableCell" as const,
      attrs: {
        colspan: 1,
        rowspan,
        colwidth: null,
        backgroundColor: "#f0f0f0",
        borders: ["bottom"],
      },
      content,
    });
    const rows = Array.from({ length: 40 }, (_, i) => ({
      type: "tableRow" as const,
      content:
        i % 2 === 0
          ? [cell([p(t(`m${i / 2}`))], 2), cell([p(t(`g${i / 2}a`), br, t("x"), br, t("y"))])]
          : [cell([p(t(`g${(i - 1) / 2}b`), br, t("x"), br, t("y"))])],
    }));
    const r = await render(
      content({ body: [text("table", { type: "table", content: rows } as RichBlock)] }),
    );
    expect(r.pages.length).toBeGreaterThan(1);
    for (let k = 0; k < 20; k++) {
      expect(r.find(`g${k}a`).page).toBe(r.find(`g${k}b`).page);
      expect(r.find(`m${k}`).page).toBe(r.find(`g${k}a`).page);
    }
  });

  it("a row taller than a page is cut at the body's end, and said so", async () => {
    const tall = Array.from({ length: 120 }, (_, i) => [t(`l${i}`), br]).flat();
    const warnings: string[] = [];
    const r = await render(
      content({
        body: [
          text("table", {
            type: "table",
            content: [
              {
                type: "tableRow",
                content: [
                  { type: "tableCell", attrs: { colspan: 1, rowspan: 1 }, content: [p(...tall)] },
                ],
              },
            ],
          } as RichBlock),
          text("after", p(t("After"))),
        ],
        footer: [text("foot", p(t("Foot")))],
      }),
      {},
      (m) => warnings.push(m),
    );
    expect(warnings).toEqual(["A table row taller than a page was cut at the page's end"]);
    expect(r.find("After").page).toBe(2);
  });
});

describe("layouts, placed sections and page rules (6.5.0 Step 10)", () => {
  const client = () => ({
    ...newSection("envelopeWindow", "window"),
    content: doc(p(t("Client"))),
  });

  it("each layout puts the window where its envelope shows it; Blank has none", async () => {
    for (const layout of ["euEnvelope", "usEnvelope"] as const) {
      const w = ENVELOPE_WINDOWS[layout];
      const r = await render(content({ header: [client()], body: [text("b", p(t("Body")))] }), {
        layout,
      });
      // Kept inside the margins: 20 mm here cuts the DL window's right side.
      const x = Math.max(w.x * MM, MARGIN);
      expect(r.window).toEqual({
        x,
        y: w.y * MM,
        width: Math.min(w.width * MM, RIGHT - x),
        height: w.height * MM,
      });
      expect(r.find("Client").x0).toBeCloseTo(Math.max(w.x * MM, MARGIN), 0);
      expect(r.find("Client").y).toBeGreaterThan(w.y * MM);
      expect(r.find("Client").y).toBeLessThan((w.y + w.height) * MM);
      expect(r.find("Body").y).toBeGreaterThan((w.y + w.height) * MM);
    }
    const blank = await render(
      content({ header: [text("client", p(t("Client")))], body: [text("b", p(t("Body")))] }),
    );
    expect(blank.window).toBeNull();
    // At the top of the page, not where a window would be.
    expect(blank.find("Client").y).toBeLessThan(MARGIN + 15);
    expect(blank.find("Client").x0).toBeCloseTo(MARGIN, 0);
  });

  it("a placed section is drawn where it was put, and the body flows under it", async () => {
    const stamp = {
      ...text("stamp", p(t("Stamp"))),
      place: { x: 120, y: 100, width: 60 },
    } as DocumentSection;
    const r = await render(
      content({
        header: [text("head", p(t("Head")))],
        body: [text("first", p(t("First"))), stamp, text("next", p(t("Next")))],
      }),
    );
    expect(r.find("Stamp").x0).toBeCloseTo(120 * MM, 0);
    expect(r.find("Stamp").y).toBeGreaterThan(100 * MM);
    expect(r.find("Stamp").y).toBeLessThan(100 * MM + 15);
    const box = r.boxes.find((b) => b.sectionId === "stamp");
    expect(box).toMatchObject({ page: 0, x: 120 * MM, y: 100 * MM, width: 60 * MM });
    // The body starts under the lowest placed box (and the header's gap), in its order.
    const bottom = (box?.y ?? 0) + (box?.height ?? 0);
    expect(r.find("First").y).toBeGreaterThan(bottom + 5 * MM);
    expect(r.find("Next").y).toBeGreaterThan(r.find("First").y);
    expect(r.find("Head").y).toBeLessThan(MARGIN + 15);
  });

  it("placed in the margin above the body: the body still starts at the margin", async () => {
    const r = await render(
      content({
        body: [
          { ...text("mark", p(t("Mark"))), place: { x: 5, y: 2, width: 40 } } as DocumentSection,
          text("b", p(t("Body"))),
        ],
      }),
    );
    expect(r.find("Mark").y).toBeLessThan(MARGIN);
    expect(r.find("Body").y).toBeGreaterThan(MARGIN);
    expect(r.find("Body").y).toBeLessThan(MARGIN + 15);
  });

  it("page numbers in the header and the footer over three pages, the first included", async () => {
    const numbers = (id: string) =>
      text(id, p(t(`${id} `), v("page.number"), t("/"), v("page.count")));
    const r = await render(
      content({
        repeat: "every",
        header: [numbers("head")],
        body: [
          text("one", p(t("One"))),
          section("pageBreak", "b1"),
          text("two", p(t("Two"))),
          section("pageBreak", "b2"),
          text("three", p(t("Three"))),
        ],
        footer: [numbers("foot")],
      }),
    );
    expect(r.pages.length).toBe(3);
    for (const n of [1, 2, 3]) {
      expect(r.find(`head${n}/3`).page).toBe(n);
      expect(r.find(`foot${n}/3`).page).toBe(n);
    }
  });

  it("an uploaded image by its source; a lines table without lines hidden when asked", async () => {
    const source = `image:${"ab".repeat(16)}.png`;
    const asked: string[] = [];
    const r = await render(
      content({
        body: [
          section("image", "pic", { source, size: { by: "width", mm: 20 } }),
          { ...newSection("linesTable", "lines"), hideWhenEmpty: true },
          text("after", p(t("After"))),
        ],
      }),
      {
        image: (src) => {
          asked.push(src);
          return src === source ? { data: PNG, type: "png" } : null;
        },
      },
    );
    expect(asked).toContain(source);
    expect(r.images).toHaveLength(1);
    expect(r.images[0]?.width).toBeCloseTo(20 * MM, 1);
    expect(r.boxes.filter((b) => b.sectionId === "lines")).toEqual([]);
    const shown = await render(
      content({ body: [newSection("linesTable", "lines"), text("after", p(t("After")))] }),
      { lines: { header: [[t("Desc")]], rows: [] } },
    );
    expect(shown.boxes.filter((b) => b.sectionId === "lines")).toHaveLength(1);
  });
});
