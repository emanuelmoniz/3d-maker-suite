import { describe, expect, it } from "vitest";
import { sectionsFromLegacy } from "../services/legacyTemplate.ts";
import { allVariablesEmpty, fillRichText } from "../services/richTextFill.ts";
import {
  applyLayout,
  type DocumentContent,
  type DocumentSection,
  documentContentProblems,
  documentContentSchema,
  type LinesColumn,
  layoutChange,
  newSection,
  upgradeDocumentContent,
} from "./documentSections.ts";
import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  type DocumentTemplate,
  defaultDocumentTemplate,
  documentTemplateFor,
  documentTemplateInputSchema,
  documentTemplatePatchSchema,
  documentTypeProblems,
  withBuiltInDocuments,
} from "./documentTemplates.ts";
import { DOCUMENT_TYPES, defaultLinesTable, defaultTotals } from "./documentTypes.ts";
import type { RichDoc, RichInline } from "./richText.ts";

const builtIn = BUILT_IN_DOCUMENT_TEMPLATES.en[0] as DocumentTemplate;
const sectionOf = (c: DocumentContent, id: string) =>
  [...c.header.sections, ...c.body.sections, ...c.footer.sections].find((s) => s.id === id) as
    | DocumentSection
    | undefined;
const txt = (text: string, marks?: object[]) => ({ type: "text", text, ...(marks && { marks }) });
const v = (name: string, fallback?: string): RichInline => ({
  type: "variable",
  attrs: { name, ...(fallback && { fallback }) },
});
const br: RichInline = { type: "hardBreak" };
const doc = (...content: object[]) => ({ type: "doc", content }) as RichDoc;
const p = (...content: object[]) => ({ type: "paragraph", content });

/** The 6.4 built-in quote template, as it was saved. */
const LEGACY_QUOTE = {
  title: "Quote",
  showLogo: true,
  logoSize: null,
  accent: "#111111",
  clientDetails: true,
  genericClient: "Final consumer",
  company:
    "**{{company.name}}**\n{{company.addressLine1}}\n{{company.addressLine2}}\n{{company.postalCode}} {{company.city}}\n{{company.country}}\nVAT: {{company.vat}}\n{{company.email}}\n{{company.phone}}\n{{company.website}}",
  client:
    "**{{client.name}}**\n{{client.addressLine1}}\n{{client.addressLine2}}\n{{client.postalCode}} {{client.city}}\n{{client.country}}",
  intro: "",
  footer: "This document is not an invoice.",
};

describe("document templates (6.4.0 Step 22a)", () => {
  const own: DocumentTemplate = { ...builtIn, id: "own", name: "Own", isDefault: true };

  it("bring a removed built-in back as shipped, the default when a type has none", () => {
    expect(withBuiltInDocuments([])).toEqual(BUILT_IN_DOCUMENT_TEMPLATES.en);
    expect(withBuiltInDocuments([own])).toEqual([own, { ...builtIn, isDefault: false }]);
    expect(defaultDocumentTemplate([own], "quote")).toBe(own);
    expect(defaultDocumentTemplate([{ ...own, isDefault: false }], "quote").id).toBe(builtIn.id);
  });

  it("documentTemplateFor: the one picked if it is still there, else the default", () => {
    const list = [builtIn, { ...own, isDefault: false }];
    expect(documentTemplateFor(list, "quote", "own").id).toBe("own");
    expect(documentTemplateFor(list, "quote", "gone").id).toBe(builtIn.id);
    expect(documentTemplateFor(list, "quote", null).id).toBe(builtIn.id);
  });

  it("input: the server gives the id and the default; a bad colour or content off its layout is refused", () => {
    const { id: _, isDefault: __, ...input } = builtIn;
    expect(documentTemplateInputSchema.parse(builtIn)).toEqual(input);
    const page = (over: object) => ({
      ...input,
      content: { ...input.content, page: { ...input.content.page, ...over } },
    });
    expect(documentTemplateInputSchema.safeParse(page({ accent: "red" })).success).toBe(false);
    // Null is allowed: the template uses the default accent color (6.7.0 Step 3c).
    expect(documentTemplateInputSchema.safeParse(page({ accent: null })).success).toBe(true);
    // A blank page has no envelope window; the built-in has one.
    expect(documentTemplateInputSchema.safeParse({ ...input, layout: "blank" }).success).toBe(
      false,
    );
    expect(documentTemplateInputSchema.safeParse({ ...input, layout: "usEnvelope" }).success).toBe(
      true,
    );
  });

  it("patch (6.5.0 Step 2): fills in nothing it wasn't sent, refuses the id, the default and old fields", () => {
    expect(documentTemplatePatchSchema.parse({ name: "Mine" })).toEqual({ name: "Mine" });
    expect(documentTemplatePatchSchema.safeParse({ isDefault: true }).success).toBe(false);
    expect(documentTemplatePatchSchema.safeParse({ id: "x" }).success).toBe(false);
    expect(documentTemplatePatchSchema.safeParse({ title: "Offer" }).success).toBe(false);
  });
});

