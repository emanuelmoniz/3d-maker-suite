import { join } from "node:path";
import type { Quote } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { asc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import { PAD, padded } from "./numbers.ts";

const { quoteProjects } = schema;

/** Quote PDFs (6.4.0 Step 22), one per quote by id, in the data folder (backed up with it). */
export const QUOTE_DOCS = "quote-docs";
export const quoteDocPath = (dataDir: string, id: string) => join(dataDir, QUOTE_DOCS, `${id}.pdf`);

const { quotes } = schema;

/**
 * "2026/001": the year the quote was made in, then its number in that year (6.4.0 Step 22; the
 * `quoteLabel` SQL in JS).
 */
export const quoteTitle = (q: { year: number | null; number: number | null }) =>
  `${q.year}/${padded(q.number, PAD.quote)}`;

/** The PDF's file name: "2026/001" can't be one, so "2026-001.pdf". */
export const quoteFileName = (q: { year: number | null; number: number | null }) =>
  `${quoteTitle(q).replace("/", "-")}.pdf`;

/** The year a quote made now goes under: the server's local year. */
export const quoteYear = (now = new Date()) => now.getFullYear();

/** When the quote was last sent by email (6.4.0 Step 23), null if never: `Quote.sentAt`. */
// Names written out: in a select list drizzle leaves columns unqualified, and a bare "id" in the
// subquery would be the send's own.
export const quoteSentAt = sql<
  string | null
>`(SELECT max(s.sent_at) FROM quote_sends s WHERE s.quote_id = "quotes"."id")`;

/** A quotes row with its `sentAt`, as `db.select(quoteColumns)`. */
export const quoteColumns = { ...getTableColumns(quotes), sentAt: quoteSentAt };

/** A quote as the API gives it, or undefined. */
export const loadQuote = (db: Db, id: string): Quote | undefined => {
  const row = db.select(quoteColumns).from(quotes).where(eq(quotes.id, id)).get();
  return row && ({ ...row, projectIds: quoteProjectIdsOf(db, [id])(id) } as Quote);
};

/** A new quote's number as an INSERT value: the year's highest + 1, so each year starts at 1. */
export const nextQuoteNumber = (year: number) =>
  sql<number>`(SELECT coalesce(max(${quotes.number}), 0) + 1 FROM ${quotes} WHERE ${quotes.year} = ${year})`;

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
