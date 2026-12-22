import type { SpoolLoader } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, eq, getTableColumns, isNull, or, type SQL, type SQLWrapper, sql } from "drizzle-orm";

const { brands, deletedSources, printerModels } = schema;

/** `modelLabel` in SQL: "Brand Model", or the model alone when it already starts with the brand. */
export const brandModel = (brand: SQLWrapper, model: SQLWrapper) =>
  sql`CASE WHEN lower(${model}) = lower(${brand}) OR lower(substr(${model}, 1, length(${brand}) + 1)) = lower(${brand}) || ' '
    THEN ${model} ELSE ${brand} || ' ' || ${model} END`;

/** The brand name of a printer model row. */
export const brandOf = sql`(SELECT ${brands.name} FROM ${brands} WHERE ${brands.id} = ${printerModels.brandId})`;

/** A printer model's display name, "Brand Model". */
export const printerModelLabel = sql<string>`${brandModel(brandOf, printerModels.model)}`;

/** The slicer library of a preset (`<library>:<preset>`), null for a hand-made one. */
export const libraryOf = (preset: SQLWrapper) =>
  sql`substr(${preset}, 1, instr(${preset} || ':', ':') - 1)`;

/** A preset's `catalogSource`: "hand", else `<library>:system` / `<library>:user`. */
export const presetSource = (preset: SQLWrapper) =>
  sql<string>`CASE WHEN ${preset} IS NULL THEN 'hand' WHEN instr(${preset}, '/') > 0
    THEN substr(${preset}, 1, instr(${preset}, '/') - 1) ELSE ${preset} END`;

/**
 * The `catalogSource` of one of the four catalog types (ADR-0020): "hand", else what imported it,
 * a slicer by its library (any install of Bambu Studio is `bambu-studio`) or an account's adapter.
 */
export const importedSource = (
  entity: string,
  id: SQLWrapper,
  adapters: readonly { id: string; library?: { id: string } }[],
) => {
  const { importSnapshots: s, integrations: i } = schema;
  const libraries = adapters.filter((a) => a.library && a.library.id !== a.id);
  const product = libraries.length
    ? sql`CASE ${i.adapterId} ${sql.join(
        libraries.map((a) => sql`WHEN ${a.id} THEN ${a.library?.id}`),
        sql` `,
      )} ELSE ${i.adapterId} END`
    : sql`${i.adapterId}`;
  // ponytail: the first importer only; list them all once a row can come from two products.
  // `eq` names each column's table, so `id` is the outer row's, not the integration's.
  return sql<string>`coalesce((SELECT ${product} FROM ${s} JOIN ${i} ON ${eq(i.id, s.integrationId)}
    WHERE ${and(eq(s.entity, entity), eq(s.rowId, id))} ORDER BY ${i.createdAt} LIMIT 1), 'hand')`;
};

/** The brand id of the printer model `modelId` points at (for filters on other tables). */
export const modelBrandId = (modelId: SQLWrapper) =>
  sql`(SELECT ${printerModels.brandId} FROM ${printerModels} WHERE ${printerModels.id} = ${modelId})`;

/** The brand name of the printer model `modelId` points at (for sorts on other tables). */
export const modelBrandName = (modelId: SQLWrapper) =>
  sql`(SELECT ${brands.name} FROM ${printerModels} JOIN ${brands} ON ${brands.id} = ${printerModels.brandId}
    WHERE ${printerModels.id} = ${modelId}) COLLATE NOCASE`;

/**
 * "bambu-studio, orca-slicer": the slicer libraries of the active presets of the models that
 * `inModels` accepts (given a preset's model id), for the sort and filter of brands and models.
 */
const slicersOf = (inModels: (modelId: SQLWrapper) => SQL) => {
  const { machinePresets: mp, processPresets: pp } = schema;
  return sql`(SELECT group_concat(lib, ', ') FROM (
    SELECT ${libraryOf(mp.sourcePreset)} AS lib FROM ${mp}
      WHERE ${mp.archivedAt} IS NULL AND ${inModels(mp.printerModelId)}
    UNION
    SELECT ${libraryOf(pp.sourcePreset)} FROM ${pp}
      WHERE ${pp.archivedAt} IS NULL AND ${inModels(pp.printerModelId)}
    ORDER BY 1) WHERE lib IS NOT NULL)`;
};
export const modelSlicers = slicersOf((id) => sql`${id} = ${printerModels.id}`);
export const brandSlicers = slicersOf(
  (id) =>
    sql`${id} IN (SELECT ${printerModels.id} FROM ${printerModels} WHERE ${printerModels.brandId} = ${brands.id})`,
);

