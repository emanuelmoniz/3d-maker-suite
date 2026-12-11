import { describe, expect, it } from "vitest";
import {
  DOCUMENT_LAYOUTS,
  type DocumentContent,
  type DocumentZone,
  documentContentProblems,
} from "../schemas/documentSections.ts";
import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  type DocumentTemplate,
  documentTemplateSchema,
} from "../schemas/documentTemplates.ts";
import type { DocumentSectionType } from "../schemas/documentTypes.ts";
import {
  addableSections,
  addSection,
  canDuplicate,
  canPlace,
  canRemove,
  duplicateSection,
  emptyDocumentContent,
  findSection,
  layoutWarnings,
  moveSection,
  moveToZone,
  removeSection,
  zonesFor,
} from "./templateEditing.ts";

const builtIn = BUILT_IN_DOCUMENT_TEMPLATES.en[0] as DocumentTemplate;
const ids = (content: DocumentContent, zone: DocumentZone) =>
  content[zone].sections.map((s) => s.id);
const types = (content: DocumentContent, zone: DocumentZone) =>
  content[zone].sections.map((s) => s.type);
const inZone = (content: DocumentContent, zone: DocumentZone, type: DocumentSectionType) => {
  const found = content[zone].sections.find((s) => s.type === type);
  if (!found) throw new Error(`No ${type} in the ${zone}`);
  return found;
};

describe("template editing", () => {
  it("puts each section type in the zones it may be in", () => {
    expect(zonesFor("envelopeWindow")).toEqual(["header"]);
    expect(zonesFor("linesTable")).toEqual(["body"]);
    expect(zonesFor("totals")).toEqual(["body"]);
    expect(zonesFor("pageBreak")).toEqual(["body"]);
    expect(zonesFor("text")).toEqual(["header", "body", "footer"]);
  });

  it("offers only the sections the zone and the type allow", () => {
    const content = builtIn.content;
    for (const zone of ["header", "body", "footer"] as const)
      expect(addableSections("quote", zone, content)).not.toContain("envelopeWindow");
    for (const zone of ["header", "footer"] as const) {
      const offered = addableSections("quote", zone, content);
      expect(offered).toContain("text");
      expect(offered).not.toContain("linesTable");
      expect(offered).not.toContain("totals");
      expect(offered).not.toContain("pageBreak");
    }
    const body = addableSections("quote", "body", content);
    expect(body).toContain("pageBreak");
    expect(body).toContain("text");
    expect(body).not.toContain("linesTable");
    expect(body).not.toContain("totals");

    const withoutTotals = removeSection(content, inZone(content, "body", "totals").id);
    expect(types(withoutTotals, "body")).not.toContain("totals");
    expect(addableSections("quote", "body", withoutTotals)).toContain("totals");
  });

  it("adds a new section at the end or after another one", () => {
    const before = ids(builtIn.content, "body");
    const added = addSection(builtIn.content, "body", "text");
    expect(before).not.toContain(added.id);
    expect(ids(added.content, "body")).toEqual([...before, added.id]);

    const first = inZone(builtIn.content, "body", "linesTable");
    const inserted = addSection(builtIn.content, "body", "text", first.id);
    const at = ids(builtIn.content, "body").indexOf(first.id);
    expect(ids(inserted.content, "body").slice(at, at + 2)).toEqual([first.id, inserted.id]);

    const second = addSection(added.content, "body", "text");
    expect(second.id).not.toBe(added.id);
    expect(documentContentProblems(builtIn.layout, second.content)).toEqual([]);
  });

  it("duplicates a section as a deep copy under it", () => {
    const text = inZone(builtIn.content, "header", "text");
    const result = duplicateSection(builtIn.content, text.id);
    if (!result) throw new Error("not duplicated");
    expect(result.id).not.toBe(text.id);
    const headerIds = ids(result.content, "header");
    expect(headerIds.indexOf(result.id)).toBe(headerIds.indexOf(text.id) + 1);

    const copy = findSection(result.content, result.id)?.section;
    expect(copy).toEqual({ ...text, id: result.id });
    if (copy?.type !== "text" || text.type !== "text") throw new Error("not text");
    copy.content.content.push({ type: "paragraph", content: [] });
    expect(copy.content.content.length).toBe(text.content.content.length + 1);

    const lines = inZone(builtIn.content, "body", "linesTable");
    expect(duplicateSection(builtIn.content, lines.id)).toBeNull();
    expect(canDuplicate(inZone(builtIn.content, "header", "envelopeWindow"))).toBe(false);
    expect(canDuplicate(lines)).toBe(false);
    expect(canDuplicate(inZone(builtIn.content, "body", "totals"))).toBe(false);
    expect(canDuplicate(text)).toBe(true);
    expect(documentContentProblems(builtIn.layout, result.content)).toEqual([]);
  });

  it("removes sections but never the envelope window", () => {
    const text = inZone(builtIn.content, "header", "text");
    const removed = removeSection(builtIn.content, text.id);
    expect(ids(removed, "header")).toEqual(
      ids(builtIn.content, "header").filter((id) => id !== text.id),
    );
    const window = inZone(builtIn.content, "header", "envelopeWindow");
    expect(removeSection(builtIn.content, window.id)).toBe(builtIn.content);
    expect(canRemove(window)).toBe(false);
    expect(canRemove(text)).toBe(true);
  });

  it("moves a section within its zone and clamps the target", () => {
    const content = addSection(builtIn.content, "body", "text").content;
    const [first = "", ...others] = ids(content, "body");

    const moved = moveSection(content, first, 2);
    expect(ids(moved, "body").indexOf(first)).toBe(2);
    expect(ids(moved, "body").filter((id) => id !== first)).toEqual(others);

    expect(ids(moveSection(moved, first, -5), "body")).toEqual([first, ...others]);
    expect(ids(moveSection(content, first, 999), "body")).toEqual([...others, first]);
    expect(moveSection(moved, first, 2)).toBe(moved);
    expect(moveSection(content, "no-such-section", 0)).toBe(content);
  });

  it("moves a section between zones, where it can be", () => {
    const text = inZone(builtIn.content, "header", "text");
    const moved = moveToZone(builtIn.content, text.id, "footer");
    expect(ids(moved, "header")).not.toContain(text.id);
    expect(ids(moved, "footer")).toEqual([...ids(builtIn.content, "footer"), text.id]);
    expect(findSection(moved, text.id)?.zone).toBe("footer");

    const lines = inZone(builtIn.content, "body", "linesTable");
    expect(moveToZone(builtIn.content, lines.id, "header")).toBe(builtIn.content);
    expect(moveToZone(builtIn.content, text.id, "header")).toBe(builtIn.content);
    expect(moveToZone(builtIn.content, "no-such-section", "footer")).toBe(builtIn.content);
  });

  it.each(DOCUMENT_LAYOUTS)("starts an empty %s template with only what it needs", (layout) => {
    const content = emptyDocumentContent("quote", layout);
    expect(types(content, "body")).toEqual(["linesTable", "totals"]);
    expect(types(content, "header")).toEqual(layout === "blank" ? [] : ["envelopeWindow"]);
    expect(content.footer.sections).toEqual([]);
    expect(content.page).toEqual(builtIn.content.page);
    const template = {
      id: "t",
      name: "T",
      type: "quote",
      isDefault: false,
      format: "A4",
      layout,
      content,
    };
    expect(documentTemplateSchema.safeParse(template).success).toBe(true);
  });

  it("never changes the content it is given", () => {
    const before = structuredClone(builtIn.content);
    const text = inZone(builtIn.content, "header", "text");
    addSection(builtIn.content, "body", "text");
    duplicateSection(builtIn.content, text.id);
    removeSection(builtIn.content, text.id);
    moveSection(builtIn.content, text.id, 0);
    moveToZone(builtIn.content, text.id, "body");
    expect(builtIn.content).toEqual(before);
  });
});

