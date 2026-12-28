import {
  apiErrorSchema,
  hasLevel,
  type ImportValues,
  type Spool,
  type SpoolBatchLine,
  spoolBatchResultSchema,
  spoolBatchSchema,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { HttpError } from "../errors.ts";
import { filamentColorImport } from "../import/filamentColors.ts";
import { filamentCatalogRows } from "../integrations/catalogRows.ts";
import type { FilamentCopies } from "../integrations/filamentCopy.ts";
import { canReference } from "../lib/archive.ts";
import {
  filamentBrandIdFor,
  filamentMaterialIdFor,
  idByName,
  spoolColumns,
} from "../lib/catalog.ts";
import type { SessionUser } from "../lib/session.ts";
import { createSpool } from "../lib/spools.ts";
import { normalized } from "./filamentCodes.ts";

const {
  filamentBrands,
  filamentCodes,
  filamentColors,
  filamentMaterials,
  filamentNames,
  importSnapshots,
  spools,
} = schema;

/** The default weight of a new spool in a batch: whatever the box says, 1 kg (the user's decision). */
const DEFAULT_GRAMS = 1000;

/** A Catalog color as a spool takes it over. */
type ColorValues = {
  id: string;
  nameId: string;
  brandId: string | null;
  materialId: string;
  name: string;
  colorName: string;
  colorHex: string;
};

/** What a batch changed besides its spools. */
type Counts = { colorsCreated: number; codesAdded: number; colorsUpdated: number };

/** No user = the no-users mode, which may do everything. */
const mayManageCatalog = (user: SessionUser | undefined) =>
  !user || user.rights.admin || hasLevel(user.rights.permissions, "catalog", "manage");

const nocase = (column: SQLiteColumn, text: string) => sql`${column} = ${text} COLLATE NOCASE`;

/** The active Catalog color with that id, as a spool takes it over; null when none. */
function colorById(db: Db, id: string): ColorValues | null {
  const row = db
    .select({
      id: filamentColors.id,
      nameId: filamentColors.nameId,
      brandId: filamentNames.brandId,
      materialId: filamentNames.materialId,
      name: filamentNames.name,
      colorName: filamentColors.colorName,
      colorHex: filamentColors.colorHex,
    })
    .from(filamentColors)
    .innerJoin(filamentNames, eq(filamentColors.nameId, filamentNames.id))
    .where(and(eq(filamentColors.id, id), isNull(filamentColors.archivedAt)))
    .get();
  return row ?? null;
}

/** The active color of that name row and color name (ignoring case), if there is one. */
function colorOfName(db: Db, nameId: string, colorName: string): ColorValues | null {
  const row = db
    .select({ id: filamentColors.id })
    .from(filamentColors)
    .where(
      and(
        eq(filamentColors.nameId, nameId),
        isNull(filamentColors.archivedAt),
        nocase(filamentColors.colorName, colorName),
      ),
    )
    .get();
  return row ? colorById(db, row.id) : null;
}

/** The active name row of that brand, material and name (ignoring case), if there is one. */
function nameRowOf(db: Db, brandId: string | null, materialId: string, name: string) {
  return db
    .select({ id: filamentNames.id })
    .from(filamentNames)
    .where(
      and(
        brandId ? eq(filamentNames.brandId, brandId) : isNull(filamentNames.brandId),
        eq(filamentNames.materialId, materialId),
        nocase(filamentNames.name, name),
        isNull(filamentNames.archivedAt),
      ),
    )
    .get()?.id;
}

/** The active color of that brand, material, name and color name, by their names. */
function colorByNames(
  db: Db,
  brand: string,
  material: string,
  name: string,
  colorName: string,
): ColorValues | null {
  const brandId = brand ? idByName(db, filamentBrands, brand) : null;
  const materialId = idByName(db, filamentMaterials, material);
  if ((brand && !brandId) || !materialId) return null;
  const nameId = nameRowOf(db, brandId ?? null, materialId, name);
  return nameId ? colorOfName(db, nameId, colorName) : null;
}

const duplicate = () => new HttpError(409, "duplicate", "An archived Catalog entry has this name");

/**
 * Every batch line, in one transaction (Step 23b). A Catalog color is read with `filament` write;
 * a brand, material, name or color that doesn't exist yet is made only with `catalog` manage (the
 * rule's own `filament` write isn't enough for that, so the route checks it: 403
 * `catalog_manage_needed`, and the whole batch is refused). Any error rolls everything back.
 */
export const spoolBatchRoutes =
  (db: Db, copies: FilamentCopies): FastifyPluginAsyncZod =>
  async (app) => {
    app.post(
      "/batch",
      {
        schema: {
          body: spoolBatchSchema,
          response: {
            201: spoolBatchResultSchema,
            400: apiErrorSchema,
            403: apiErrorSchema,
            409: apiErrorSchema,
          },
        },
      },
      async (req, reply) => {
        const manage = mayManageCatalog(req.user);
        const needManage = () => {
          if (!manage)
            throw new HttpError(
              403,
              "catalog_manage_needed",
              "Adding to the Catalog needs the right to manage it",
            );
        };
        const invalid = (what: string) =>
          new HttpError(400, "invalid_reference", `${what} not found`);
        const counts: Counts = { colorsCreated: 0, codesAdded: 0, colorsUpdated: 0 };
        // One database brand's rows are worked out once per batch.
        const databaseRows = new Map<string, ReturnType<typeof filamentCatalogRows>>();

        /** The color a `database` line names: the Catalog's own, or one made from the copy. */
        const fromDatabase = (source: Extract<SpoolBatchLine["source"], { database: unknown }>) => {
          const { integrationId, brand, material, name, colorName } = source.database;
          const copy = copies.current(integrationId);
          if (!copy) throw invalid("Filament database");
          const key = `${integrationId}|${brand.toLowerCase()}`;
          let rows = databaseRows.get(key);
          if (!rows) {
            rows = filamentCatalogRows(db, copy.catalog, "filamentColors", {
              brands: new Set([brand.trim().toLowerCase()]),
            });
            databaseRows.set(key, rows);
          }
          const same = (a: unknown, b: string) => String(a ?? "").toLowerCase() === b.toLowerCase();
          const candidates = rows.filter(
            (r) => same(r.raw.name, name) && same(r.raw.colorName, colorName),
          );
          // The same name may exist under two materials: the line's own wins.
          const row = candidates.find((r) => same(r.raw.material, material)) ?? candidates[0];
          if (!row) throw invalid("Filament color");
          const raw = row.raw;
          const found = colorByNames(
            db,
            String(raw.brand ?? ""),
            String(raw.material ?? ""),
            String(raw.name ?? ""),
            String(raw.colorName ?? ""),
          );
          if (found) return found;
          // Made as a sync would make it: brand, material, name and color with all its codes.
          const id = filamentColorImport.create(db, raw as ImportValues, row);
          if (typeof id !== "string") throw duplicate();
          counts.colorsCreated++;
          const made = colorById(db, id);
          if (!made) throw duplicate();
          return made;
        };

        /** The color a `manual` line names; whatever doesn't exist is made (catalog manage). */
        const fromManual = (source: Extract<SpoolBatchLine["source"], { manual: unknown }>) => {
          const m = source.manual;
          let brandId: string | null = null;
          if (m.brandId) {
            if (!canReference(db, filamentBrands, m.brandId)) throw invalid("Filament brand");
            brandId = m.brandId;
          } else if (m.brandName && m.brandId !== null) {
            brandId = idByName(db, filamentBrands, m.brandName) ?? null;
            if (!brandId) {
              needManage();
              brandId = filamentBrandIdFor(db, m.brandName);
            }
          }
          let materialId: string;
          if (m.materialId) {
            if (!canReference(db, filamentMaterials, m.materialId))
              throw invalid("Filament material");
            materialId = m.materialId;
          } else if (m.materialName) {
            const existing = idByName(db, filamentMaterials, m.materialName);
            if (!existing) needManage();
            materialId = existing ?? filamentMaterialIdFor(db, m.materialName);
          } else throw invalid("Filament material");
          let nameId = nameRowOf(db, brandId, materialId, m.name);
          if (!nameId) {
            needManage();
            nameId = db
              .insert(filamentNames)
              .values({ brandId, materialId, name: m.name })
              .onConflictDoNothing()
              .returning({ id: filamentNames.id })
              .get()?.id;
            if (!nameId) throw duplicate();
          }
          const found = colorOfName(db, nameId, m.colorName);
          if (found) return found;
          needManage();
          const made = db
            .insert(filamentColors)
            .values({ nameId, colorName: m.colorName, colorHex: m.colorHex })
            .onConflictDoNothing()
            .returning({ id: filamentColors.id })
            .get();
          if (!made) throw duplicate();
          counts.colorsCreated++;
          const color = colorById(db, made.id);
          if (!color) throw duplicate();
          return color;
        };

        /**
         * Adds the scanned code to the color when it doesn't have it (filament write is enough).
         * A `suggested` line stamps `suggestedAt` on the code it adds (Step 26).
         */
        const addCode = (
          colorId: string,
          code: NonNullable<SpoolBatchLine["code"]>,
          suggested: boolean,
        ) => {
          const { kind, code: key } = normalized(code.kind, code.code);
          const added = db
            .insert(filamentCodes)
            .values({
              colorId,
              kind,
              code: key,
              suggestedAt: suggested ? new Date().toISOString() : null,
            })
            .onConflictDoNothing()
            .returning({ id: filamentCodes.id })
            .get();
          if (added) counts.codesAdded++;
        };

        /**
         * `saveToCatalog`: the line's changed name, color name and hex go onto the color. A
         * database's color keeps its name and color name: the next sync finds it by them (the
         * Catalog's own edit refuses with `name_locked`), so only its hex is saved. That is an
         * imported one, and one a `database` line reached (made now, it has no snapshot yet).
         */
        const saveToCatalog = (
          color: ColorValues,
          spool: SpoolBatchLine["spool"],
          fromDatabase: boolean,
        ) => {
          const set: { nameId?: string; colorName?: string; colorHex?: string } = {};
          const imported =
            fromDatabase ||
            !!db
              .select({ rowId: importSnapshots.rowId })
              .from(importSnapshots)
              .where(
                and(
                  eq(importSnapshots.entity, "filamentColors"),
                  eq(importSnapshots.rowId, color.id),
                ),
              )
              .get();
          if (imported) spool = { ...spool, name: undefined, colorName: undefined };
          if (spool.name && spool.name !== color.name) {
            const nameId =
              nameRowOf(db, color.brandId, color.materialId, spool.name) ??
              db
                .insert(filamentNames)
                .values({ brandId: color.brandId, materialId: color.materialId, name: spool.name })
                .onConflictDoNothing()
                .returning({ id: filamentNames.id })
                .get()?.id;
            if (!nameId) throw duplicate();
            set.nameId = nameId;
          }
          if (spool.colorName && spool.colorName !== color.colorName)
            set.colorName = spool.colorName;
          if (spool.colorHex && spool.colorHex !== color.colorHex) set.colorHex = spool.colorHex;
          if (!Object.keys(set).length) return;
          try {
            db.update(filamentColors).set(set).where(eq(filamentColors.id, color.id)).run();
          } catch (e) {
            if (String((e as Error).message).includes("UNIQUE")) throw duplicate();
            throw e;
          }
          counts.colorsUpdated++;
        };

        const made = db.transaction((tx) => {
          const ids: string[] = [];
          for (const line of req.body.lines) {
            const { source, spool } = line;
            let color: ColorValues | null = null;
            if ("colorId" in source) {
              color = colorById(db, source.colorId);
              if (!color) throw invalid("Filament color");
            } else if ("database" in source) color = fromDatabase(source);
            else if ("manual" in source) color = fromManual(source);

            if (spool.brandId && !canReference(db, filamentBrands, spool.brandId))
              throw invalid("Filament brand");
            if (spool.materialId && !canReference(db, filamentMaterials, spool.materialId))
              throw invalid("Filament material");
            const materialId = spool.materialId ?? color?.materialId;
            if (!materialId) throw invalid("Filament material");

            if (color) {
              if (line.code) addCode(color.id, line.code, line.suggested === true);
              // Ignored without the right: the spool still gets the changed fields.
              if (line.saveToCatalog && manage) saveToCatalog(color, spool, "database" in source);
            }

            const initialGrams =
              spool.initialGrams === undefined ? DEFAULT_GRAMS : spool.initialGrams;
            for (let i = 0; i < line.quantity; i++) {
              const row = createSpool(tx, {
                brandId: spool.brandId !== undefined ? spool.brandId : (color?.brandId ?? null),
                materialId,
                name: spool.name !== undefined ? spool.name : (color?.name ?? null),
                colorName:
                  spool.colorName !== undefined ? spool.colorName : (color?.colorName ?? null),
                colorHex: spool.colorHex ?? color?.colorHex ?? "#808080",
                colorId: color?.id ?? null,
                initialGrams,
                remainingGrams: initialGrams,
                pricePaid:
                  line.pricePaid !== undefined ? line.pricePaid : (req.body.pricePaid ?? null),
                purchasedAt:
                  line.purchasedAt !== undefined
                    ? line.purchasedAt
                    : (req.body.purchasedAt ?? null),
                location: req.body.location ?? null,
              });
              ids.push(row.id);
            }
          }
          return ids;
        });

        const rows = made.map(
          (id) => db.select(spoolColumns).from(spools).where(eq(spools.id, id)).get() as Spool,
        );
        return reply.status(201).send({ spools: rows, ...counts });
      },
    );
  };
