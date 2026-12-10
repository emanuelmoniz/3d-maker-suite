import {
  EMAIL_SECTIONS_MAX,
  type EmailContent,
  type EmailSection,
  type EmailSectionType,
  freeEmailSectionId,
  newEmailSection,
} from "../schemas/emailSections.ts";

/**
 * What the email template editor (6.5.0 Step 11) does to the list of sections, as pure functions:
 * one flat list, every type may be added, duplicated and removed, up to `EMAIL_SECTIONS_MAX`.
 */

export const findEmailSection = (content: EmailContent, id: string) =>
  content.sections.find((s) => s.id === id);

export const canAddEmailSection = (content: EmailContent) =>
  content.sections.length < EMAIL_SECTIONS_MAX;

const withSections = (content: EmailContent, sections: EmailSection[]): EmailContent => ({
  ...content,
  sections,
});

/** A new section of `type` after `after` (or at the end); returns the content and its id. */
export function addEmailSection(content: EmailContent, type: EmailSectionType, after?: string) {
  const section = newEmailSection(type, freeEmailSectionId(content, type));
  const at = after ? content.sections.findIndex((s) => s.id === after) : -1;
  const sections = [...content.sections];
  sections.splice(at < 0 ? sections.length : at + 1, 0, section);
  return { content: withSections(content, sections), id: section.id };
}

/** A copy of section `id` right after it; returns the content and the copy's id. */
export function duplicateEmailSection(content: EmailContent, id: string) {
  const at = content.sections.findIndex((s) => s.id === id);
  const source = content.sections[at];
  if (!source) return { content, id };
  const copy = { ...structuredClone(source), id: freeEmailSectionId(content, source.type) };
  const sections = [...content.sections];
  sections.splice(at + 1, 0, copy);
  return { content: withSections(content, sections), id: copy.id };
}

export const removeEmailSection = (content: EmailContent, id: string) =>
  withSections(
    content,
    content.sections.filter((s) => s.id !== id),
  );

/** Section `id` moved to place `to` (0 = first). */
export function moveEmailSection(content: EmailContent, id: string, to: number) {
  const from = content.sections.findIndex((s) => s.id === id);
  if (from < 0) return content;
  const sections = [...content.sections];
  const [moved] = sections.splice(from, 1);
  sections.splice(Math.max(0, Math.min(to, sections.length)), 0, moved as EmailSection);
  return withSections(content, sections);
}