/** A `where` for `?slicer=a,b`: the row's slicers (`modelSlicers`, `brandSlicers`) include any. */
export const hasSlicer =
  (slicers: SQL) =>
  ({ slicer }: { slicer?: string[] }) =>
    slicer && or(...slicer.map((s) => sql`instr(', ' || ${slicers} || ', ', ${`, ${s}, `}) > 0`));

/** What `deleted_sources` knows a row that matches by name by (ADR-0018). */
export const nameKey = (...names: (string | null | undefined)[]) =>
  names.map((n) => n?.trim().toLowerCase() ?? "").join("|");

/** The row is wanted again: a sync treats it as any other. */
export const clearDeleted = (db: Db, entity: string, source: string) =>
  db
    .delete(deletedSources)
    .where(and(eq(deletedSources.entity, entity), eq(deletedSources.source, source)))
    .run();

/** "Brand Model" of the printer model `modelId` points at (for sort/filter on other tables). */
export const modelName = (modelId: SQLWrapper) =>
  sql`(SELECT ${brandModel(brands.name, printerModels.model)} FROM ${printerModels}
    JOIN ${brands} ON ${brands.id} = ${printerModels.brandId} WHERE ${printerModels.id} = ${modelId})`;

/** A row a child needs is created even if you deleted it; the child is what you asked to keep. */
function neededAgain<T>(db: Db, entity: string, source: string, insert: () => T) {
  clearDeleted(db, entity, source);
  return insert();
}

/** Finds (case-insensitive) or creates the brand and model, for imported printers. */
export function modelIdFor(db: Db, brand: string, model: string): string {
  const brandName = brand.trim() || "Unknown";
  const trimmed = model.trim() || "Unknown";
  const brandId =
    db
      .select({ id: brands.id })
      .from(brands)
      .where(sql`${brands.name} = ${brandName} COLLATE NOCASE`)
      .get()?.id ??
    neededAgain(
      db,
      "brands",
      nameKey(brandName),
      () => db.insert(brands).values({ name: brandName }).returning().get().id,
    );
  return (
    db
      .select({ id: printerModels.id })
      .from(printerModels)
      .where(
        and(
          eq(printerModels.brandId, brandId),
          sql`${printerModels.model} = ${trimmed} COLLATE NOCASE`,
        ),
      )
      .get()?.id ??
    neededAgain(
      db,
      "printerModels",
      nameKey(brandName, trimmed),
      () => db.insert(printerModels).values({ brandId, model: trimmed }).returning().get().id,
    )
  );
}

const { machinePresets } = schema;

/** A preset's name from its key, `<library>:<scope>/<name>` or `<scope>/<name>`. */
export const presetName = (key: string) => key.slice(key.indexOf("/") + 1);
/** Presets as the review shows them: their names, or null for none. */
export const presetNames = (keys: string[]) => keys.map(presetName).join(", ") || null;

/** `printers.nozzle_diameter_mm`'s default. */
export const DEFAULT_NOZZLE = 0.4;

/**
 * A printer's machine preset by its model and nozzle, as migration 0107 fills it: a system preset
 * first (only those slice, ADR-0007), then by name. ponytail: two slicers' system presets for one
 * printer tie on name; the printer form picks one by hand if the order ever matters.
 */
export const machinePresetFor = (db: Db, modelId: string | null, nozzleDiameterMm: number) =>
  modelId
    ? (db
        .select({ id: machinePresets.id })
        .from(machinePresets)
        .where(
          and(
            eq(machinePresets.printerModelId, modelId),
            eq(machinePresets.nozzleDiameterMm, nozzleDiameterMm),
            isNull(machinePresets.archivedAt),
          ),
        )
        .orderBy(
          sql`${machinePresets.sourcePreset} LIKE '%:system/%' DESC`,
          machinePresets.name,
          machinePresets.createdAt,
        )
        .get()?.id ?? null)
    : null;

const { filamentBrands, filamentMaterials, filamentPresets } = schema;

/** The id of the row with that name (case-insensitive), if there is one. Never creates it. */
export const idByName = (
  db: Db,
  table: typeof brands | typeof filamentBrands | typeof filamentMaterials,
  name: string,
) =>
  db
    .select({ id: table.id })
    .from(table)
    .where(sql`${table.name} = ${name.trim()} COLLATE NOCASE`)
    .get()?.id;

/** The id of the brand's model with that name (case-insensitive), if there is one. */
export const modelIdOf = (db: Db, brandId: string, model: string) =>
  db
    .select({ id: printerModels.id })
    .from(printerModels)
    .where(
      and(
        eq(printerModels.brandId, brandId),
        sql`${printerModels.model} = ${model.trim()} COLLATE NOCASE`,
      ),
    )
    .get()?.id;