describe("templates built from sections (6.5.0 Step 5)", () => {
  it("the built-in quote is the 6.4 built-in, converted", () => {
    expect(sectionsFromLegacy(LEGACY_QUOTE, "brandingLeft")).toEqual(builtIn.content);
    expect(documentContentProblems(builtIn.layout, builtIn.content)).toEqual([]);
  });

  it("converts each 6.4 field into its section", () => {
    const c = sectionsFromLegacy(
      {
        ...LEGACY_QUOTE,
        title: "Offer {{quote.number}}",
        showLogo: true,
        logoSize: { by: "height", mm: 15 },
        accent: "#aa3300",
        clientDetails: false,
        genericClient: "Walk-in",
        company: "**{{company.name}}**",
        client: "Attn: {{client.name}}",
        intro: "Dear *{{client.name}}*,",
        footer: "[site](https://example.com)",
      },
      "brandingRight",
    );
    expect(documentContentSchema.safeParse(c).success).toBe(true);
    expect(documentContentProblems("usEnvelope", c)).toEqual([]);
    expect(c.page.accent).toBe("#aa3300");
    expect(c.options.genericClient).toBe("Walk-in");
    expect(sectionOf(c, "logo")).toMatchObject({ size: { by: "height", mm: 15 }, align: "right" });
    const ink = { type: "textStyle", attrs: { color: "#111111" } };
    // Branding on the right: the company block ends on the right margin.
    expect(sectionOf(c, "company")).toMatchObject({
      content: doc({
        type: "paragraph",
        attrs: { textAlign: "right" },
        content: [{ ...v("company.name"), marks: [{ type: "bold" }, ink] }],
      }),
    });
    expect(sectionOf(c, "window")).toMatchObject({
      type: "envelopeWindow",
      content: doc(p(txt("Attn: "), v("client.name"))),
    });
    expect(sectionOf(c, "title")).toMatchObject({
      content: doc({
        type: "heading",
        attrs: { level: 1 },
        content: [txt("Offer "), v("quote.number")],
      }),
    });
    expect(sectionOf(c, "intro")).toMatchObject({
      content: doc(p(txt("Dear "), { ...v("client.name"), marks: [{ type: "italic" }] }, txt(","))),
    });
    expect(sectionOf(c, "footer")).toMatchObject({
      columns: [
        {
          content: doc(
            p(txt("site", [{ type: "link", attrs: { href: "https://example.com" } }, ink])),
          ),
        },
        expect.anything(),
      ],
    });
    // Without the client's details, the details have one row.
    const details = sectionOf(c, "details");
    expect(details?.type === "details" && details.rows.map((r) => r.heading)).toEqual([""]);
  });

  it("leaves the logo out when 6.4 did, and fills in what an old template lacked", () => {
    const c = sectionsFromLegacy({ showLogo: false }, undefined);
    expect(sectionOf(c, "logo")).toBeUndefined();
    expect(sectionOf(c, "window")).toBeDefined();
    expect(c.options.genericClient).toBe("Final consumer");
    expect(sectionOf(c, "title")).toMatchObject({
      content: doc({ type: "heading", attrs: { level: 1 }, content: [txt("Quote")] }),
    });
  });

  it("refuses content off its layout: windows, body-only sections, twice the same id", () => {
    const c = builtIn.content;
    expect(documentContentProblems("blank", c)).toEqual(["A blank layout has no envelope window"]);
    const window = sectionOf(c, "window") as DocumentSection;
    const moved: DocumentContent = {
      ...c,
      header: { ...c.header, sections: c.header.sections.filter((s) => s !== window) },
      footer: {
        ...c.footer,
        sections: [...c.footer.sections, window, newSection("totals", "rule")],
      },
    };
    expect(documentContentProblems("euEnvelope", moved)).toEqual([
      "The envelope window goes in the header",
      "Section id rule is used twice",
      "A totals section goes in the body",
      "At most one totals section",
    ]);
  });

  it("applyLayout keeps the window between envelopes, turns it into text on a blank page, adds one back", () => {
    const c = builtIn.content;
    expect(applyLayout(c, "usEnvelope")).toBe(c);
    const blank = applyLayout(c, "blank");
    expect(documentContentProblems("blank", blank)).toEqual([]);
    const text = blank.header.sections[0];
    expect(text).toMatchObject({ id: "window", type: "text" });
    expect(text?.type === "text" && text.content).toEqual(
      (sectionOf(c, "window") as { content: RichDoc }).content,
    );
    const back = applyLayout(blank, "euEnvelope");
    expect(documentContentProblems("euEnvelope", back)).toEqual([]);
    expect(back.header.sections.at(-1)).toMatchObject({ id: "window-2", type: "envelopeWindow" });
  });
});

