import { useCan } from "../../lib/auth.ts";

/**
 * The file kinds in the Data tab's pickers: one file per kind (Step 4), and the emails' history as a
 * `.zip` (Step 5). Not `IMPORT_ENTITIES`: a spreadsheet can't hold a template's sections or an
 * email's files. `import` says whether the Import tab offers the kind (all of them since Step 5c;
 * the emails' import has the API's rule, below). i18n keys are written out in full so `pnpm
 * i18n:check` can see them.
 */
export const FILE_KINDS = {
  emails: {
    label: "import:entities.emails",
    path: "/api/emails",
    ext: "zip",
    note: "import:files.zipNote",
    import: true,
  },
  emailTemplates: {
    label: "import:entities.emailTemplates",
    path: "/api/email-templates",
    ext: "json",
    note: "import:files.jsonNote",
    import: true,
  },
  documentTemplates: {
    label: "import:entities.documentTemplates",
    path: "/api/document-templates",
    ext: "json",
    note: "import:files.jsonNote",
    import: true,
  },
} as const;

export type FileKind = keyof typeof FILE_KINDS;

export const isFileKind = (x: string): x is FileKind => x in FILE_KINDS;

/**
 * The file kinds for one tab. Export: the templates' own rights (the Emails switch, Quotes at
 * Manage) and the history for whoever may read it. Import: the API's rule for the history (Step
 * 5b) — the zip can carry every type, so the Emails switch and Costs at Write; with only one of
 * them the Export tab still lists the emails. The rights are read in one go, whatever the tab, so
 * the hooks keep their order.
 */
export function useFileKinds(what: "import" | "export" = "export"): FileKind[] {
  const emails = useCan("settings.emails");
  const costsRead = useCan("costs", "read");
  const costsWrite = useCan("costs", "write");
  const costsManage = useCan("costs", "manage");
  const kinds: FileKind[] = [];
  if (what === "export" && (emails || costsRead)) kinds.push("emails");
  if (what === "import" && emails && costsWrite) kinds.push("emails");
  if (emails) kinds.push("emailTemplates");
  if (costsManage) kinds.push("documentTemplates");
  return what === "import" ? kinds.filter((k) => FILE_KINDS[k].import) : kinds;
}
