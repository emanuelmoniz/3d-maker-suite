import {
  applyLayout,
  BODY_ONLY_SECTIONS,
  DOCUMENT_ZONES,
  type DocumentContent,
  type DocumentLayout,
  type DocumentSection,
  type DocumentZone,
  freeSectionId,
  newSection,
  PLACEABLE_SECTIONS,
} from "../schemas/documentSections.ts";
import { BUILT_IN_DOCUMENT_TEMPLATES } from "../schemas/documentTemplates.ts";
import {
  DOCUMENT_TYPES,
  type DocumentSectionType,
  type DocumentTemplateType,
} from "../schemas/documentTypes.ts";
import type { DocumentRect, DocumentSectionBox } from "../schemas/quoteDocument.ts";

/**
 * What the template editor (6.5.0 Step 8) does to a template's sections: add, duplicate, remove,
 * order and move them between zones, always leaving content that `documentContentProblems` accepts.
 * Sections are found by id, which is unique in a template.
 */

/** Only one of these per template: the editor offers no second one and no copy. */
const SINGLE: readonly DocumentSectionType[] = ["envelopeWindow", "linesTable", "totals"];

export interface SectionPlace {
  zone: DocumentZone;
  index: number;
  section: DocumentSection;
}

export function findSection(content: DocumentContent, id: string): SectionPlace | null {
  for (const zone of DOCUMENT_ZONES) {
    const index = content[zone].sections.findIndex((s) => s.id === id);
    const section = content[zone].sections[index];
    if (section) return { zone, index, section };
  }
  return null;
}

/** The zones a section can be in: the window in the header, the flowing ones in the body. */
export function zonesFor(type: DocumentSectionType): readonly DocumentZone[] {
  if (type === "envelopeWindow") return ["header"];
  if (BODY_ONLY_SECTIONS.includes(type)) return ["body"];
  return DOCUMENT_ZONES;
}

/**
 * The section types the editor's **Add section** menu offers in `zone`: what the template's type
 * takes, that the zone holds, never the window (the layout owns it), and a lines table or totals
 * only while the template has none.
 */
export function addableSections(
  type: DocumentTemplateType,
  zone: DocumentZone,
  content: DocumentContent,
): DocumentSectionType[] {
  const present = new Set(DOCUMENT_ZONES.flatMap((z) => content[z].sections.map((s) => s.type)));
  return DOCUMENT_TYPES[type].sections.filter(
    (t) =>
      t !== "envelopeWindow" &&
      zonesFor(t).includes(zone) &&
      !(SINGLE.includes(t) && present.has(t)),
  );
}

export const canDuplicate = (s: DocumentSection) => !SINGLE.includes(s.type);
/** The window stays while the layout has one; the layout decides it (Step 10). */
export const canRemove = (s: DocumentSection) => s.type !== "envelopeWindow";

const withZone = (
  content: DocumentContent,
  zone: DocumentZone,
  sections: DocumentSection[],
): DocumentContent => ({ ...content, [zone]: { ...content[zone], sections } });

/** A new empty section of `type` in `zone`, after the section `after` if it is there, else last. */
export function addSection(
  content: DocumentContent,
  zone: DocumentZone,
  type: DocumentSectionType,
  after?: string,
): { content: DocumentContent; id: string } {
  const id = freeSectionId(content, type);
  const list = [...content[zone].sections];
  const at = after ? list.findIndex((s) => s.id === after) : -1;
  list.splice(at >= 0 ? at + 1 : list.length, 0, newSection(type, id));
  return { content: withZone(content, zone, list), id };
}

/** A copy of the section, under it, with a new id; null for one the template has only once. */
export function duplicateSection(
  content: DocumentContent,
  id: string,
): { content: DocumentContent; id: string } | null {
  const place = findSection(content, id);
  if (!place || !canDuplicate(place.section)) return null;
  const copyId = freeSectionId(content, place.section.type);
  const list = [...content[place.zone].sections];
  list.splice(place.index + 1, 0, { ...structuredClone(place.section), id: copyId });
  return { content: withZone(content, place.zone, list), id: copyId };
}

export function removeSection(content: DocumentContent, id: string): DocumentContent {
  const place = findSection(content, id);
  if (!place || !canRemove(place.section)) return content;
  return withZone(
    content,
    place.zone,
    content[place.zone].sections.filter((s) => s.id !== id),
  );
}