describe("the lines table and totals (6.5.0 Step 9)", () => {
  const lines = sectionOf(builtIn.content, "lines");
  const totals = sectionOf(builtIn.content, "totals");
  const withSection = (s: DocumentSection) => ({
    ...builtIn.content,
    body: {
      sections: builtIn.content.body.sections.map((x) => (x.id === s.id ? s : x)),
    },
  });

  it("the built-in shows the 6.4 columns and totals rows, in its look", () => {
    expect(lines).toMatchObject(defaultLinesTable("quote"));
    expect(lines?.type === "linesTable" && lines.columns.map((c) => c.source)).toEqual(
      DOCUMENT_TYPES.quote.tables.lines.defaultColumns.map((key) => ({ type: "value", key })),
    );
    expect(lines?.type === "linesTable" && lines.columns.map((c) => c.width.type)).toEqual([
      "share",
      "fixed",
      "fixed",
      "fixed",
      "fixed",
    ]);
    expect(totals).toMatchObject(defaultTotals("quote"));
    expect(newSection("linesTable", "x")).toMatchObject(defaultLinesTable("quote"));
  });

  it("checks columns and rows: a value the type has, each totals row once", () => {
    if (lines?.type !== "linesTable" || totals?.type !== "totals") throw new Error("built-in");
    const column = lines.columns[0] as (typeof lines.columns)[0];
    const bad = (s: DocumentSection) => documentTypeProblems("quote", withSection(s));
    expect(documentTypeProblems("quote", builtIn.content)).toEqual([]);
    expect(
      bad({ ...lines, columns: [{ ...column, source: { type: "value", key: "nope" } }] }),
    ).toEqual(["A quote line has no value nope"]);
    expect(bad({ ...totals, rows: totals.rows.slice(1) })).toHaveLength(1);
    expect(
      documentTemplateInputSchema.safeParse({
        ...builtIn,
        content: withSection({ ...lines, columns: [] }),
      }).success,
    ).toBe(false);
    const text: LinesColumn = {
      ...column,
      id: "t",
      source: { type: "text", content: [v("line.grams")] },
    };
    expect(
      documentTemplateInputSchema.safeParse({
        ...builtIn,
        content: withSection({ ...lines, columns: [column, text] }),
      }).success,
    ).toBe(true);
    expect(
      documentContentSchema.safeParse(
        withSection({ ...lines, columns: [column, { ...text, id: column.id }] }),
      ).success,
    ).toBe(false);
    expect(
      documentContentSchema.safeParse(
        withSection({
          ...totals,
          rows: [...totals.rows, totals.rows[0] as (typeof totals.rows)[0]],
        }),
      ).success,
    ).toBe(false);
  });

  it("upgradeDocumentContent: version 1 gets the settings that draw it as before", () => {
    const bare = (s: DocumentSection) => {
      const { id, type, spaceAbove, spaceBelow, keepTogether, hideWhenEmpty } = s;
      return s.type === "linesTable" || s.type === "totals"
        ? { id, type, spaceAbove, spaceBelow, keepTogether, hideWhenEmpty }
        : s;
    };
    const v1 = {
      ...builtIn.content,
      version: 1 as const,
      body: { sections: builtIn.content.body.sections.map(bare) },
    };
    const up = upgradeDocumentContent(v1, "quote");
    expect(up).toEqual(builtIn.content);
    expect(documentContentSchema.safeParse(up).success).toBe(true);
  });
});

