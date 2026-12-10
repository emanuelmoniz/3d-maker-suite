import { join } from "node:path";
import type { Quote, QuoteBreakdown } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, asc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import { projectVisible, type Rights } from "./auth.ts";
import { PAD, padded } from "./numbers.ts";

const { quoteProjects, projects, taggings, tags } = schema;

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

/**
 * `quote` with each project's line holding the project as it is now (6.5.0 Step 6): name, number,
 * description, tags (by name) and when it last changed. Called on every save that carries the
 * price, so the document shows the project as it was quoted. The figures stay the browser's.
 */
export function withProjectDetails(
  db: Pick<Db, "select">,
  quote: QuoteBreakdown,
  projectIds: string[],
): QuoteBreakdown {
  if (!projectIds.length) return quote;
  const rows = db
    .select({
      id: projects.id,
      name: projects.name,
      number: projects.number,
      description: projects.description,
      updatedAt: projects.updatedAt,
    })
    .from(projects)
    .where(inArray(projects.id, projectIds))
    .all();
  const tagRows = db
    .select({ entityId: taggings.entityId, name: tags.name })
    .from(taggings)
    .innerJoin(tags, eq(tags.id, taggings.tagId))
    .where(and(eq(taggings.entityType, "project"), inArray(taggings.entityId, projectIds)))
    .orderBy(asc(sql`${tags.name} COLLATE NOCASE`))
    .all();
  const details = { ...quote.details };
  for (const p of rows)
    details[p.id] = {
      ...details[p.id],
      project: {
        name: p.name,
        number: p.number,
        description: p.description,
        tags: tagRows.filter((t) => t.entityId === p.id).map((t) => t.name),
        updatedAt: p.updatedAt,
      },
    };
  return { ...quote, details };
}

/**
 * `quotes` as `user` may read them: the saved details of a project they can't see (ADR-0014) lose
 * its name, number, description and tags, as the other quote columns never name it. The figures stay.
 */
export function withVisibleDetails<Q extends Pick<Quote, "quote">>(
  db: Db,
  user: Rights | undefined,
  quotes: Q[],
): Q[] {
  const ids = [
    ...new Set(
      quotes.flatMap((q) =>
        Object.entries(q.quote.details ?? {})
          .filter(([, d]) => d.project)
          .map(([id]) => id),
      ),
    ),
  ];
  if (!user || !ids.length) return quotes;
  const visible = new Set(
    db
      .select({ id: projects.id })
      .from(projects)
      .where(and(inArray(projects.id, ids), projectVisible(user)))
      .all()
      .map((p) => p.id),
  );
  return quotes.map((q) => {
    const details = q.quote.details;
    if (!details || Object.keys(details).every((id) => visible.has(id) || !details[id]?.project))
      return q;
    return {
      ...q,
      quote: {
        ...q.quote,
        details: Object.fromEntries(
          Object.entries(details).map(([id, d]) => [
            id,
            visible.has(id) || !d.project ? d : { ...d, project: null },
          ]),
        ),
      },
    };
  });
}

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
