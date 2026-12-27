import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  apiErrorSchema,
  PROJECT_TRASH_DIR,
  projectFileMoveSchema,
  projectFilePathQuery,
  projectFilePathSchema,
  projectFilesListSchema,
  projectFilesQuery,
  projectFolderCreateSchema,
  projectMetaSchema,
  projectTrashSchema,
  projectUploadQuery,
  projectUploadResultSchema,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { isHidden, sha256Of } from "@3d-maker-suite/host";
import { eq } from "drizzle-orm";
import type { FastifyReply } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import yazl from "yazl";
import { z } from "zod";
import { raise } from "../alerts/evaluate.ts";
import { HttpError } from "../errors.ts";
import { mayEditRoot, type Rights, rootRule } from "../lib/auth.ts";
import { readPreferences } from "../lib/preferences.ts";
import { repathPublications } from "../lib/publications.ts";
import type { HubFiles } from "../projects/hubFiles.ts";
import { projectPath, segments } from "../projects/paths.ts";
import {
  deviceFilesOf,
  hubRoots,
  listRoots,
  onDeviceRoot,
  projectDir,
  projectFile,
  rootFs,
} from "../projects/rootFs.ts";
import type { ProjectScanner } from "../projects/scanner.ts";
import { fsError, readEntries } from "./fs.ts";
import { IMAGE_TYPES, imageReply } from "./projects.ts";

const { projects } = schema;
type Project = typeof projects.$inferSelect;
const params = z.object({ id: z.uuid() });
const errors = {
  400: apiErrorSchema,
  403: apiErrorSchema,
  404: apiErrorSchema,
  409: apiErrorSchema,
  413: apiErrorSchema,
};
/** Hidden, so the scanner and the watcher skip it. One per project root, same volume as the files. */
export const TRASH_DIR = PROJECT_TRASH_DIR;
const MB = 1024 * 1024;

const tooLarge = (maxMb: number) =>
  new HttpError(413, "file_too_large", `The file is larger than ${maxMb} MB`);
const os = <T>(p: Promise<T>) => p.catch((e) => Promise.reject(fsError(e)));
/** Same file (e.g. a rename that only changes the letter case on Windows/macOS). */
const sameFile = async (a: string, b: string) => {
  const [x, y] = await Promise.all([stat(a, { bigint: true }), stat(b, { bigint: true })]);
  return x.ino === y.ino && x.dev === y.dev;
};
/** `path` moved from `from` to `to` (also inside a moved folder); null when removed. */
const repath = (path: string, from: string, to: string | null) =>
  path === from || path.startsWith(`${from}/`)
    ? to === null
      ? null
      : to + path.slice(from.length)
    : path;

