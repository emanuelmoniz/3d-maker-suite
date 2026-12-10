import { join } from "node:path";
import {
  earnedQuoteStatus,
  localDay,
  type Quote,
  type QuoteBreakdown,
  type QuoteStatus,
  quoteStatusOnOrder,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, asc, eq, getTableColumns, inArray, isNotNull, lt, or, sql } from "drizzle-orm";
import { projectVisible, type Rights } from "./auth.ts";
import { PAD, padded } from "./numbers.ts";

const { quoteProjects, quoteSends, orders, projects, projectSlicePlates, taggings, tags } = schema;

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

/** A quote as the API gives it, or undefined; `outdated` always, also past its date. */
export const loadQuote = (db: Db, id: string): Quote | undefined => {
  const row = db.select(quoteColumns).from(quotes).where(eq(quotes.id, id)).get();
  if (!row) return undefined;
  const q = { ...row, projectIds: quoteProjectIdsOf(db, [id])(id) } as Omit<Quote, "outdated">;
  return { ...q, outdated: outdatedProjects(db, [q]).get(id) ?? [] };
};

/** Today where the server is (`YYYY-MM-DD`): what Valid until is compared with (6.5.0 Step 6c). */
export const quoteToday = (now = new Date()) => localDay(now.toISOString());

/** Sets a quote's status and when it changed; not `updatedAt`, so its document stays fresh. */
export const setQuoteStatus = (
  tx: Pick<Db, "update">,
  id: string,
  status: QuoteStatus,
  at = new Date().toISOString(),
) =>
  tx
    .update(quotes)
    .set({ status, statusAt: at, updatedAt: sql`${quotes.updatedAt}` })
    .where(eq(quotes.id, id))
    .run();

/** What the quote has earned by what happened to it: an order, else a send, else Open. */
export const earnedStatusOf = (db: Pick<Db, "select">, id: string): QuoteStatus =>
  earnedQuoteStatus({
    order: !!db.select({ id: orders.id }).from(orders).where(eq(orders.quoteId, id)).get(),
    send: !!db
      .select({ id: quoteSends.id })
      .from(quoteSends)
      .where(eq(quoteSends.quoteId, id))
      .get(),
  });

/** An order was made from (or linked to) the quote: Accepted, unless it was Canceled. */
export const acceptQuote = (db: Pick<Db, "select" | "update">, id: string) => {
  const row = db.select({ status: quotes.status }).from(quotes).where(eq(quotes.id, id)).get();
  if (!row) return;
  const next = quoteStatusOnOrder(row.status as QuoteStatus);
  if (next !== row.status) setQuoteStatus(db, id, next);
};

/**
 * The expiry job (6.5.0 Step 6c): Open and Sent quotes whose Valid until is before `today` become
 * Expired. A status set by hand after that date (`statusAt` later than Valid until) is left alone,
 * so the job doesn't undo the user. Returns how many expired.
 */
export const expireQuotes = (db: Pick<Db, "update">, today = quoteToday(), at = new Date()) =>
  db
    .update(quotes)
    .set({ status: "expired", statusAt: at.toISOString(), updatedAt: sql`${quotes.updatedAt}` })
    .where(
      and(
        inArray(quotes.status, ["open", "sent"]),
        isNotNull(quotes.validUntil),
        lt(quotes.validUntil, today),
        or(
          sql`${quotes.statusAt} IS NULL`,
          sql`date(${quotes.statusAt}, 'localtime') <= ${quotes.validUntil}`,
        ),
      ),
    )
    .run().changes;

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

/** Each project's tag names, by name, in one query. */
function projectTags(db: Pick<Db, "select">, projectIds: string[]) {
  const rows = db
    .select({ entityId: taggings.entityId, name: tags.name })
    .from(taggings)
    .innerJoin(tags, eq(tags.id, taggings.tagId))
    .where(and(eq(taggings.entityType, "project"), inArray(taggings.entityId, projectIds)))
    .orderBy(asc(sql`${tags.name} COLLATE NOCASE`))
    .all();
  return (id: string) => rows.filter((t) => t.entityId === id).map((t) => t.name);
}

