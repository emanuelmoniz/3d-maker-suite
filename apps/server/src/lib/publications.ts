import {
  type ProjectMeta,
  type PublicationForChecks,
  type PublishedFile,
  type PublishFacts,
  projectMetaSchema,
  publicationFieldsSchema,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { fingerprint, sameAsScanned, stateOf } from "../projects/fingerprint.ts";
import { onDeviceRoot, projectFile } from "../projects/rootFs.ts";

/** Publishing (ADR-0032): what a listing reads of its project. Nothing is written back to it. */

const { prints, projects, publicationImages, publications, taggings, tags } = schema;
type Project = typeof projects.$inferSelect;
export type PublicationRow = typeof publications.$inferSelect;

export const metaOf = (project: Pick<Project, "meta">): ProjectMeta => {
  const parsed = projectMetaSchema.safeParse(project.meta);
  return parsed.success ? parsed.data : projectMetaSchema.parse({});
};

/** The project's tag names, in name order. */
const projectTags = (db: Db, projectId: string) =>
  db
    .select({ name: tags.name })
    .from(taggings)
    .innerJoin(tags, eq(tags.id, taggings.tagId))
    .where(and(eq(taggings.entityType, "project"), eq(taggings.entityId, projectId)))
    .orderBy(asc(tags.name))
    .all()
    .map((t) => t.name);

/**
 * A new listing of `project` on `platform`: its name, its info, its tags, its main model and its
 * cover (role `cover`), as `insert` values with the image rows.
 */
export function newListing(db: Db, project: Project, platform: string) {
  const fields = publicationFieldsSchema.parse({
    title: project.name,
    description: project.description,
    tags: projectTags(db, project.id),
    files: project.filePath ? [project.filePath] : [],
  });
  const images = project.coverFile
    ? [{ path: project.coverFile, role: "cover" as const, sort: 0 }]
    : [];
  return { values: { ...fields, projectId: project.id, platform }, images };
}

/** The checks' facts of a project: its files and models (its last scan) and its good prints. */
export function factsOf(db: Db, project: Project): PublishFacts {
  const meta = metaOf(project);
  const successfulPrints =
    db
      .select({ n: count() })
      .from(prints)
      .where(
        and(
          eq(prints.projectId, project.id),
          eq(prints.outcome, "success"),
          isNull(prints.archivedAt),
        ),
      )
      .get()?.n ?? 0;
  return {
    files: meta.files,
    models: meta.models.map((m) => ({ file: m.file, designTitle: m.designTitle })),
    successfulPrints,
  };
}

/** A listing's images, in their order. */
export const imagesOf = (db: Db, publicationId: string) =>
  db
    .select({
      path: publicationImages.path,
      role: publicationImages.role,
      sort: publicationImages.sort,
      width: publicationImages.width,
      height: publicationImages.height,
    })
    .from(publicationImages)
    .where(eq(publicationImages.publicationId, publicationId))
    .orderBy(asc(publicationImages.sort), asc(publicationImages.path))
    .all();

/** The listing as the checks read it. */
export const forChecks = (
  row: PublicationRow,
  images: ReturnType<typeof imagesOf>,
): PublicationForChecks => ({
  uploadType: row.uploadType,
  sourceLink: row.sourceLink,
  title: row.title,
  description: row.description,
  tags: row.tags,
  category: row.category,
  licence: row.licence,
  visibility: row.visibility,
  files: row.files,
  withProfile: row.withProfile,
  profileFile: row.profileFile,
  profileTitle: row.profileTitle,
  profileDescription: row.profileDescription,
  options: row.options,
  confirmations: row.confirmations,
  url: row.url,
  images: images.map(({ path, role, width, height }) => ({ path, role, width, height })),
});

/** The files a published listing hands over: its models and, with a profile, the profile's file. */
const handedOver = (row: Pick<PublicationRow, "files" | "withProfile" | "profileFile">) => [
  ...new Set([...row.files, ...(row.withProfile && row.profileFile ? [row.profileFile] : [])]),
];

/**
 * The fingerprints of the files a listing hands over, taken when it is marked published. A device
 * root's come from its last scan (nothing is pulled); a file that can't be found is left out.
 */
export async function publishedFilesOf(
  db: Db,
  project: Project,
  row: Pick<PublicationRow, "files" | "withProfile" | "profileFile">,
): Promise<PublishedFile[]> {
  const device = onDeviceRoot(db, project.rootId);
  const meta = metaOf(project);
  const out: PublishedFile[] = [];
  for (const path of handedOver(row)) {
    if (device) {
      const f = meta.files.find((x) => x.path === path);
      if (f?.mtime !== undefined)
        out.push({ path, size: f.size, mtime: f.mtime, sha256: f.sha256 ?? "" });
      continue;
    }
    const abs = await projectFile(db, project, path).catch(() => null);
    const fp = abs ? await fingerprint(abs) : null;
    if (fp) out.push({ path, size: fp.fileSize, mtime: fp.fileMtimeMs, sha256: fp.fileSha256 });
  }
  return out;
}

/**
 * Whether a file of `publishedFiles` is gone or differs: `stateOf` on this server's files; a
 * workstation's by its last scan (`sameAsScanned`, then its hash), so an offline one isn't changed.
 */
export async function filesChanged(db: Db, project: Project, row: PublicationRow) {
  if (!row.publishedAt) return false;
  const device = onDeviceRoot(db, project.rootId);
  const meta = metaOf(project);
  for (const f of row.publishedFiles) {
    const saved = { fileSize: f.size, fileMtimeMs: f.mtime, fileSha256: f.sha256 };
    if (device) {
      const seen = meta.files.find((x) => x.path === f.path);
      if (!seen) return true;
      if (sameAsScanned(seen, saved)) continue;
      if (!seen.sha256 || !f.sha256 || seen.sha256 !== f.sha256) return true;
      continue;
    }
    const abs = await projectFile(db, project, f.path).catch(() => null);
    if (!abs || (await stateOf(abs, saved)) !== "ok") return true;
  }
  return false;
}

/**
 * After a file or folder of a project moved (`move` gives a path's new place, null: deleted): its
 * listings follow it. A deleted file's image rows go; a deleted model leaves the lists.
 */
export function repathPublications(
  db: Db,
  projectId: string,
  move: (path: string) => string | null,
) {
  const rows = db.select().from(publications).where(eq(publications.projectId, projectId)).all();
  if (!rows.length) return;
  const moveAll = (paths: string[]) => paths.map(move).filter((x): x is string => x !== null);
  db.transaction((tx) => {
    for (const row of rows) {
      const next = {
        files: moveAll(row.files),
        profileFile: row.profileFile && move(row.profileFile),
        // A deleted file keeps its old path: it is gone, so the listing is changed.
        publishedFiles: row.publishedFiles.map((f) => ({ ...f, path: move(f.path) ?? f.path })),
      };
      if (
        JSON.stringify(next) !==
        JSON.stringify({
          files: row.files,
          profileFile: row.profileFile,
          publishedFiles: row.publishedFiles,
        })
      )
        tx.update(publications).set(next).where(eq(publications.id, row.id)).run();
      const images = tx
        .select()
        .from(publicationImages)
        .where(eq(publicationImages.publicationId, row.id))
        .all();
      for (const image of images) {
        const path = move(image.path);
        if (path === image.path) continue;
        if (path === null)
          tx.delete(publicationImages).where(eq(publicationImages.id, image.id)).run();
        else
          tx.update(publicationImages)
            .set({ path })
            .where(eq(publicationImages.id, image.id))
            .run();
      }
    }
  });
}