const attachment = (reply: FastifyReply, name: string) =>
  reply.header("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(name)}`);

/** Every file below `abs` as `rel/...`, like the list: no hidden files, no links. */
async function walk(abs: string, rel: string): Promise<{ abs: string; path: string }[]> {
  const out: { abs: string; path: string }[] = [];
  for (const e of await readEntries(abs)) {
    if (e.link || isHidden(e.name)) continue;
    const path = rel ? `${rel}/${e.name}` : e.name;
    if (e.type === "dir") out.push(...(await walk(e.abs, path)));
    else out.push({ abs: e.abs, path });
  }
  return out;
}

/** One file as an attachment, with its sha256 as the `ETag` (the upload's conflict check). */
const sendFile = async (reply: FastifyReply, abs: string, name: string) =>
  attachment(reply, name)
    .type("application/octet-stream")
    .header("etag", `"${await sha256Of(abs)}"`)
    .send(createReadStream(abs));

/**
 * A zip streamed as it is made, stored (3MF is a zip already); each file is opened only when its
 * turn comes, one at a time. A failure then cuts the connection: the browser reports a failed
 * download instead of saving a broken zip.
 */
function sendZip(
  reply: FastifyReply,
  name: string,
  files: { path: string; open: () => Promise<string> }[],
) {
  const zip = new yazl.ZipFile();
  const out = zip.outputStream as Readable;
  zip.on("error", (e) => out.destroy(e));
  for (const f of files)
    zip.addReadStreamLazy(f.path, { compress: false }, (cb) =>
      f.open().then(
        (abs) => cb(null, createReadStream(abs)),
        (e) => cb(e, undefined as never),
      ),
    );
  zip.end();
  return attachment(reply, `${name}.zip`).type("application/zip").send(out);
}

/**
 * File manager for a project folder: every path is project-relative and checked by `projectPath`,
 * so nothing outside the folder is reachable. Each change re-scans the project right away.
 */
export const projectFilesRoutes =
  (
    db: Db,
    scanner: ProjectScanner,
    /** The hub roots' index: while the hub is on, uploads there are checked and versioned. */
    hubFiles?: HubFiles,
  ): FastifyPluginAsyncZod =>
  async (app) => {
    const hubRootOf = (rootId: string | null) =>
      (hubFiles && readPreferences(db).hubEnabled && hubRoots(db).find((r) => r.id === rootId)) ||
      null;
    // Raw stream, read by the upload route itself (Fastify's bodyLimit doesn't apply to it).
    app.addContentTypeParser("application/octet-stream", (_req, payload, done) =>
      done(null, payload),
    );

    /** The project and its folder through its root; the folder must still be inside it. */
    async function project(id: string) {
      const row = db.select().from(projects).where(eq(projects.id, id)).get();
      if (!row) throw new HttpError(404, "not_found", "Project not found");
      if (!row.rootId) throw new HttpError(404, "no_folder", "Project has no folder");
      const own = await projectDir(db, row);
      if (!own) throw new HttpError(403, "not_allowed", "Project folder is not in a project root");
      return { row, own, dir: own.dir };
    }

    /** Keeps the description link, cover, gallery picks and listings after a move (null: deleted). */
    async function changed(
      p: Awaited<ReturnType<typeof project>>,
      from?: string,
      to?: string | null,
    ) {
      if (from !== undefined && to !== undefined) {
        const { descriptionFile, coverFile, gallery } = p.row;
        const move = (path: string | null) => path && repath(path, from, to);
        const moveAll = (paths: string[]) => paths.map(move).filter((x): x is string => x !== null);
        const next = {
          descriptionFile: move(descriptionFile),
          coverFile: move(coverFile),
          gallery: { folders: moveAll(gallery.folders), images: moveAll(gallery.images) },
        };
        if (JSON.stringify(next) !== JSON.stringify({ descriptionFile, coverFile, gallery }))
          db.update(projects).set(next).where(eq(projects.id, p.row.id)).run();
        // Its listings follow the move too (ADR-0032); a deleted file's images go.
        repathPublications(db, p.row.id, (path) => repath(path, from, to));
      }
      await scanner.refresh(p.row);
    }

    app.get(
      "/:id/files",
      {
        schema: {
          params,
          querystring: projectFilesQuery,
          response: { 200: projectFilesListSchema, ...errors },
        },
      },
      async (req) => {
        const p = await project(req.params.id);
        const rel = req.query.path;
        const { abs, isDir } = await projectPath(p.dir, rel, "existing");
        if (!isDir) throw new HttpError(400, "not_a_directory", "Not a folder");
        const root = hubRootOf(p.row.rootId);
        const entries = await Promise.all(
          (await readEntries(abs))
            .filter((e) => !e.link && !isHidden(e.name))
            .map(async (e) => {
              const path = rel ? `${rel}/${e.name}` : e.name;
              // The hub's index hashes it (only a changed file is read): an upload over it sends it.
              const sha256 =
                root && e.type === "file"
                  ? await hubFiles?.hashOf(root, `${p.own.rel}/${path}`).catch(() => null)
                  : null;
              return {
                name: e.name,
                path,
                type: e.type,
                size: e.type === "file" ? e.size : 0,
                modifiedAt: e.mtime.toISOString(),
                ...(sha256 && { sha256 }),
              };
            }),
        );
        return { path: rel, entries };
      },
    );

    // One image of the folder (gallery), through the path guard; nothing but images is served.
    app.get(
      "/:id/files/image",
      { schema: { params, querystring: projectFilePathQuery, response: errors } },
      async (req, reply) => {
        const { path } = req.query;
        const row = db.select().from(projects).where(eq(projects.id, req.params.id)).get();
        if (row?.rootId && row.folder !== null && onDeviceRoot(db, row.rootId)) {
          // A device's gallery images came with its scan (also offline); other listed images are
          // pulled from the device.
          const listed = projectMetaSchema
            .parse(row.meta)
            .files.some((f) => f.path === path && f.kind === "image");
          if (!listed || !IMAGE_TYPES[extname(path).toLowerCase()])
            throw new HttpError(404, "not_found", "Image not found");
          const stored = scanner.deviceGalleryImage(row.rootId, row.folder, path);
          const abs = (await stat(stored).catch(() => null))
            ? stored
            : await projectFile(db, row, path);
          if (!abs) throw new HttpError(404, "not_found", "Image not found");
          return imageReply(reply, path).send(createReadStream(abs));
        }
        const { dir } = await project(req.params.id);
        const { abs, isDir } = await projectPath(dir, path, "existing");
        if (isDir || !IMAGE_TYPES[extname(path).toLowerCase()])
          throw new HttpError(404, "not_found", "Image not found");
        return imageReply(reply, path).send(createReadStream(abs));
      },
    );

    // A file, a folder as a zip, or "" the whole project folder; for anyone who sees the project.
    // Not `/:id/file`: that serves only what the scan listed, while a hub root lists the real folder.
    app.get(
      "/:id/files/download",
      { schema: { params, querystring: projectFilesQuery, response: errors } },
      async (req, reply) => {
        const rel = req.query.path;
        const row = db.select().from(projects).where(eq(projects.id, req.params.id)).get();
        const name = (path: string) => path.split("/").pop() || (row?.name ?? "project");
        if (row?.rootId && row.folder !== null && onDeviceRoot(db, row.rootId)) {
          // Only what its device's last scan listed can be pulled.
          segments(rel, true);
          const listed = projectMetaSchema
            .parse(row.meta)
            .files.filter((f) => f.kind !== "shortcut");
          const pull = async (path: string) => {
            const abs = await projectFile(db, row, path);
            if (!abs) throw new HttpError(404, "path_not_found", "Path not found");
            return abs;
          };
          if (listed.some((f) => f.path === rel))
            return sendFile(reply, await pull(rel), name(rel));
          const files = listed.filter((f) => !rel || f.path.startsWith(`${rel}/`));
          const first = files[0];
          if (!first) throw new HttpError(404, "path_not_found", "Path not found");
          // An offline device fails here, as a normal error before the first byte.
          await pull(first.path);
          return sendZip(
            reply,
            name(rel || row.folder),
            files.map((f) => ({
              path: rel ? f.path.slice(rel.length + 1) : f.path,
              open: () => pull(f.path),
            })),
          );
        }
        const p = await project(req.params.id);
        const { abs, isDir } = await projectPath(p.dir, rel, "existing");
        if (!isDir) return sendFile(reply, abs, name(rel));
        const files = await walk(abs, "");
        return sendZip(
          reply,
          name(rel || p.own.rel),
          files.map((f) => ({ path: f.path, open: async () => f.abs })),
        );
      },
    );

    app.post(
      "/:id/files/folders",
      {
        schema: {
          params,
          body: projectFolderCreateSchema,
          response: { 201: projectFilePathSchema, ...errors },
        },
      },
      async (req, reply) => {
        const p = await project(req.params.id);
        const { abs } = await projectPath(p.dir, req.body.path, "new");
        await os(mkdir(abs));
        await changed(p);
        return reply.status(201).send({ path: req.body.path });
      },
    );

    /**
     * Streams the raw body (no body at all, an empty file, arrives as undefined) to `tmp`, capped;
     * returns its sha256.
     */
    async function receive(body: unknown, tmp: string, maxMb: number) {
      const max = maxMb * MB;
      const hash = createHash("sha256");
      let seen = 0;
      await os(
        pipeline(
          body instanceof Readable ? body : Readable.from([]),
          async function* (chunks: AsyncIterable<Buffer>) {
            // ponytail: past the cap the rest is read and dropped (throwing here would cut the
            // connection, so the client never sees the 413). Only bodies without a
            // Content-Length get this far; browsers always send one for a File.
            for await (const chunk of chunks) {
              seen += chunk.length;
              if (seen > max) continue;
              hash.update(chunk);
              yield chunk;
            }
          },
          createWriteStream(tmp, { flags: "wx" }),
        ),
      );
      if (seen > max) throw tooLarge(maxMb);
      return hash.digest("hex");
    }

    /**
     * The Sync conflict alert for an upload into a device root kept as `copy`; `file` and `copy`
     * relative to the root, as for a hub root.
     */
    const conflictAlert = (row: Project, file: string, copy: string, user: string) =>
      raise(db, {
        kind: "hub_conflict",
        severity: "warning",
        module: "hub",
        task: `hub:${row.rootId}`,
        entityType: "device_file",
        entityId: `${row.rootId}:${copy}`,
        context: { projectId: row.id, name: row.name, file, copy, user },
      });

    // One file per request: the raw body is the file. Streams to a hidden temp file next to the
    // target, then renames it over, so a failed or too large upload never leaves half a file.
    // While the hub is on (and always on a device root) it is checked against `base`, the hash
    // the page listed: a file changed since is never overwritten, the upload becomes a conflict
    // copy beside it.
    app.put(
      "/:id/files/content",
      {
        schema: {
          params,
          querystring: projectUploadQuery,
          response: { 200: projectUploadResultSchema, 201: projectUploadResultSchema, ...errors },
        },
      },
      async (req, reply) => {
        const { path, replace, base } = req.query;
        const maxMb = readPreferences(db).projectUploadMaxMb;
        if (Number(req.headers["content-length"] ?? 0) > maxMb * MB) throw tooLarge(maxMb);
        const by = req.user?.displayName ?? "web";

        const row = db.select().from(projects).where(eq(projects.id, req.params.id)).get();
        if (row?.rootId && row.folder !== null && onDeviceRoot(db, row.rootId)) {
          // Its connector writes it, inside its root; the device must be online.
          segments(path);
          const listed = projectMetaSchema.parse(row.meta).files.some((f) => f.path === path);
          if (listed && replace !== "true")
            throw new HttpError(409, "path_exists", "Path already exists");
          const root = listRoots(db).find((r) => r.id === row.rootId);
          const files = deviceFilesOf(db);
          if (!root || !files.online(root))
            throw new HttpError(409, "device_offline", "The device is offline");
          const tmp = await files.partFile();
          try {
            const sha256 = await receive(req.body, tmp, maxMb);
            const prefs = readPreferences(db);
            const done = await files.write(root, `${row.folder}/${path}`, tmp, {
              sha256,
              base: base ?? null,
              by,
              keep: prefs.hubVersions ? prefs.hubVersionsKeep : 0,
            });
            if (done.status === "conflict") {
              conflictAlert(row, `${row.folder}/${path}`, done.path, by);
              const copy = done.path.slice(row.folder.length + 1);
              return reply.status(200).send({ path: copy, conflict: true });
            }
            return reply.status(listed ? 200 : 201).send({ path });
          } finally {
            await rm(tmp, { force: true });
          }
        }

        const p = await project(req.params.id);
        let abs: string;
        let replaced = false;
        try {
          abs = (await projectPath(p.dir, path, "new")).abs;
        } catch (e) {
          if (!(replace === "true" && e instanceof HttpError && e.code === "path_exists")) throw e;
          const existing = await projectPath(p.dir, path, "existing");
          if (existing.isDir) throw e;
          abs = existing.abs;
          replaced = true;
        }

        const tmp = join(dirname(abs), `.${randomUUID()}.upload`);
        const hubRoot = hubRootOf(p.row.rootId);
        let copy: string | null = null;
        try {
          const sha256 = await receive(req.body, tmp, maxMb);
          if (hubRoot && hubFiles) {
            const rel = `${p.own.rel}/${path}`;
            const done = await hubFiles.webUpload(
              req.user,
              by,
              hubRoot,
              rel,
              base ?? null,
              sha256,
              tmp,
            );
            if (done.status === "conflict") copy = done.path.slice(p.own.rel.length + 1);
          } else await os(rename(tmp, abs));
        } finally {
          await rm(tmp, { force: true });
        }
        await changed(p);
        if (copy) return reply.status(200).send({ path: copy, conflict: true });
        return reply.status(replaced ? 200 : 201).send({ path });
      },
    );

    app.post(
      "/:id/files/move",
      {
        schema: {
          params,
          body: projectFileMoveSchema,
          response: { 200: projectFilePathSchema, ...errors },
        },
      },
      async (req) => {
        const p = await project(req.params.id);
        const { from, to } = req.body;
        if (to === from || to.startsWith(`${from}/`))
          throw new HttpError(400, "invalid_move", "A folder can't be moved into itself");
        const src = await projectPath(p.dir, from, "existing");
        let dest: string;
        try {
          dest = (await projectPath(p.dir, to, "new")).abs;
        } catch (e) {
          // Only a change of letter case may "exist" already: it is the same file.
          const target = join(p.dir, ...segments(to));
          if (
            !(e instanceof HttpError && e.code === "path_exists") ||
            from.toLowerCase() !== to.toLowerCase() ||
            !(await sameFile(src.abs, target))
          )
            throw e;
          dest = target;
        }
        await os(rename(src.abs, dest));
        await changed(p, from, to);
        return { path: to };
      },
    );

    // Moves into the root's trash; `GET/DELETE /trash` show and empty it.
    app.delete(
      "/:id/files",
      {
        schema: {
          params,
          querystring: projectFilePathQuery,
          response: { 204: z.null(), ...errors },
        },
      },
      async (req, reply) => {
        const p = await project(req.params.id);
        const { path } = req.query;
        await projectPath(p.dir, path, "existing");
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        await p.own.fs.trash(`${p.own.rel}/${path}`, `${stamp}_${basename(p.dir)}/${path}`);
        await changed(p, req.query.path, null);
        return reply.status(204).send(null);
      },
    );

    /** The trash folders of the roots `user` may edit (ADR-0014): only those are shown and emptied. */
    const trashDirs = async (user: Rights | undefined) => {
      const dirs: string[] = [];
      for (const r of listRoots(db)) {
        if (!mayEditRoot(user, rootRule(db, r))) continue;
        const real = await rootFs(db, r).local("");
        if (real) dirs.push(join(real, TRASH_DIR));
      }
      return dirs;
    };

    app.get("/trash", { schema: { response: { 200: projectTrashSchema } } }, async (req) => {
      let items = 0;
      let bytes = 0;
      for (const dir of await trashDirs(req.user)) {
        items += (await readdir(dir).catch(() => [])).length;
        for (const d of await readdir(dir, { withFileTypes: true, recursive: true }).catch(
          () => [],
        ))
          if (d.isFile())
            bytes += (await stat(join(d.parentPath, d.name)).catch(() => null))?.size ?? 0;
      }
      return { items, bytes };
    });

    app.delete("/trash", { schema: { response: { 204: z.null() } } }, async (req, reply) => {
      // rm never follows links, so a trash folder that is a link only loses the link.
      for (const dir of await trashDirs(req.user))
        await os(rm(dir, { recursive: true, force: true }));
      return reply.status(204).send(null);
    });
  };