/** The latest change to each project's plate setup or slices (6.5.0 Step 6b); absent: no plates. */
function setupTimes(db: Pick<Db, "select">, projectIds: string[]) {
  const rows = db
    .select({
      projectId: projectSlicePlates.projectId,
      at: sql<string>`max(${projectSlicePlates.updatedAt})`,
    })
    .from(projectSlicePlates)
    .where(inArray(projectSlicePlates.projectId, projectIds))
    .groupBy(projectSlicePlates.projectId)
    .all();
  return new Map(rows.map((r) => [r.projectId, r.at]));
}

/**
 * `quote` with each project's line holding the project as it is now (6.5.0 Step 6): name, number,
 * description, tags (by name), when it last changed and when its plate setup or slices did. Called
 * on every save that carries the price, so the document shows the project as it was quoted. The
 * figures stay the browser's.
 *
 * A line sent with a `project` key (Step 6b) keeps its stored project: the browser sends it for a
 * line whose figures it kept, so a project changed since stays outdated until an Update is saved.
 * That is `prev`'s (the stored quote's) on a change, else what was sent unless it is null.
 */
export function withProjectDetails(
  db: Pick<Db, "select">,
  quote: QuoteBreakdown,
  projectIds: string[],
  prev?: QuoteBreakdown["details"],
): QuoteBreakdown {
  if (!projectIds.length) return quote;
  const details = { ...quote.details };
  const kept = (id: string) => {
    const sent = details[id];
    if (!sent || !("project" in sent)) return undefined;
    return prev ? (prev[id]?.project ?? undefined) : (sent.project ?? undefined);
  };
  const stamp = projectIds.filter((id) => !kept(id));
  for (const id of projectIds) {
    const project = kept(id);
    if (project) details[id] = { ...details[id], project };
  }
  if (!stamp.length) return { ...quote, details };
  const rows = db
    .select({
      id: projects.id,
      name: projects.name,
      number: projects.number,
      description: projects.description,
      updatedAt: projects.updatedAt,
    })
    .from(projects)
    .where(inArray(projects.id, stamp))
    .all();
  const tagsOf = projectTags(db, stamp);
  const setupAt = setupTimes(db, stamp);
  for (const p of rows)
    details[p.id] = {
      ...details[p.id],
      project: {
        name: p.name,
        number: p.number,
        description: p.description,
        tags: tagsOf(p.id),
        updatedAt: p.updatedAt,
        setupAt: setupAt.get(p.id) ?? null,
      },
    };
  return { ...quote, details };
}

/**
 * Each quote's projects changed since their line was stored (6.5.0 Step 6b), by quote id: the
 * project itself (`updatedAt`), its tags (their edits don't touch the project), or its plate setup
 * and slices. Quotes saved by Step 6 have no `setupAt`: a setup changed after the quote's last
 * change counts. A line without a stored project (saved before Step 6), a missing project, the
 * uploads and the typed-in print never count. Spool, preset and rate changes don't either.
 */
export function outdatedProjects(
  db: Pick<Db, "select">,
  list: Pick<Quote, "id" | "projectIds" | "quote" | "updatedAt">[],
): Map<string, string[]> {
  const ids = [
    ...new Set(list.flatMap((q) => q.projectIds.filter((id) => q.quote.details?.[id]?.project))),
  ];
  const out = new Map<string, string[]>(list.map((q) => [q.id, []]));
  if (!ids.length) return out;
  const now = new Map(
    db
      .select({ id: projects.id, updatedAt: projects.updatedAt })
      .from(projects)
      .where(inArray(projects.id, ids))
      .all()
      .map((p) => [p.id, p.updatedAt]),
  );
  const tagsOf = projectTags(db, ids);
  const setupAt = setupTimes(db, ids);
  for (const q of list)
    out.set(
      q.id,
      q.projectIds.filter((id) => {
        const was = q.quote.details?.[id]?.project;
        const updatedAt = now.get(id);
        if (!was || !updatedAt) return false;
        const setup = setupAt.get(id) ?? null;
        return (
          updatedAt !== was.updatedAt ||
          JSON.stringify(tagsOf(id)) !== JSON.stringify(was.tags) ||
          (was.setupAt === undefined ? !!setup && setup > q.updatedAt : setup !== was.setupAt)
        );
      }),
    );
  return out;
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