describe("placed sections and the first page's warnings (6.5.0 Step 10)", () => {
  it("only sections that draw something of their own are placed, and never in the footer", () => {
    const c = builtIn.content;
    const text = inZone(c, "body", "text");
    expect(canPlace(text, "body")).toBe(true);
    expect(canPlace(text, "header")).toBe(true);
    expect(canPlace(text, "footer")).toBe(false);
    expect(canPlace(inZone(c, "body", "linesTable"), "body")).toBe(false);
    expect(canPlace(inZone(c, "header", "envelopeWindow"), "header")).toBe(false);
  });

  it("moving a placed section to the footer makes it flow", () => {
    const c = builtIn.content;
    const text = inZone(c, "body", "text");
    const placed: DocumentContent = {
      ...c,
      body: {
        sections: c.body.sections.map((s) =>
          s.id === text.id ? { ...s, place: { x: 10, y: 10, width: 50 } } : s,
        ),
      },
    };
    const header = moveToZone(placed, text.id, "header");
    expect(findSection(header, text.id)?.section).toHaveProperty("place");
    const footer = moveToZone(placed, text.id, "footer");
    expect(findSection(footer, text.id)?.section).not.toHaveProperty("place");
    expect(documentContentProblems(builtIn.layout, footer)).toEqual([]);
  });

  it("layoutWarnings: overlaps, the window covered, past the edge; the first page only, each once", () => {
    const page = { width: 595, height: 842 };
    const box = (
      sectionId: string,
      x: number,
      y: number,
      width: number,
      height: number,
      p = 0,
    ) => ({
      sectionId,
      page: p,
      x,
      y,
      width,
      height,
    });
    const window = { x: 300, y: 140, width: 240, height: 110 };
    const boxes = [
      box("window", 300, 140, 240, 60),
      box("logo", 50, 50, 100, 40),
      box("stamp", 120, 70, 80, 40),
      box("note", 280, 200, 100, 20),
      box("edge", 500, 800, 120, 60),
      // Touching edges and later pages don't count.
      box("below", 50, 90, 60, 20),
      box("later", 120, 70, 80, 40, 1),
      box("later2", 50, 50, 100, 40, 1),
    ];
    expect(layoutWarnings(boxes, page, window, "window")).toEqual([
      { kind: "overlap", sections: ["logo", "stamp"] },
      { kind: "window", section: "note" },
      { kind: "offPage", section: "edge" },
    ]);
    // Over the window's section too: said once, as the window.
    expect(
      layoutWarnings(
        [box("window", 300, 140, 240, 60), box("note", 280, 150, 100, 20)],
        page,
        window,
        "window",
      ),
    ).toEqual([{ kind: "window", section: "note" }]);
    // Blank: no window to cover.
    expect(layoutWarnings([box("note", 280, 200, 100, 20)], page, null, null)).toEqual([]);
  });
});
