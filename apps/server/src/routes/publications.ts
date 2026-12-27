import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import {
  apiErrorSchema,
  type ImageRole,
  type Publication,
  publicationCreateResultSchema,
  publicationCreateSchema,
  publicationListItemSchema,
  publicationPatchSchema,
  publicationSchema,
  publicationStatus,
  publishPlatformSchema,
  runChecks,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { publishPlatforms } from "../integrations/registry.ts";
import { projectAccessOf, type Rights, visibleProjects } from "../lib/auth.ts";
import {
  factsOf,
  filesChanged,
  forChecks,
  imagesOf,
  metaOf,
  newListing,
  type PublicationRow,
  publishedFilesOf,
} from "../lib/publications.ts";
import { sendZip } from "../lib/sendZip.ts";
import { projectPath } from "../projects/paths.ts";
import { onDeviceRoot, projectDir, projectFile } from "../projects/rootFs.ts";

/** A project's listings on the publishing platforms (ADR-0032), with the rights of Projects. */

const { projects, publicationImages, publications } = schema;
type Project = typeof projects.$inferSelect;
const params = z.object({ id: z.uuid() });
const errors = { 400: apiErrorSchema, 403: apiErrorSchema, 404: apiErrorSchema };

const notFound = () => new HttpError(404, "not_found", "Listing not found");
const readOnly = () => new HttpError(403, "forbidden", "This project is download-only for you");

/** Each role's first number in the zip, with room for several of its images (`02`…`09` photos). */
const IMAGE_ORDER: Record<ImageRole, [number, string]> = {
  cover: [1, "cover"],
  photo: [2, "photo"],
  profilePhoto: [10, "profile-photo"],
  render: [20, "render"],
};

/**
 * A listing's images as zip names, by role and order (`01-cover.jpg`, `02-photo.jpg`,
 * `10-profile-photo.jpg`, `20-render.png`): the same file under two roles keeps both names.
 */
function imageNames(images: { path: string; role: ImageRole }[]) {
  const seen = new Map<ImageRole, number>();
  return images.map((image) => {
    const [base, label] = IMAGE_ORDER[image.role];
    const n = (seen.get(image.role) ?? 0) + 1;
    seen.set(image.role, n);
    return `images/${String(base + n - 1).padStart(2, "0")}-${label}${extname(image.path).toLowerCase()}`;
  });
}

/** The listing's texts as Markdown: its title, tags, description and print profile. */
function listingMd(row: PublicationRow) {
  const lines = [`# ${row.title}`, ""];
  if (row.tags.length) lines.push(`Tags: ${row.tags.join(", ")}`, "");
  if (row.description) lines.push("## Description", "", row.description, "");
  if (row.withProfile && row.profileFile) {
    lines.push("## Print profile", "", `### ${row.profileTitle ?? basename(row.profileFile)}`, "");
    if (row.profileDescription) lines.push(row.profileDescription, "");
  }
  return lines.join("\n");
}

export const publicationsRoutes =
  (db: Db, platforms = publishPlatforms()): FastifyPluginAsyncZod =>
  async (app) => {
    const platformOf = (id: string) => platforms.find((p) => p.id === id);
    const projectOf = (id: string) =>
      db.select().from(projects).where(eq(projects.id, id)).get() as Project;

    /** The listing and its project, as far as the caller sees it: hidden is a 404. */
    function load(id: string, user: Rights | undefined, write = false) {
      const row = db.select().from(publications).where(eq(publications.id, id)).get();
      if (!row) throw notFound();
      const access = projectAccessOf(db, user, row.projectId);
      if (access === "none") throw notFound();
      if (write && access !== "edit") throw readOnly();
      return { row, project: projectOf(row.projectId), canEdit: access === "edit" };
    }

    /** Its checks and status. */
    async function judge(row: PublicationRow, project: Project) {
      const images = imagesOf(db, row.id);
      const platform = platformOf(row.platform);
      const checks = platform
        ? runChecks(platform, forChecks(row, images), factsOf(db, project))
        : [];
      const status = publicationStatus(
        checks,
        row.publishedAt,
        await filesChanged(db, project, row),
      );
      return { images, checks, status };
    }

    async function view(id: string, user: Rights | undefined): Promise<Publication> {
      const { row, project, canEdit } = load(id, user);
      return { ...row, ...(await judge(row, project)), canEdit };
    }

    app.get(
      "/platforms",
      { schema: { response: { 200: z.array(publishPlatformSchema) } } },
      async () => platforms,
    );

    app.get(
      "/",
      { schema: { response: { 200: z.array(publicationListItemSchema) } } },
      async (req) => {
        const rows = db
          .select({ row: publications, project: projects })
          .from(publications)
          .innerJoin(projects, eq(projects.id, publications.projectId))
          .where(and(isNull(projects.archivedAt), visibleProjects(req.user)))
          .orderBy(desc(publications.updatedAt))
          .all();
        // One access check per project, however many listings it has.
        const access = new Map<string, boolean>();
        const canEdit = (projectId: string) => {
          if (!access.has(projectId))
            access.set(projectId, projectAccessOf(db, req.user, projectId) === "edit");
          return access.get(projectId) as boolean;
        };
        return Promise.all(
          rows.map(async ({ row, project }) => {
            const { checks, status } = await judge(row, project);
            return {
              id: row.id,
              projectId: project.id,
              projectNumber: project.number,
              projectName: project.name,
              platform: row.platform,
              title: row.title,
              status,
              todo: checks.filter((c) => c.level === "required" && c.state !== "ok").length,
              url: row.url,
              publishedAt: row.publishedAt,
              updatedAt: row.updatedAt,
              canEdit: canEdit(project.id),
            };
          }),
        );
      },
    );

    app.post(
      "/",
      {
        schema: {
          body: publicationCreateSchema,
          response: { 201: publicationCreateResultSchema, ...errors },
        },
      },
      async (req, reply) => {
        const { platform, projectIds } = req.body;
        if (!platformOf(platform))
          throw new HttpError(400, "unknown_platform", "Unknown publishing platform");
        const ids = [...new Set(projectIds)];
        const found = db.select().from(projects).where(inArray(projects.id, ids)).all();
        for (const id of ids) {
          const access = found.some((p) => p.id === id)
            ? projectAccessOf(db, req.user, id)
            : "none";
          if (access === "none") throw new HttpError(404, "not_found", "Project not found");
          if (access !== "edit") throw readOnly();
        }
        const existing = new Set(
          db
            .select({ projectId: publications.projectId })
            .from(publications)
            .where(and(eq(publications.platform, platform), inArray(publications.projectId, ids)))
            .all()
            .map((r) => r.projectId),
        );
        // In the order asked for.
        const listings = ids
          .filter((id) => !existing.has(id))
          .map((id) => newListing(db, found.find((p) => p.id === id) as Project, platform));
        const created: string[] = [];
        db.transaction((tx) => {
          for (const { values, images } of listings) {
            const row = tx.insert(publications).values(values).returning().get();
            if (images.length)
              tx.insert(publicationImages)
                .values(images.map((i) => ({ ...i, publicationId: row.id })))
                .run();
            created.push(row.id);
          }
        });
        return reply.status(201).send({ created, skipped: ids.filter((id) => existing.has(id)) });
      },
    );

    app.get(
      "/:id",
      { schema: { params, response: { 200: publicationSchema, ...errors } } },
      async (req) => view(req.params.id, req.user),
    );

    /**
     * Everything the site's form needs, as a zip named after the project: `models/` (the listing's
     * files and the profile's), `images/` by role and order, and `listing.md`. Every path goes
     * through the project's files guard; a file that is gone answers before the first byte.
     */
    app.get(
      "/:id/download",
      { schema: { params, response: { ...errors, 409: apiErrorSchema } } },
      async (req, reply) => {
        const { row, project } = load(req.params.id, req.user);
        const models = [
          ...new Set([
            ...row.files,
            ...(row.withProfile && row.profileFile ? [row.profileFile] : []),
          ]),
        ];
        const images = imagesOf(db, row.id);
        const names = imageNames(images);
        const paths = [...models, ...images.map((i) => i.path)];
        const open = new Map<string, () => Promise<string>>();
        const missing: string[] = [];
        if (
          project.rootId !== null &&
          project.folder !== null &&
          onDeviceRoot(db, project.rootId)
        ) {
          // Only what its device's last scan listed can be pulled.
          const listed = metaOf(project).files.filter((f) => f.kind !== "shortcut");
          for (const path of paths) {
            if (!listed.some((f) => f.path === path)) {
              missing.push(path);
              continue;
            }
            open.set(path, async () => {
              const abs = await projectFile(db, project, path);
              if (!abs) throw new HttpError(404, "path_not_found", "Path not found");
              return abs;
            });
          }
          // An offline device fails here, as a normal error before the first byte.
          const first = paths[0];
          if (first && !missing.length) await open.get(first)?.();
        } else {
          // Null when the project has no folder in a root: its files are all missing.
          const own = await projectDir(db, project);
          for (const path of paths) {
            if (!own) {
              missing.push(path);
              continue;
            }
            try {
              const { abs, isDir } = await projectPath(own.dir, path, "existing");
              if (isDir) missing.push(path);
              else open.set(path, async () => abs);
            } catch (e) {
              if (!(e instanceof HttpError && e.code === "path_not_found")) throw e;
              missing.push(path);
            }
          }
        }
        if (missing.length)
          throw new HttpError(409, "files_missing", "Some of the listing's files are missing", {
            missing,
          });

        // `listing.md` is made here, not read: a temp file the zip streams when its turn comes.
        const tmp = await mkdtemp(join(tmpdir(), "publication-"));
        const md = join(tmp, "listing.md");
        await writeFile(md, listingMd(row));
        reply.raw.on("close", () => void rm(tmp, { recursive: true, force: true }));
        return sendZip(reply, project.name, [
          ...models.map((path) => ({
            path: `models/${basename(path)}`,
            open: open.get(path) as () => Promise<string>,
          })),
          ...images.map((image, i) => ({
            path: names[i] as string,
            open: open.get(image.path) as () => Promise<string>,
          })),
          { path: "listing.md", open: async () => md },
        ]);
      },
    );

    /** Marks the listing published now: its address (kept when left out) and its files' hashes. */
    app.post(
      "/:id/published",
      {
        schema: {
          params,
          body: z.object({ url: z.httpUrl().optional() }).nullish(),
          response: { 200: publicationSchema, ...errors },
        },
      },
      async (req) => {
        const { row, project } = load(req.params.id, req.user, true);
        const { url } = req.body ?? {};
        const set: Partial<PublicationRow> = {
          publishedAt: new Date().toISOString(),
          publishedFiles: await publishedFilesOf(db, project, row),
          updatedAt: new Date().toISOString(),
        };
        if (url !== undefined) set.url = url;
        // Again after a change: the new version is on the site, so it is published again.
        db.update(publications).set(set).where(eq(publications.id, row.id)).run();
        return view(row.id, req.user);
      },
    );

    /** Takes the mark away and keeps the address. */
    app.delete(
      "/:id/published",
      { schema: { params, response: { 200: publicationSchema, ...errors } } },
      async (req) => {
        load(req.params.id, req.user, true);
        db.update(publications)
          .set({
            publishedAt: null,
            publishedFiles: [],
            updatedAt: new Date().toISOString(),
          })
          .where(eq(publications.id, req.params.id))
          .run();
        return view(req.params.id, req.user);
      },
    );

    app.patch(
      "/:id",
      {
        schema: {
          params,
          body: publicationPatchSchema,
          response: { 200: publicationSchema, ...errors },
        },
      },
      async (req) => {
        const { row, project } = load(req.params.id, req.user, true);
        const { images, published, ...fields } = req.body;
        const next = { ...row, ...fields };
        const set: Partial<PublicationRow> = { ...fields };
        if (published === true) {
          set.publishedAt = new Date().toISOString();
          set.publishedFiles = await publishedFilesOf(db, project, next);
        } else if (published === false) {
          set.publishedAt = null;
          set.publishedFiles = [];
        }
        db.transaction((tx) => {
          if (Object.keys(set).length || images)
            tx.update(publications)
              .set({ ...set, updatedAt: new Date().toISOString() })
              .where(eq(publications.id, row.id))
              .run();
          if (images) {
            tx.delete(publicationImages).where(eq(publicationImages.publicationId, row.id)).run();
            if (images.length)
              tx.insert(publicationImages)
                .values(images.map((i, sort) => ({ ...i, sort, publicationId: row.id })))
                .run();
          }
        });
        return view(row.id, req.user);
      },
    );

    app.delete(
      "/:id",
      { schema: { params, response: { 204: z.null(), ...errors } } },
      async (req, reply) => {
        load(req.params.id, req.user, true);
        db.delete(publications).where(eq(publications.id, req.params.id)).run();
        return reply.status(204).send(null);
      },
    );
  };
