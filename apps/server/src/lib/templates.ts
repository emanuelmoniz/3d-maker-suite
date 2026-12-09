import {
  BUILT_IN_DOCUMENT_TEMPLATES,
  BUILT_IN_EMAIL_TEMPLATES,
  type DocumentTemplateInput,
  type DocumentTemplateRow,
  type EmailTemplateInput,
  type EmailTemplateRow,
  type EmailTemplateType,
  isBuiltInTemplate,
  MAX_RECIPIENTS,
  TEMPLATE_RECIPIENTS,
  TEMPLATES_MAX,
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
  model: (row) => {
    const { content, ...r } = row as DocRow;
    return {
      logoSize: null,
      ...(content as object),
      ...r,
      builtIn: isBuiltInTemplate(r.id),
    } as DocumentTemplateRow;
  },
  values: (input, current) => {
    const { name, type, format, layout, ...content } = input;
    const before = (current as DocRow | undefined)?.content ?? {};
    return {
      name,
      type,
      format,
      layout,
      ...(Object.keys(content).length || !current ? { content: { ...before, ...content } } : {}),
    };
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
  };
}

export const documentTemplateStore = (db: Db) => store(db, documentKind);
export const emailTemplateStore = (db: Db) => store(db, emailKind);
export type TemplateStore = ReturnType<typeof documentTemplateStore | typeof emailTemplateStore>;

/** Every document template, built-ins included. */
export const documentTemplatesOf = (db: Db) => documentTemplateStore(db).list();
/** Every email template, built-ins included. */
export const emailTemplatesOf = (db: Db) => emailTemplateStore(db).list();

/** At start: the built-ins a database lacks (a new one, or one migrated from 6.4) are added. */
export function ensureBuiltInTemplates(db: Db) {
  documentTemplateStore(db).ensure();
  emailTemplateStore(db).ensure();
}