describe("layouts, placed sections and images (6.5.0 Step 10)", () => {
  const blank = applyLayout(builtIn.content, "blank");
  const placed = (zone: "header" | "body" | "footer"): DocumentContent => ({
    ...blank,
    [zone]: {
      ...blank[zone],
      sections: [
        ...blank[zone].sections,
        { ...newSection("text", "pinned"), place: { x: 120, y: 30, width: 70 } },
      ],
    },
  });

  it("a section is placed in the header or the body, never in the footer, which every page has", () => {
    expect(documentContentProblems("blank", placed("header"))).toEqual([]);
    expect(documentContentProblems("blank", placed("body"))).toEqual([]);
    expect(documentContentProblems("blank", placed("footer"))).toEqual([
      "A placed section is in the header or the body",
    ]);
    // A place out of range, or on a section that can't have one, isn't kept.
    const bad = documentContentSchema.safeParse({
      ...placed("body"),
      body: {
        sections: [{ ...newSection("text", "t"), place: { x: -1, y: 0, width: 50 } }],
      },
    });
    expect(bad.success).toBe(false);
    const lines = documentContentSchema.parse({
      ...blank,
      body: { sections: [{ ...newSection("linesTable", "l"), place: { x: 1, y: 1, width: 50 } }] },
    });
    expect(lines.body.sections[0]).not.toHaveProperty("place");
  });

  it("layoutChange says what applyLayout does to the window", () => {
    const c = builtIn.content;
    expect(layoutChange(c, "euEnvelope", "euEnvelope")).toBeNull();
    expect(layoutChange(c, "euEnvelope", "usEnvelope")).toBe("windowMoves");
    expect(layoutChange(c, "euEnvelope", "blank")).toBe("windowToText");
    expect(layoutChange(blank, "blank", "usEnvelope")).toBe("windowAdded");
    const empty = applyLayout(blank, "euEnvelope");
    expect(layoutChange(empty, "euEnvelope", "blank")).toBe("windowRemoved");
    expect(applyLayout(empty, "blank").header.sections).toEqual(blank.header.sections);
  });

  it("an image is the company logo or an uploaded image, by its file's name", () => {
    const image = (source: string) => ({ ...newSection("image", "i"), source });
    const parse = (source: string) =>
      documentContentSchema.safeParse({ ...blank, body: { sections: [image(source)] } }).success;
    expect(parse("companyLogo")).toBe(true);
    expect(parse(`image:${"a1".repeat(16)}.png`)).toBe(true);
    expect(parse(`image:${"a1".repeat(16)}.svg`)).toBe(true);
    for (const bad of [
      "image:../../secrets.png",
      `image:${"a1".repeat(16)}.webp`,
      "https://example.test/x.png",
      `image:${"A1".repeat(16)}.png`,
    ])
      expect(parse(bad)).toBe(false);
    const rich = (src: string) =>
      documentContentSchema.safeParse({
        ...blank,
        body: {
          sections: [
            { ...newSection("text", "t"), content: doc({ type: "image", attrs: { src } }) },
          ],
        },
      }).success;
    expect(rich(`image:${"0f".repeat(16)}.jpg`)).toBe(true);
    expect(rich("/etc/passwd")).toBe(false);
  });
});

