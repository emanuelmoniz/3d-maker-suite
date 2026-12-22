import { useCan } from "../../lib/auth.ts";

/**
 * The file kinds in the Export tab's picker (6.7.0 Step 4): one `.json` file per kind, with every
 * template and its pictures. Not `IMPORT_ENTITIES`: a spreadsheet can't hold a template's sections.
 * i18n keys are written out in full so `pnpm i18n:check` can see them.
 */
export const FILE_KINDS = {
  emailTemplates: { label: "import:entities.emailTemplates", path: "/api/email-templates" },
  documentTemplates: {
    label: "import:entities.documentTemplates",
    path: "/api/document-templates",
  },
} as const;

export type FileKind = keyof typeof FILE_KINDS;

export const isFileKind = (x: string): x is FileKind => x in FILE_KINDS;

/** The file kinds this person may export, with the templates' own rights: the Emails switch, Quotes at Manage. */
export function useFileKinds(): FileKind[] {
  const kinds: FileKind[] = [];
  if (useCan("settings.emails")) kinds.push("emailTemplates");
  if (useCan("costs", "manage")) kinds.push("documentTemplates");
  return kinds;
}
