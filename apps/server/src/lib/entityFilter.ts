import { type EntityFilter, hasLevel, type PermissionModule } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, type SQLWrapper, sql } from "drizzle-orm";
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";
import { projectVisible, type Rights } from "./auth.ts";
import { printerLabel, printerModelLabel, projectLabel } from "./catalog.ts";

const {
  brands,
  clients,
  filamentBrands,
  filamentMaterials,
  filamentNames,
  printerModels,
  projects,
  printers,
  tags,
} = schema;

/** A list query key that takes ids of another table (`?clientId=a,b`, or `?clientId=~ana`). */
export type EntityKind =
  | "client"
  | "project"
  | "printer"
  | "printerModel"
  | "brand"
  | "filamentBrand"
  | "filamentMaterial"
  | "filamentName"
  | "tag";

/** What an `entity` filter matches on: the row's shown name, and the read of its module. */
const NAMES: Record<
  EntityKind,
  { table: SQLiteTable & { id: SQLiteColumn }; name: SQLWrapper; module?: PermissionModule }
> = {
  client: { table: clients, name: clients.name, module: "costs" },
  project: { table: projects, name: projectLabel, module: "projects" },
  printer: { table: printers, name: printerLabel, module: "printers" },
  printerModel: { table: printerModels, name: printerModelLabel, module: "catalog" },
  brand: { table: brands, name: brands.name, module: "catalog" },
  filamentBrand: { table: filamentBrands, name: filamentBrands.name, module: "catalog" },
  filamentMaterial: { table: filamentMaterials, name: filamentMaterials.name, module: "catalog" },
  filamentName: { table: filamentNames, name: filamentNames.name, module: "catalog" },
  // Anyone reads the tags (ADR-0016), so a tag needs no module.
  tag: { table: tags, name: tags.name },
};

/** The ids of the rows whose name holds `text` (any case, archived too), among what the user may read. */
function idsOf(db: Db, user: Rights | undefined, kind: EntityKind, text: string): string[] {
  const { table, name, module } = NAMES[kind];
  // Without the read of its module a text matches nothing: no hidden name may be guessed.
  if (module && user && !user.rights.admin && !hasLevel(user.rights.permissions, module, "read"))
    return [];
  return db
    .select({ id: table.id })
    .from(table)
    .where(
      and(
        sql`instr(lower(${name}), lower(${text})) > 0`,
        // A project's name is only guessed for a project they see.
        kind === "project" ? projectVisible(user) : undefined,
      ),
    )
    .all()
    .map((r) => r.id as string);
}

/**
 * A list query's `entity` filters, resolved to ids: a text becomes the ids of the rows it matches,
 * so the query reads like an id list everywhere else. No user (accounts off) or an admin matches all.
 */
export function withEntities<T extends object, E extends Record<string, EntityKind>>(
  db: Db,
  user: Rights | undefined,
  q: T,
  entities: E,
): T & Partial<Record<Extract<keyof T, keyof E>, string[]>> {
  const values = q as Record<string, EntityFilter | undefined>;
  const ids: Record<string, string[] | undefined> = {};
  for (const [key, kind] of Object.entries(entities)) {
    const v = values[key];
    ids[key] = v == null ? undefined : Array.isArray(v) ? v : idsOf(db, user, kind, v.contains);
  }
  return { ...q, ...ids } as T & Partial<Record<Extract<keyof T, keyof E>, string[]>>;
}
