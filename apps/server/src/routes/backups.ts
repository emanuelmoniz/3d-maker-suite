import { createReadStream, createWriteStream, existsSync, rmSync } from "node:fs";
import { mkdir, rename, rm, statfs } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { apiErrorSchema } from "@3d-maker-suite/core";
import type { Db } from "@3d-maker-suite/db";
import type { FastifyRequest } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import {
  BACKUP_NAME,
  BackupError,
  type BackupInfo,
  backupsDir,
  createBackup,
  discardStaged,
  hasVersions,
  listBackups,
  previousData,
  prunePrevious,
  type RestoreInfo,
  stageRestore,
  stageUndoRestore,
  waitingRestore,
} from "../backup/backup.ts";
import { HttpError } from "../errors.ts";

export const backupSchema = z.object({
  name: z.string(),
  size: z.number(),
  createdAt: z.string(),
  auto: z.boolean(),
  /** The zip holds the hub's file versions. */
  versions: z.boolean(),
});
export const backupParams = z.object({ name: z.string().regex(BACKUP_NAME) });
const params = backupParams;
const notFound = { 404: apiErrorSchema };
const restoreInfo = z.object({
  backup: z.string().nullable(),
  createdAt: z.string().nullable(),
  undo: z.boolean(),
});
const previousInfo = z.object({
  backup: z.string().nullable(),
  restoredAt: z.string(),
  until: z.string(),
  canUndo: z.boolean(),
  undo: z.boolean(),
});

/** A backup of `backups/` by name, 404 when it isn't there. */
export function backupFile(dataDir: string, name: string) {
  const f = join(backupsDir(dataDir), name);
  if (!existsSync(f)) throw new HttpError(404, "not_found", "Backup not found");
  return f;
}

/** Stages a restore of `file`; a bad or newer backup is a 400 with the reason (Step 8c). */
export async function stage(dataDir: string, file: string) {
  try {
    await stageRestore(dataDir, file);
  } catch (e) {
    if (e instanceof BackupError) throw new HttpError(400, e.code, e.message, e.details);
    throw e;
  }
}

export const withVersions = async (dataDir: string, b: BackupInfo) => ({
  ...b,
  versions: await hasVersions(join(backupsDir(dataDir), b.name)),
});

/**
 * A backup made elsewhere (a raw zip body, see the `application/zip` parsers): streamed to disk, no size limit but the free space,
 * checked up front from Content-Length. Validated, then kept next to the others.
 */
export async function receiveBackup(dataDir: string, req: FastifyRequest) {
  if (!(req.body instanceof Readable))
    throw new HttpError(415, "unsupported_media_type", "Send a backup .zip");
  const dir = backupsDir(dataDir);
  await mkdir(dir, { recursive: true });
  const size = Number(req.headers["content-length"] ?? 0);
  const { bavail, bsize } = await statfs(dir);
  // ponytail: only the zip is checked; a restore unpacks it into restore-pending and needs room
  // again, where ENOSPC fails the restore and leaves the live data as it was.
  if (size > Number(bavail) * Number(bsize))
    throw new HttpError(507, "insufficient_storage", "Not enough free disk space for this backup");
  const name = `uploaded-${Date.now()}.zip`;
  const tmp = join(dir, `${name}.tmp`);
  try {
    await pipeline(req.body, createWriteStream(tmp, { flags: "wx" }));
    await stage(dataDir, tmp); // only validates here; the staged copy is dropped right away
    discardStaged(dataDir);
    await rename(tmp, join(dir, name));
  } finally {
    await rm(tmp, { force: true });
  }
  return withVersions(dataDir, listBackups(dataDir).find((b) => b.name === name) as BackupInfo);
}

export const backupsRoutes =
  (
    db: Db,
    dataDir: string,
    /** What this start restored (`applyPendingRestore` in main.ts), for the message after the restart. */
    restored: RestoreInfo | null = null,
  ): FastifyPluginAsyncZod =>
  async (app) => {
    const file = (name: string) => backupFile(dataDir, name);
    const versions = (b: BackupInfo) => withVersions(dataDir, b);

    app.get("/", { schema: { response: { 200: z.array(backupSchema) } } }, async () =>
      Promise.all(listBackups(dataDir).map(versions)),
    );

    app.post("/", { schema: { response: { 201: backupSchema } } }, async (_req, reply) =>
      reply.status(201).send(await versions(await createBackup(db, dataDir))),
    );

    app.addContentTypeParser("application/zip", (_req, payload, done) => done(null, payload));
    // Registered before /:name so "upload" isn't read as a name.
    app.post(
      "/upload",
      {
        schema: {
          response: { 201: backupSchema, 400: apiErrorSchema, 507: apiErrorSchema },
        },
      },
      async (req, reply) => reply.status(201).send(await receiveBackup(dataDir, req)),
    );

    // A restore waiting for the next start, the one this start applied (6.3.0 Step 8d), and the data
    // kept from before the last one (Step 8f).
    app.get(
      "/restore",
      {
        schema: {
          response: {
            200: z.object({
              waiting: restoreInfo.nullable(),
              restored: restoreInfo.nullable(),
              previous: previousInfo.nullable(),
            }),
          },
        },
      },
      async () => {
        prunePrevious(dataDir); // the hourly job may not have run since it expired
        return { waiting: waitingRestore(dataDir), restored, previous: previousData(dataDir) };
      },
    );
    app.delete("/restore", { schema: { response: { 204: z.null() } } }, async (_req, reply) => {
      if (waitingRestore(dataDir)) discardStaged(dataDir); // a Docker rollback is cancelled on its own banner
      return reply.status(204).send(null);
    });

    // Undo restore (Step 8f): the data from before the last restore comes back at the next start.
    // A static path, so it wins over /:name/restore; it matches the Admin-only restore rule.
    app.post(
      "/pre-restore/restore",
      {
        schema: {
          body: z.object({ confirm: z.literal(true) }),
          response: { 200: z.object({ restartRequired: z.literal(true) }), 409: apiErrorSchema },
        },
      },
      async () => {
        try {
          stageUndoRestore(dataDir);
        } catch (e) {
          if (e instanceof BackupError) throw new HttpError(409, e.code, e.message);
          throw e;
        }
        return { restartRequired: true as const };
      },
    );

    app.get("/:name", { schema: { params } }, async (req, reply) =>
      reply
        .header("content-disposition", `attachment; filename="${req.params.name}"`)
        .type("application/zip")
        .send(createReadStream(file(req.params.name))),
    );

    app.delete(
      "/:name",
      { schema: { params, response: { 204: z.null(), ...notFound } } },
      async (req, reply) => {
        rmSync(file(req.params.name));
        return reply.status(204).send(null);
      },
    );

    // Restore replaces everything, so the body must say the caller confirmed. It applies on next start;
    // the app restarts right after (the web app calls /api/server-config/restart).
    app.post(
      "/:name/restore",
      {
        schema: {
          params,
          body: z.object({ confirm: z.literal(true) }),
          response: {
            200: z.object({ restartRequired: z.literal(true) }),
            400: apiErrorSchema,
            ...notFound,
          },
        },
      },
      async (req) => {
        await stage(dataDir, file(req.params.name));
        return { restartRequired: true as const };
      },
    );
  };
