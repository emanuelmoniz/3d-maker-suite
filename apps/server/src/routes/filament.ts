import {
  apiErrorSchema,
  archivedFilter,
  type FilamentPreset,
  filamentPresetFilters,
  filamentPresetSchema,
  filamentPresetSortFields,
  listQuery,
  type Page,
  pageOf,
  presetPatchSchema,
  type Spool,
  type SpoolInput,
  type SpoolWeightEntry,
  spoolAdjustSchema,
  spoolFilters,
  spoolInputSchema,
  spoolPatchSchema,
  spoolSchema,
  spoolSortFields,
  spoolWeightEntrySchema,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { desc, eq, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import {
  alertTasks,
  archivedAtOf,
  archivedWhere,
  assertPresetFree,
  canReference,
  resolveItemAlerts,
} from "../lib/archive.ts";
import {
  presetBrand,
  presetColumns,
  presetLabel,
  presetMaterial,
  presetSource,
  spoolColumns,
  spoolLabel,
  spoolLine,
  spoolName,
} from "../lib/catalog.ts";
import { deleteItem, presetUsed } from "../lib/dependents.ts";
import { withEntities } from "../lib/entityFilter.ts";
import { listPage, taggedWith } from "../lib/list.ts";
import { assertNumberFree } from "../lib/numbers.ts";
import { UNLOADED } from "../lib/spoolLoad.ts";
import { unlinkSpool } from "../lib/spoolSources.ts";
import { createSpool, round, setRemaining } from "../lib/spools.ts";

const {
  deletedSources,
  filamentBrands,
  filamentColors,
  filamentMaterials,
  filamentPresets,
  spools,
  spoolWeightEntries,
} = schema;
const params = z.object({ id: z.uuid() });
const notFound = { 404: apiErrorSchema };

export const filamentRoutes =
  (db: Db): FastifyPluginAsyncZod =>
  async (app) => {
    const presetExtra = {
      source: presetSource(filamentPresets.sourcePreset),
      use: presetUsed("filamentPresets"),
    };
    const presetSelect = { ...presetColumns, ...presetExtra };
    const getPreset = (id: string) => {
      const row = db
        .select(presetSelect)
        .from(filamentPresets)
        .where(eq(filamentPresets.id, id))
        .get();
      if (!row) throw new HttpError(404, "not_found", "Filament preset not found");
      return row;
    };
    const getSpool = (id: string) => {
      const row = db.select(spoolColumns).from(spools).where(eq(spools.id, id)).get();
      if (!row) throw new HttpError(404, "not_found", "Spool not found");
      return row as Spool;
    };
    // A brand or material you archived stays on the spools that have it, but no new one gets it.
    const checkFilament = (b: Partial<SpoolInput>, cur?: Spool) => {
      if (b.brandId && !canReference(db, filamentBrands, b.brandId, cur?.brandId))
        throw new HttpError(400, "invalid_reference", "Filament brand not found");
      if (b.materialId && !canReference(db, filamentMaterials, b.materialId, cur?.materialId))
        throw new HttpError(400, "invalid_reference", "Filament material not found");
      if (b.presetId && !canReference(db, filamentPresets, b.presetId, cur?.presetId))
        throw new HttpError(400, "invalid_reference", "Filament preset not found");
      if (b.colorId && !canReference(db, filamentColors, b.colorId, cur?.colorId))
        throw new HttpError(400, "invalid_reference", "Filament color not found");
    };

    // --- Presets: slicer files (ADR-0020), listed, archived and deleted, never made here.
    app.get(
      "/presets",
      {
        schema: {
          querystring: listQuery(
            filamentPresetSortFields,
            { archived: archivedFilter },
            filamentPresetFilters,
          ),
          response: { 200: pageOf(filamentPresetSchema) },
        },
      },
      async (req) => {
        const q = withEntities(db, req.user, req.query, {
          brandId: "filamentBrand",
          materialId: "filamentMaterial",
        });
        return listPage(db, filamentPresets, q, {
          select: presetSelect,
          sort: {
            brand: sql`${presetBrand} COLLATE NOCASE`,
            material: sql`${presetMaterial} COLLATE NOCASE`,
            ...presetExtra,
            createdAt: filamentPresets.createdAt,
            filament: presetLabel,
          },
          dateColumn: filamentPresets.createdAt,
          filters: {
            filament: presetLabel,
            brandId: filamentPresets.brandId,
            materialId: filamentPresets.materialId,
            ...presetExtra,
          },
          where: [archivedWhere(filamentPresets.archivedAt, q.archived)],
        }) as Page<FilamentPreset>;
      },
    );

    app.get(
      "/presets/:id",
      { schema: { params, response: { 200: filamentPresetSchema, ...notFound } } },
      async (req) => getPreset(req.params.id) as FilamentPreset,
    );

    app.patch(
      "/presets/:id",
      {
        schema: {
          params,
          body: presetPatchSchema,
          response: { 200: filamentPresetSchema, 409: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
        const cur = getPreset(req.params.id);
        const { archived } = req.body;
        if (!archived) assertPresetFree(db, filamentPresets, cur);
        db.update(filamentPresets)
          .set({ archivedAt: archivedAtOf(archived) })
          .where(eq(filamentPresets.id, req.params.id))
          .run();
        return getPreset(req.params.id) as FilamentPreset;
      },
    );

    app.delete(
      "/presets/:id",
      { schema: { params, response: { 204: z.null(), 409: apiErrorSchema, ...notFound } } },
      async (req, reply) => {
        getPreset(req.params.id);
        deleteItem(db, "filamentPresets", req.params.id, { user: req.user });
        return reply.status(204).send(null);
      },
    );

    // --- Spools (physical rolls: brand, material, name, colour)
    app.get(
      "/spools",
      {
        schema: {
          querystring: listQuery(spoolSortFields, { archived: archivedFilter }, spoolFilters),
          response: { 200: pageOf(spoolSchema) },
        },
      },
      async (req) => {
        const q = withEntities(db, req.user, req.query, {
          tagId: "tag",
          brandId: "filamentBrand",
        });
        return listPage(db, spools, q, {
          select: spoolColumns,
          sort: {
            createdAt: spools.createdAt,
            remainingGrams: spools.remainingGrams,
            purchasedAt: spools.purchasedAt,
            // By the name as shown, without its number; two spools of the same name stay in the order they were added
            filament: sql`${spoolLabel} COLLATE NOCASE`,
            number: spools.number,
            // By the color's name as shown (its hex without one) (6.8.0 Step 50).
            colorName: sql`coalesce(nullif(${spools.colorName}, ''), ${spools.colorHex}) COLLATE NOCASE`,
            name: sql`${spoolLine} COLLATE NOCASE`,
            status: spools.status,
          },
          defaultSort: "remainingGrams",
          dateColumn: spools.createdAt,
          filters: {
            filament: spoolName,
            // The plain number, filtered from–to (6.8.0 Step 59).
            number: spools.number,
            brandId: spools.brandId,
            name: spoolLine,
            remainingGrams: spools.remainingGrams,
            status: spools.status,
          },
          where: [
            archivedWhere(spools.archivedAt, q.archived),
            taggedWith(db, "spool", spools.id, q.tagId),
          ],
          // `spoolColumns` shapes the rows, not the table: names added, internal columns left out.
        }) as unknown as Page<Spool>;
      },
    );

    app.get(
      "/spools/:id",
      { schema: { params, response: { 200: spoolSchema, ...notFound } } },
      async (req) => getSpool(req.params.id),
    );

    app.post(
      "/spools",
      {
        schema: {
          body: spoolInputSchema,
          response: { 201: spoolSchema, 409: apiErrorSchema, ...notFound },
        },
      },
      async (req, reply) => {
        checkFilament(req.body);
        assertNumberFree(db, spools, "spool", req.body.number);
        // No weight at all = not known yet.
        const initialGrams = req.body.initialGrams ?? null;
        const remainingGrams = req.body.remainingGrams ?? initialGrams;
        const row = createSpool(db, { ...req.body, initialGrams, remainingGrams });
        return reply.status(201).send(getSpool(row.id));
      },
    );

    app.patch(
      "/spools/:id",
      {
        schema: {
          params,
          body: spoolPatchSchema,
          response: { 200: spoolSchema, 409: apiErrorSchema, ...notFound },
        },
      },
      async (req) => {
        const before = getSpool(req.params.id);
        checkFilament(req.body, before);
        assertNumberFree(db, spools, "spool", req.body.number, req.params.id);
        const { archived, ...fields } = req.body;
        // A weight the ledger tracks can change, not go back to unknown.
        if (fields.initialGrams === null && before.initialGrams != null)
          throw new HttpError(400, "weight_required", "A spool's weight can't be unset");
        db.transaction((tx) => {
          const row = tx
            .update(spools)
            .set({
              ...fields,
              archivedAt: archivedAtOf(archived),
              // An archived spool leaves its printer slot.
              ...(archived && UNLOADED),
            })
            .where(eq(spools.id, req.params.id))
            .returning()
            .get();
          if (archived) resolveItemAlerts(tx, alertTasks.spool(row.id));
          // The weight is known now: the spool holds all of it until told otherwise.
          if (row.remainingGrams == null && row.initialGrams != null)
            return setRemaining(tx, row.id, "manual", row.initialGrams);
          if (row.initialGrams == null || before.initialGrams == null || row.remainingGrams == null)
            return;
          // A spool that started with more (or less) has that much more (or less) left now.
          const delta = row.initialGrams - before.initialGrams;
          if (delta)
            setRemaining(
              tx,
              row.id,
              "manual",
              Math.max(0, round(row.remainingGrams + delta)),
              "Initial weight changed",
            );
        });
        return getSpool(req.params.id);
      },
    );

    app.delete(
      "/spools/:id",
      { schema: { params, response: { 204: z.null(), 409: apiErrorSchema, ...notFound } } },
      async (req, reply) => {
        getSpool(req.params.id);
        deleteItem(db, "spools", req.params.id, { user: req.user });
        return reply.status(204).send(null);
      },
    );

    // The RFID tag it learned from a print (ADR-0015): forgotten, the next charge teaches it again.
    app.delete(
      "/spools/:id/rfid",
      { schema: { params, response: { 200: spoolSchema, ...notFound } } },
      async (req) => {
        const spool = getSpool(req.params.id);
        db.update(spools).set({ rfid: null }).where(eq(spools.id, spool.id)).run();
        return getSpool(spool.id);
      },
    );

    // One library let go of; the others stay. Its spool is remembered as not wanted (ADR-0018), so
    // a sync neither links it again nor brings it in as a new spool unnoticed, and nothing of that
    // library is suggested for, or made there for, this spool again. Picking it in a review links it.
    app.delete(
      "/spools/:id/sources/:library",
      {
        schema: {
          params: params.extend({ library: z.string().min(1) }),
          response: { 200: spoolSchema, ...notFound },
        },
      },
      async (req) => {
        const spool = getSpool(req.params.id);
        db.transaction((tx) => {
          const source = unlinkSpool(tx, spool.id, req.params.library);
          if (!source) throw new HttpError(404, "not_found", "The spool isn't in that library");
          tx.insert(deletedSources)
            .values({ entity: "spools", source })
            .onConflictDoNothing()
            .run();
        });
        return getSpool(spool.id);
      },
    );

    // --- Weight ledger: the only way to change remaining weight after creation.
    app.post(
      "/spools/:id/adjust",
      {
        schema: {
          params,
          body: spoolAdjustSchema,
          response: { 200: spoolSchema, ...notFound },
        },
      },
      async (req) => {
        const spool = getSpool(req.params.id);
        const { kind, remainingGrams, note } = req.body;
        setRemaining(db, spool.id, kind, remainingGrams, note);
        return getSpool(spool.id);
      },
    );

    app.get(
      "/spools/:id/history",
      { schema: { params, response: { 200: z.array(spoolWeightEntrySchema), ...notFound } } },
      async (req) => {
        getSpool(req.params.id);
        return db
          .select()
          .from(spoolWeightEntries)
          .where(eq(spoolWeightEntries.spoolId, req.params.id))
          .orderBy(desc(sql`rowid`))
          .all() as SpoolWeightEntry[];
      },
    );
  };
