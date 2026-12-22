import { z } from "zod";
import {
  columnsSectionSchema,
  dividerSectionSchema,
  imageSectionSchema,
  newSection,
  spacerSectionSchema,
  textSectionSchema,
} from "./documentSections.ts";
import { richDoc, SAFE_LINK, VARIABLE_FIRST } from "./richText.ts";

/**
 * An email template's message built from sections (6.5.0 Step 11, ADR-0026): one list of sections
 * on a card of a given width. Text, columns, image, spacer and divider are the documents' sections
 * (lengths in mm, font sizes in points, which email clients understand too) without "keep together",
 * which means nothing in an email; the button is the emails' own. No envelope window, lines table or
 * totals: those belong to a PDF.
 */

export const EMAIL_SECTION_TYPES = [
  "text",
  "columns",
  "image",
  "button",
  "divider",
  "spacer",
] as const;
export type EmailSectionType = (typeof EMAIL_SECTION_TYPES)[number];

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const noKeep = { keepTogether: true } as const;
/** An email flows: nothing is placed on a page (6.5.0 Step 10). */
const flows = { keepTogether: true, place: true } as const;

export const emailTextSectionSchema = textSectionSchema.omit(flows);
export const emailColumnsSectionSchema = columnsSectionSchema.omit(flows);
export const emailImageSectionSchema = imageSectionSchema.omit(flows);
export const emailSpacerSectionSchema = spacerSectionSchema.omit(noKeep);
export const emailDividerSectionSchema = dividerSectionSchema.omit(flows);

/** Where a link of the email may go: the web, mail, phone, or a variable that gives one. */
export const emailHrefSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine((s) => SAFE_LINK.test(s) || VARIABLE_FIRST.test(s), "Only http(s), mailto and tel links");

/**
 * A button: a link drawn as a coloured box, which every client shows (a table cell with the colour,
 * the link inside). Its label and address take variables; once filled, an empty label or an address
 * that isn't safe leaves the button out.
 */
export const emailButtonSectionSchema = emailTextSectionSchema
  .pick({ id: true, spaceAbove: true, spaceBelow: true, hideWhenEmpty: true })
  .extend({
    type: z.literal("button"),
    label: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine((s) => !/[\r\n]/.test(s), "One line"),
    href: emailHrefSchema,
    align: z.enum(["left", "center", "right"]),
    /** Null: the email's accent. The label's colour follows, light or dark, whichever reads. */
    color: hex.nullable(),
  });

export const emailSectionSchema = z.discriminatedUnion("type", [
  emailTextSectionSchema,
  emailColumnsSectionSchema,
  emailImageSectionSchema,
  emailButtonSectionSchema,
  emailDividerSectionSchema,
  emailSpacerSectionSchema,
]);
export type EmailSection = z.infer<typeof emailSectionSchema>;
export type EmailSectionOf<T extends EmailSectionType> = Extract<EmailSection, { type: T }>;
/** Where an email's image comes from: the company logo or, since Step 10, an uploaded image. */
export type EmailImageSource = EmailSectionOf<"image">["source"];

export const EMAIL_CONTENT_VERSION = 1;
export const EMAIL_SECTIONS_MAX = 50;

export const emailPageSchema = z.object({
  /** The card's width in CSS pixels on a wide screen; a phone gets the whole screen. */
  width: z.number().int().min(400).max(800),
  /** Points, where a section doesn't set its own. */
  fontSize: z.number().min(8).max(24),
  /** Headings, links and buttons that don't set their own colour. Null: the default accent (`defaultAccent`, 6.7.0 Step 3b). */
  accent: hex.nullable(),
  /** Around the card. */
  background: hex,
});
export type EmailPage = z.infer<typeof emailPageSchema>;

export const emailContentSchema = z.object({
  version: z.literal(EMAIL_CONTENT_VERSION),
  page: emailPageSchema,
  sections: z
    .array(emailSectionSchema)
    .max(EMAIL_SECTIONS_MAX)
    .refine((ss) => new Set(ss.map((s) => s.id)).size === ss.length, "Section ids are unique"),
});
export type EmailContent = z.infer<typeof emailContentSchema>;

export const DEFAULT_EMAIL_PAGE: EmailPage = {
  width: 600,
  fontSize: 11,
  accent: "#1f4e79",
  background: "#f3f4f6",
};

/** A new section of `type` with nothing in it yet; a button starts empty, to be filled in. */
export function newEmailSection<T extends EmailSectionType>(
  type: T,
  id: string,
): EmailSectionOf<T> {
  if (type === "button")
    return {
      id,
      spaceAbove: 4,
      spaceBelow: 4,
      hideWhenEmpty: false,
      type: "button",
      label: "",
      href: "",
      align: "left",
      color: null,
    } as EmailSectionOf<T>;
  const { keepTogether: _, ...section } = newSection(type, id);
  return section as EmailSectionOf<T>;
}

/** An id no section of `content` has yet, from `prefix`. */
export function freeEmailSectionId(content: Pick<EmailContent, "sections">, prefix: string) {
  const used = new Set(content.sections.map((s) => s.id));
  if (!used.has(prefix)) return prefix;
  let n = 2;
  while (used.has(`${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}

/** An email with one empty text section. */
export const emptyEmailContent = (): EmailContent => ({
  version: EMAIL_CONTENT_VERSION,
  page: { ...DEFAULT_EMAIL_PAGE },
  sections: [{ ...newEmailSection("text", "text"), content: richDoc() }],
});