/** Finds (case-insensitive) or creates a filament brand; empty = no brand. */
export function filamentBrandIdFor(db: Db, name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return null;
  return (
    db
      .select({ id: filamentBrands.id })
      .from(filamentBrands)
      .where(sql`${filamentBrands.name} = ${trimmed} COLLATE NOCASE`)
      .get()?.id ??
    neededAgain(
      db,
      "filamentBrands",
      nameKey(trimmed),
      () => db.insert(filamentBrands).values({ name: trimmed }).returning().get().id,
    )
  );
}

/** Finds (case-insensitive) or creates a filament material; empty = "Unknown". */
export function filamentMaterialIdFor(db: Db, name: string): string {
  const trimmed = name.trim() || "Unknown";
  return (
    db
      .select({ id: filamentMaterials.id })
      .from(filamentMaterials)
      .where(sql`${filamentMaterials.name} = ${trimmed} COLLATE NOCASE`)
      .get()?.id ??
    neededAgain(
      db,
      "filamentMaterials",
      nameKey(trimmed),
      () => db.insert(filamentMaterials).values({ name: trimmed }).returning().get().id,
    )
  );
}

/** Brand / material names of a preset row (empty brand = none), for labels, sort and filters. */
export const presetBrand = sql<string>`coalesce((SELECT ${filamentBrands.name} FROM ${filamentBrands} WHERE ${filamentBrands.id} = ${filamentPresets.brandId}), '')`;
export const presetMaterial = sql<string>`(SELECT ${filamentMaterials.name} FROM ${filamentMaterials} WHERE ${filamentMaterials.id} = ${filamentPresets.materialId})`;

const { filamentNames, filamentColors, filamentCodes } = schema;

// A column in a select field's own template loses its table name (drizzle), which breaks a join or
// a subquery on the outer row; inside a `sql` of its own it keeps it.
const q = (column: SQLWrapper) => sql`${column}`;

/** Brand / material names and the color count of a filament name row (empty brand = none). */
export const nameBrand = sql<string>`coalesce((SELECT ${q(filamentBrands.name)} FROM ${filamentBrands} WHERE ${q(filamentBrands.id)} = ${q(filamentNames.brandId)}), '')`;
export const nameMaterial = sql<string>`(SELECT ${q(filamentMaterials.name)} FROM ${filamentMaterials} WHERE ${q(filamentMaterials.id)} = ${q(filamentNames.materialId)})`;
export const nameColors = sql<number>`(SELECT count(*) FROM ${filamentColors} WHERE ${q(filamentColors.nameId)} = ${q(filamentNames.id)})`;

/** A column of the filament name a color row points at (for the color list's texts and filters). */
const ofName = (value: SQLWrapper) =>
  sql`(SELECT ${q(value)} FROM ${filamentNames} WHERE ${q(filamentNames.id)} = ${q(filamentColors.nameId)})`;
export const colorFilamentName = sql<string>`${ofName(filamentNames.name)}`;
export const colorBrandId = sql<string | null>`${ofName(filamentNames.brandId)}`;
export const colorMaterialId = sql<string>`${ofName(filamentNames.materialId)}`;
export const colorBrand = sql<string>`coalesce((SELECT ${q(filamentBrands.name)} FROM ${filamentBrands} WHERE ${q(filamentBrands.id)} = ${ofName(filamentNames.brandId)}), '')`;
export const colorMaterial = sql<string>`(SELECT ${q(filamentMaterials.name)} FROM ${filamentMaterials} WHERE ${q(filamentMaterials.id)} = ${ofName(filamentNames.materialId)})`;
export const colorCodes = sql<number>`(SELECT count(*) FROM ${filamentCodes} WHERE ${q(filamentCodes.colorId)} = ${q(filamentColors.id)})`;

/** The label the app shows for a preset: its name, else "brand material". */
export const presetLabel = sql<string>`coalesce(nullif(${filamentPresets.name}, ''), trim(${presetBrand} || ' ' || ${presetMaterial}))`;

const { accessories, orders, quotes, spools, spoolSources, printers, projects, prints } = schema;

/** Brand / material names of a spool row (empty brand = none), for labels, sort and filters. */
export const spoolBrand = sql<string>`coalesce((SELECT ${filamentBrands.name} FROM ${filamentBrands} WHERE ${filamentBrands.id} = ${spools.brandId}), '')`;
export const spoolMaterial = sql<string>`(SELECT ${filamentMaterials.name} FROM ${filamentMaterials} WHERE ${filamentMaterials.id} = ${spools.materialId})`;

/** The slicer's id of a spool's filament preset (`presetCode`, 6.5.0 Step 12f); null = none. */
export const spoolPresetCode = sql<
  string | null
>`(SELECT ${filamentPresets.presetCode} FROM ${filamentPresets} WHERE ${filamentPresets.id} = ${spools.presetId})`;