describe("fillRichText (6.5.0 Step 5)", () => {
  const vars = {
    "company.name": "Acme",
    "company.vat": "",
    "client.address": "\n Rua 1\n\n 1000 Lisboa \n",
    "client.email": "",
    "company.website": "https://acme.io",
    "bad.link": "javascript:alert(1)",
  };

  it("leaves out a line whose variables are all empty, and a paragraph left with none", () => {
    const { doc: d } = fillRichText(
      doc(
        p(v("company.name", undefined), br, txt("VAT: "), v("company.vat"), br, txt("end")),
        p(v("client.email")),
      ),
      vars,
    );
    expect(d).toEqual(doc(p(txt("Acme"), br, txt("end"))));
  });

  it("gives a value of several lines as lines, a blank one kept inside it, and a fallback for an empty one", () => {
    const { doc: d } = fillRichText(
      doc(
        p({ ...v("client.address"), marks: [{ type: "bold" }] }),
        p(txt("Email: "), v("client.email", "—")),
      ),
      vars,
    );
    expect(d).toEqual(
      doc(
        p(txt("Rua 1", [{ type: "bold" }]), br, br, txt("1000 Lisboa", [{ type: "bold" }])),
        p(txt("Email: "), txt("—")),
      ),
    );
  });

  it("keeps an unknown name as written and reports it", () => {
    const r = fillRichText(doc(p(txt("Hi "), v("nope.name"))), vars);
    expect(r.doc).toEqual(doc(p(txt("Hi "), txt("{{nope.name}}"))));
    expect(r.unknown).toEqual(["nope.name"]);
  });

  it("fills links' variables, dropping a link that isn't safe once filled", () => {
    const link = (href: string) => [{ type: "link", attrs: { href } }];
    const { doc: d } = fillRichText(
      doc(p(txt("site", link("{{company.website}}")), txt(" bad", link("{{bad.link}}")))),
      vars,
    );
    expect(d).toEqual(
      doc(p(txt("site", link("https://acme.io")), { type: "text", text: " bad", marks: [] })),
    );
  });

  it("fills a variable written as text and linked, with or without the scheme, and never cuts a value again", () => {
    const link = (href: string) => [{ type: "link", attrs: { href } }];
    const filled = (website: string) =>
      fillRichText(doc(p(txt("{{company.website}}", link("{{company.website}}")))), {
        ...vars,
        "company.website": website,
      }).doc;
    expect(filled("https://acme.io")).toEqual(
      doc(p(txt("https://acme.io", link("https://acme.io")))),
    );
    expect(filled("www.acme.io")).toEqual(doc(p(txt("www.acme.io", link("https://www.acme.io")))));
    // A value holding a variable stays as written.
    expect(
      fillRichText(doc(p(v("company.name"))), {
        ...vars,
        "company.name": "VAT {{company.vat}}",
      }).doc,
    ).toEqual(doc(p(txt("VAT {{company.vat}}"))));
  });

  it("shows an email or phone link as the address or the number, not its scheme", () => {
    const link = (href: string) => [{ type: "link", attrs: { href } }];
    // Saved before 6.6.0 Step 29: `mailto:` text and the chip, both linked — the value alone.
    expect(
      fillRichText(
        doc(
          p(txt("mailto:", link("mailto:{{company.email}}")), {
            type: "variable",
            attrs: { name: "company.email" },
            marks: link("mailto:{{company.email}}"),
          }),
        ),
        { "company.email": "info@acme.test" },
      ).doc,
    ).toEqual(doc(p(txt("info@acme.test", link("mailto:info@acme.test")))));
    // Typed with no variable: `fillMarks` leaves its address as it is, the text loses the scheme.
    expect(fillRichText(doc(p(txt("tel:+351 1", link("tel:+351 1")))), {}).doc).toEqual(
      doc(p(txt("+351 1", link("tel:+351 1")))),
    );
    // Other text is left alone.
    expect(fillRichText(doc(p(txt("Write to us", link("mailto:info@acme.test")))), {}).doc).toEqual(
      doc(p(txt("Write to us", link("mailto:info@acme.test")))),
    );
    expect(fillRichText(doc(p(txt("mailto:x", link("https://a.io")))), {}).doc).toEqual(
      doc(p(txt("mailto:x", link("https://a.io")))),
    );
  });

  it("drops list items and lists left empty, keeps a table's empty cells", () => {
    const li = (...content: object[]) => ({ type: "listItem", content });
    const cell = (...content: object[]) => ({ type: "tableCell", content });
    const { doc: d } = fillRichText(
      doc(
        { type: "bulletList", content: [li(p(v("client.email")))] },
        { type: "table", content: [{ type: "tableRow", content: [cell(p(v("company.vat")))] }] },
      ),
      vars,
    );
    expect(d).toEqual(
      doc({
        type: "table",
        content: [{ type: "tableRow", content: [cell({ type: "paragraph" })] }],
      }),
    );
  });

  it("allVariablesEmpty: what hides a section that asks for it", () => {
    expect(allVariablesEmpty(doc(p(txt("Notes")), p(v("client.email"))), vars)).toBe(true);
    expect(allVariablesEmpty(doc(p(txt("Notes"))), vars)).toBe(false);
    expect(allVariablesEmpty(doc(p(v("company.name"))), vars)).toBe(false);
  });
});
