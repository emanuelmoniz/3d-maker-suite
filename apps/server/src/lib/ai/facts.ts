import { projectMetaSchema } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, asc, eq, sql } from "drizzle-orm";

// ADR-0031 (6.9.0 Step 3): the only facts about a project a model may get. Each field is picked by
// name below, never by spreading a row: clients, quotes, orders, costs, notes, the owner, users,
// folders, file paths and serials never leave the app.

export interface PlateFacts {
  name: string | null;
  printTimeSeconds: number | null;
  grams: number | null;
  filaments: { type: string | null; color: string | null }[];
  multicolor: boolean;
}

export interface ProjectFacts {
  name: string;
  description: string | null;
  tags: string[];
  materials: string[];
  /** Per model (3MF), its plates; the file itself is not named. */
  models: { plates: PlateFacts[] }[];
}

/** The project's facts, or null when there is no such project. */
export function projectFacts(db: Db, id: string): ProjectFacts | null {
  const { projects, tags, taggings } = schema;
  const row = db
    .select({ name: projects.name, description: projects.description, meta: projects.meta })
    .from(projects)
    .where(eq(projects.id, id))
    .get();
  if (!row) return null;
  const tagNames = db
    .select({ name: tags.name })
    .from(taggings)
    .innerJoin(tags, eq(tags.id, taggings.tagId))
    .where(and(eq(taggings.entityType, "project"), eq(taggings.entityId, id)))
    .orderBy(asc(tags.name))
    .all()
    .map((t) => t.name);
  const meta = projectMetaSchema.safeParse(row.meta);
  const models = meta.success ? meta.data.models : [];
  return {
    name: row.name,
    description: row.description?.trim() || null,
    tags: tagNames,
    materials: meta.success ? [...meta.data.materials] : [],
    models: models.map((m) => ({
      plates: m.plates.map((p) => ({
        name: p.name,
        printTimeSeconds: p.printTimeSeconds,
        grams: p.weightGrams,
        filaments: p.filaments.map((f) => ({ type: f.type, color: f.color })),
        multicolor: p.multicolor,
      })),
    })),
  };
}

/**
 * The tag names `projectTags` prefers: only tags that can be used on projects (6.9.0 Step 5g), so a
 * tag for users or quotes never goes to a model.
 */
export const tagNames = (db: Db) =>
  db
    .select({ name: schema.tags.name })
    .from(schema.tags)
    .where(
      sql`EXISTS (SELECT 1 FROM json_each(${schema.tags.entityTypes}) WHERE value = 'project')`,
    )
    .orderBy(asc(schema.tags.name))
    .all()
    .map((t) => t.name);