/**
 * "Bambu Lab PLA Basic": the brand, then the name, with the material in front unless the name
 * starts with it (no name = the material). The web's `filamentName()` builds the same.
 */
export const filamentName = (brand: SQLWrapper, material: SQLWrapper, name: SQLWrapper) =>
  sql<string>`trim(${brandModel(brand, brandModel(material, sql`coalesce(nullif(${name}, ''), ${material})`))})`;

/**
 * A spool's name without its number: "Bambu Lab PLA Matte Scarlet Red"; the Filament column
 * sorts by it.
 */
export const spoolLabel = sql<string>`${filamentName(spoolBrand, spoolMaterial, spools.name)} || ' ' || coalesce(nullif(${spools.colorName}, ''), ${spools.colorHex})`;

/**
 * A spool's filament without its brand, then its colour: "PLA Matte Scarlet Red" (the material
 * alone when it has no name). The Name column sorts and filters by it (6.7.0 Step 58).
 */
export const spoolLine = sql<string>`${filamentName(sql`''`, spoolMaterial, spools.name)} || ' ' || coalesce(nullif(${spools.colorName}, ''), ${spools.colorHex})`;

/**
 * A spool's display name, "012-Bambu Lab PLA Matte Scarlet Red" (the hex without a colour name),
 * as the web's `spoolName()` builds it in English. Fixed here: import files match spools by it.
 */
export const spoolName = sql<string>`printf('%03d', ${spools.number}) || '-' || ${spoolLabel}`;

/** The libraries a spool row is linked to, as the API returns them (`Spool.sources`). */
const spoolLibraries = sql<{ library: string; linkedAt: string | null }[]>`(
  SELECT json_group_array(json_object('library', ${spoolSources.library}, 'linkedAt', ${spoolSources.linkedAt}))
  FROM ${spoolSources} WHERE ${spoolSources.spoolId} = ${spools.id} AND ${spoolSources.unlinkedAt} IS NULL
)`.mapWith((v: string) => JSON.parse(v));

/** `select()` map for spools: the row plus `brand` / `material` names, as the API returns them. */
export const spoolColumns = {
  ...getTableColumns(spools),
  brand: spoolBrand,
  material: spoolMaterial,
  sources: spoolLibraries,
  // A printer deleted unloads its spools by FK (`set null`), which leaves who loaded it behind.
  loadedBy: sql<SpoolLoader | null>`CASE WHEN ${spools.loadedPrinterId} IS NULL THEN NULL ELSE ${spools.loadedBy} END`,
};

/** A printer's display name, "02-Bambu A1". Fixed here: import files match printers by it. */
export const printerLabel = sql<string>`printf('%02d', ${printers.number}) || '-' || ${printers.name}`;

/** A print's display name, "0042-Benchy". */
export const printLabel = sql<string>`printf('%04d', ${prints.number}) || '-' || ${prints.title}`;

/** A project's display name, "001-aquaterrario" (the number padded like the folders). */
export const projectLabel = sql<string>`printf('%03d', ${projects.number}) || '-' || ${projects.name}`;

/** "01-AMS", the same as the web's `accessoryName`. */
export const accessoryLabel = sql<string>`printf('%02d', ${accessories.number}) || '-' || ${accessories.name}`;

/** "2026/001", the same as the web's `quoteName` (6.4.0 Step 22). */
export const quoteLabel = sql<string>`${quotes.year} || '/' || printf('%03d', ${quotes.number})`;

/** An order's number, as its filter reads it. */
export const orderLabel = sql<string>`printf('%03d', ${orders.number})`;

/** `select()` map for presets: the row plus `brand` / `material` names, as the API returns them. */
export const presetColumns = {
  ...getTableColumns(filamentPresets),
  brand: presetBrand,
  material: presetMaterial,
};

/**
 * The active preset with that brand, material and name (case-insensitive), if there is one;
 * with `library` (`bambu-studio:`), only one of that slicer library or made by hand.
 */
export const findFilamentPreset = (
  db: Db,
  brandId: string | null,
  materialId: string,
  name: string,
  library?: string | null,
) =>
  db
    .select({ id: filamentPresets.id })
    .from(filamentPresets)
    .where(
      and(
        brandId ? eq(filamentPresets.brandId, brandId) : isNull(filamentPresets.brandId),
        eq(filamentPresets.materialId, materialId),
        sql`${filamentPresets.name} = ${name} COLLATE NOCASE`,
        isNull(filamentPresets.archivedAt),
        library
          ? sql`(${filamentPresets.sourcePreset} is null or substr(${filamentPresets.sourcePreset}, 1, ${library.length}) = ${library})`
          : undefined,
      ),
    )
    .get();