/** The section moved to `to` in its zone (clamped to the zone). */
export function moveSection(content: DocumentContent, id: string, to: number): DocumentContent {
  const place = findSection(content, id);
  if (!place) return content;
  const list = [...content[place.zone].sections];
  const target = Math.max(0, Math.min(list.length - 1, to));
  if (target === place.index) return content;
  list.splice(place.index, 1);
  list.splice(target, 0, place.section);
  return withZone(content, place.zone, list);
}

/**
 * The section moved to the end of another zone, if it can be there. In the footer, which is on
 * every page, a placed section flows again (6.5.0 Step 10).
 */
export function moveToZone(
  content: DocumentContent,
  id: string,
  zone: DocumentZone,
): DocumentContent {
  const place = findSection(content, id);
  if (!place || place.zone === zone || !zonesFor(place.section.type).includes(zone)) return content;
  const moved = withZone(
    content,
    place.zone,
    content[place.zone].sections.filter((s) => s.id !== id),
  );
  let section = place.section;
  if (zone === "footer" && "place" in section && section.place) {
    const { place: _, ...flowing } = section;
    section = flowing as DocumentSection;
  }
  return withZone(moved, zone, [...moved[zone].sections, section]);
}

/** Whether `s` can be placed where it is (6.5.0 Step 10): its type draws something, not in the footer. */
export const canPlace = (s: DocumentSection, zone: DocumentZone) =>
  zone !== "footer" && PLACEABLE_SECTIONS.includes(s.type);

/** What the editor warns about in a preview's first page (6.5.0 Step 10). */
export type LayoutWarning =
  /** Two sections drawn over each other. */
  | { kind: "overlap"; sections: [string, string] }
  /** A section over the envelope's window. */
  | { kind: "window"; section: string }
  /** A section past the page's edge. */
  | { kind: "offPage"; section: string };

/** Room two boxes may share before they count as overlapping, in points (a rounding, a hairline). */
const TOUCH = 0.5;
const crosses = (a: DocumentRect, b: DocumentRect) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > TOUCH &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > TOUCH;

/**
 * The first page's problems from where the renderer drew each section (`boxes`, in points): two
 * sections over each other, anything over the envelope's window but its own section, and a section
 * past the page's edge. Placed sections are drawn on the first page only, so later pages, which
 * only flow, have none. Each pair or section once, in the order drawn.
 */
export function layoutWarnings(
  boxes: readonly DocumentSectionBox[],
  page: { width: number; height: number },
  window: DocumentRect | null,
  windowSection: string | null,
): LayoutWarning[] {
  const first = boxes.filter((b) => b.page === 0 && b.width > 0 && b.height > 0);
  const out: LayoutWarning[] = [];
  const seen = new Set<string>();
  const once = (key: string, w: LayoutWarning) => {
    if (seen.has(key)) return;
    seen.add(key);
    out.push(w);
  };
  for (const [i, a] of first.entries()) {
    if (window && a.sectionId !== windowSection && crosses(a, window))
      once(`w:${a.sectionId}`, { kind: "window", section: a.sectionId });
    if (
      a.x < -TOUCH ||
      a.y < -TOUCH ||
      a.x + a.width > page.width + TOUCH ||
      a.y + a.height > page.height + TOUCH
    )
      once(`p:${a.sectionId}`, { kind: "offPage", section: a.sectionId });
    for (const b of first.slice(i + 1)) {
      // Over the window's own section: the window warning says it.
      if (a.sectionId === b.sectionId || !crosses(a, b)) continue;
      if (window && (a.sectionId === windowSection || b.sectionId === windowSection)) continue;
      const pair = [a.sectionId, b.sectionId].sort() as [string, string];
      once(`o:${pair.join("|")}`, { kind: "overlap", sections: [a.sectionId, b.sectionId] });
    }
  }
  return out;
}

/**
 * A new template's content when the user starts empty: the built-in's page and options, the
 * layout's window if it has one, the lines table and the totals.
 */
export function emptyDocumentContent(
  type: DocumentTemplateType,
  layout: DocumentLayout,
): DocumentContent {
  const built = BUILT_IN_DOCUMENT_TEMPLATES.en.find((t) => t.type === type);
  if (!built) throw new Error(`No built-in template of type ${type}`);
  const from = built.content;
  const empty: DocumentContent = {
    version: from.version,
    page: structuredClone(from.page),
    header: { repeat: from.header.repeat, gap: from.header.gap, sections: [] },
    body: {
      sections: [newSection("linesTable", "lines", type), newSection("totals", "totals", type)],
    },
    footer: { gap: from.footer.gap, sections: [] },
    options: structuredClone(from.options),
  };
  return applyLayout(empty, layout);
}
