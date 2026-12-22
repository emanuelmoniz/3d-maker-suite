import {
  applyLayout,
  BUILT_IN_DOCUMENT_TEMPLATES,
  BUILT_IN_EMAIL_TEMPLATES,
  DOCUMENT_CONTENT_VERSION,
  type DocumentContent,
  type DocumentLayout,
  type DocumentTemplateInput,
  type DocumentTemplateRow,
  type DocumentTemplateType,
  documentContentProblems,
  documentTypeProblems,
  type EmailTemplateInput,
  type EmailTemplateRow,
  type EmailTemplateType,
  isBuiltInTemplate,
  MAX_RECIPIENTS,
  sectionsFromLegacy,
  TEMPLATE_RECIPIENTS,
  TEMPLATES_MAX,
  upgradeDocumentContent,
  upgradeEmailTemplate,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { HttpError } from "../errors.ts";

// Document and email templates in their own tables (6.5.0 Step 2, ADR-0025). The rules live here:
// at most `TEMPLATES_MAX` per kind, one default per type, the built-ins (`builtin-<type>`) are rows
// that are added back at start, can be reset, can't be removed and keep their type. A type left
// without a default gets its built-in as the default, as `withBuiltInsFrom` did on read before.

const { documentTemplates, emailTemplates } = schema;
type DocRow = typeof documentTemplates.$inferSelect;
type MailRow = typeof emailTemplates.$inferSelect;
// Both tables have these columns; queries on them are written once, against this shape.
type Table = typeof documentTemplates;

interface Kind<T extends { id: string; type: string; isDefault: boolean }, I> {
  table: Table;
  builtIns: readonly T[];
  model(row: DocRow | MailRow): T & { builtIn: boolean; createdAt: string; updatedAt: string };
  /** The columns to write for `input`, over what the row holds now (`current`, on a change). */
  values(input: Partial<I>, current?: DocRow | MailRow): Record<string, unknown>;
}

const documentKind: Kind<DocumentTemplateRow, DocumentTemplateInput> = {
  table: documentTemplates,
  builtIns: BUILT_IN_DOCUMENT_TEMPLATES.en as DocumentTemplateRow[],
  model: (row) =>
    ({ ...(row as DocRow), builtIn: isBuiltInTemplate(row.id) }) as DocumentTemplateRow,
  // 6.5.0 Step 5: the content is the template's sections, replaced as a whole; a change of layout
  // alone fits the content to it (the envelope's window kept, added or turned into text).
  values: (input, current) => {
    const row = current as DocRow | undefined;
    const layout = (input.layout ?? row?.layout) as DocumentLayout;
    const type = (input.type ?? row?.type) as DocumentTemplateType;
    const content =
      input.content ??
      (input.layout && row && input.layout !== row.layout
        ? applyLayout(row.content as unknown as DocumentContent, input.layout)
        : undefined);
    if (content) {
      const problems = [
        ...documentContentProblems(layout, content),
        ...documentTypeProblems(type, content),
      ];
      if (problems.length) throw new HttpError(400, "template_content", problems.join("; "));
    }
    return { ...input, ...(content && { content }) };
  },
};

const emailKind: Kind<EmailTemplateRow, EmailTemplateInput> = {
  table: emailTemplates as unknown as Table,
  builtIns: BUILT_IN_EMAIL_TEMPLATES.en as EmailTemplateRow[],
  model: (row) => ({ ...(row as MailRow), builtIn: isBuiltInTemplate(row.id) }) as EmailTemplateRow,
  // 6.5.0 Step 4: To, Cc and Bcc belong to the types sent from a window.
  values: (input, current) => {
    const row = current as MailRow | undefined;
    const type = (input.type ?? row?.type) as EmailTemplateType;
    const lists = ["to", "cc", "bcc"] as const;
    if (!TEMPLATE_RECIPIENTS[type]) {
      if (lists.some((k) => input[k]?.length))
        throw new HttpError(
          409,
          "recipients_not_offered",
          "This type of email has no To, Cc or Bcc of its own",
        );
      // A template moved here from a type with recipients drops them.
      return { ...input, to: [], cc: [], bcc: [] };
    }
    const total = lists.reduce((n, k) => n + (input[k] ?? row?.[k] ?? []).length, 0);
    if (total > MAX_RECIPIENTS)
      throw new HttpError(409, "too_many_recipients", `At most ${MAX_RECIPIENTS} recipients`);
    return { ...input };
  },
};

/** Drops the keys a partial input left out, so an update writes only what it was sent. */
const defined = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

function store<T extends { id: string; type: string; isDefault: boolean }, I>(
  db: Db | Parameters<Parameters<Db["transaction"]>[0]>[0],
  kind: Kind<T, I>,
) {
  const t = kind.table;
  // A change that isn't the person's (the default moving) keeps the row's Updated date.
  const keepUpdated = { updatedAt: sql`${t.updatedAt}` };

  const row = (id: string) => db.select().from(t).where(eq(t.id, id)).get();
  const get = (id: string) => {
    const r = row(id);
    if (!r) throw new HttpError(404, "not_found", "Template not found");
    return kind.model(r);
  };

  /** Each built-in is there, and each type has a default (its built-in when it has none). */
  const ensure = () => {
    for (const b of kind.builtIns) {
      const { id, isDefault: _, ...input } = b;
      db.insert(t)
        .values({ ...kind.values(input as unknown as I), id, isDefault: false } as never)
        .onConflictDoNothing()
        .run();
    }
    for (const b of kind.builtIns) {
      const hasDefault = db
        .select({ n: count() })
        .from(t)
        .where(and(eq(t.type, b.type), eq(t.isDefault, true)))
        .get();
      if (!hasDefault?.n)
        db.update(t)
          .set({ isDefault: true, ...keepUpdated })
          .where(eq(t.id, b.id))
          .run();
    }
  };

  return {
    ensure,
    get,
    list: () =>
      db
        .select()
        .from(t)
        .orderBy(asc(t.type), asc(t.name))
        .all()
        .map((r) => kind.model(r)),

    create(input: I) {
      const n = db.select({ n: count() }).from(t).get()?.n ?? 0;
      if (n >= TEMPLATES_MAX)
        throw new HttpError(409, "templates_full", `Up to ${TEMPLATES_MAX} templates`);
      const { id } = db
        .insert(t)
        .values({ ...kind.values(input), isDefault: false } as never)
        .returning({ id: t.id })
        .get();
      return get(id);
    },

    patch(id: string, input: Partial<I>) {
      const current = get(id);
      const type = (input as { type?: string }).type;
      const moves = type !== undefined && type !== current.type;
      if (moves && isBuiltInTemplate(id))
        throw new HttpError(409, "template_builtin", "A built-in template keeps its type");
      db.transaction((tx) => {
        const values = defined(kind.values(input, row(id)));
        // Moved to another type: it isn't that type's default, and its old type gets one back.
        tx.update(t)
          .set({ ...values, ...(moves && { isDefault: false }) } as never)
          .where(eq(t.id, id))
          .run();
        if (moves) store(tx, kind).ensure();
      });
      return get(id);
    },

    makeDefault(id: string) {
      const { type } = get(id);
      db.transaction((tx) => {
        tx.update(t)
          .set({ isDefault: false, ...keepUpdated })
          .where(and(eq(t.type, type), eq(t.isDefault, true)))
          .run();
        tx.update(t)
          .set({ isDefault: true, ...keepUpdated })
          .where(eq(t.id, id))
          .run();
      });
      return get(id);
    },

    /** A built-in back as shipped; it stays the default, or not, as it was. */
    reset(id: string) {
      const shipped = kind.builtIns.find((b) => b.id === id);
      get(id);
      if (!shipped)
        throw new HttpError(409, "template_not_builtin", "Only a built-in template can be reset");
      const { id: _, isDefault: __, ...input } = shipped;
      db.update(t)
        .set(kind.values(input as unknown as I) as never)
        .where(eq(t.id, id))
        .run();
      return get(id);
    },

    /** Removing the default makes the type's built-in the default again. */
    remove(id: string) {
      get(id);
      if (isBuiltInTemplate(id))
        throw new HttpError(409, "template_builtin", "A built-in template can't be removed");
      db.transaction((tx) => {
        tx.delete(t).where(eq(t.id, id)).run();
        store(tx, kind).ensure();
      });
    },

    /**
     * Imports templates in one transaction (6.7.0 Step 4b): a create makes a new one (never the
     * default), an update changes the one with `id` (its default stays). The rules stay where they
     * are: 409 past `TEMPLATES_MAX`, 409 for a built-in sent with another type, 404 for an update
     * of a template that isn't here. Any error undoes all of it. Returns the counts.
     */
    importAll(items: { action: "create" | "update"; id: string; input: I }[]) {
      let created = 0;
      let updated = 0;
      db.transaction((tx) => {
        const s = store(tx, kind);
        for (const item of items) {
          if (item.action === "create") {
            s.create(item.input);
            created++;
          } else {
            s.patch(item.id, item.input);
            updated++;
          }
        }
      });
      return { created, updated };
    },
  };
}

export const documentTemplateStore = (db: Db) => store(db, documentKind);
export const emailTemplateStore = (db: Db) => store(db, emailKind);
export type TemplateStore = ReturnType<typeof documentTemplateStore | typeof emailTemplateStore>;

/** Every document template, built-ins included. */
export const documentTemplatesOf = (db: Db) => documentTemplateStore(db).list();
/** Every email template, built-ins included. */
export const emailTemplatesOf = (db: Db) => emailTemplateStore(db).list();

/**
 * At start (6.5.0 Step 5): a document template saved as the 6.4 frame and its Markdown blocks
 * becomes sections that draw the same (`sectionsFromLegacy`); Markdown can't be read in SQL, so
 * this is done here, not in a migration. Content of version 1 (Steps 5 to 8) gets the lines table's
 * and totals' settings that draw them as before (Step 9, `upgradeDocumentContent`). Its Updated
 * date stays: the person didn't change it. Returns how many were converted.
 */
export function upgradeDocumentTemplates(db: Db) {
  let n = 0;
  db.transaction((tx) => {
    for (const row of tx.select().from(documentTemplates).all()) {
      const version = (row.content as { version?: unknown }).version;
      if (version === DOCUMENT_CONTENT_VERSION) continue;
      const content =
        version === 1
          ? upgradeDocumentContent(row.content as { version: 1 }, row.type as DocumentTemplateType)
          : sectionsFromLegacy(row.content, row.layout);
      tx.update(documentTemplates)
        .set({
          content: content as unknown as Record<string, unknown>,
          updatedAt: sql`${documentTemplates.updatedAt}`,
        })
        .where(eq(documentTemplates.id, row.id))
        .run();
      n++;
    }
  });
  return n;
}

/**
 * At start (6.5.0 Step 11): an email template's Markdown message, which migration 0174 left in
 * `content.markdown`, becomes sections (`upgradeEmailTemplate`): a built-in left as shipped the new
 * built-in, any other its words as one text section; `{{appName}}` is `{{app.name}}` now. The sender
 * name, recipients and Updated date stay. Returns how many were converted.
 */
export function upgradeEmailTemplates(db: Db) {
  let n = 0;
  db.transaction((tx) => {
    for (const row of tx.select().from(emailTemplates).all()) {
      const next = upgradeEmailTemplate(row);
      if (!next) continue;
      tx.update(emailTemplates)
        .set({
          subject: next.subject,
          content: next.content as unknown as Record<string, unknown>,
          updatedAt: sql`${emailTemplates.updatedAt}`,
        })
        .where(eq(emailTemplates.id, row.id))
        .run();
      n++;
    }
  });
  return n;
}

/** At start: the built-ins a database lacks (a new one, or one migrated from 6.4) are added. */
export function ensureBuiltInTemplates(db: Db) {
  upgradeDocumentTemplates(db);
  upgradeEmailTemplates(db);
  documentTemplateStore(db).ensure();
  emailTemplateStore(db).ensure();
}
