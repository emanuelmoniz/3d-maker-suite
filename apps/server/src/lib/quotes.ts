import { join } from "node:path";
import { type Db, schema } from "@3d-maker-suite/db";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { PAD, padded } from "./numbers.ts";

const { quoteProjects } = schema;

/** Quote PDFs (6.4.0 Step 22), one per quote by id, in the data folder (backed up with it). */
export const QUOTE_DOCS = "quote-docs";
export const quoteDocPath = (dataDir: string, id: string) => join(dataDir, QUOTE_DOCS, `${id}.pdf`);

/** "001-Vase": the number padded as everywhere, then the name (the `quoteLabel` SQL in JS). */
export const quoteTitle = (q: { number: number | null; name: string }) =>
  q.number == null ? q.name : `${padded(q.number, PAD.quote)}-${q.name}`;

/** Replaces the quote's projects; their order is kept (rowid). A quote may have none. */
export const setQuoteProjects = (tx: Pick<Db, "insert" | "delete">, id: string, ids: string[]) => {
  tx.delete(quoteProjects).where(eq(quoteProjects.quoteId, id)).run();
  if (ids.length)
    tx.insert(quoteProjects)
      .values(ids.map((projectId) => ({ quoteId: id, projectId })))
      .run();
};

/** Each quote's project ids in the order added, in one query. */
export const quoteProjectIdsOf = (db: Db, quoteIds: string[]) => {
  const rows = quoteIds.length
    ? db
        .select()
        .from(quoteProjects)
        .where(inArray(quoteProjects.quoteId, quoteIds))
        .orderBy(asc(sql`rowid`))
        .all()
    : [];
  return (quoteId: string) => rows.filter((r) => r.quoteId === quoteId).map((r) => r.projectId);
};
