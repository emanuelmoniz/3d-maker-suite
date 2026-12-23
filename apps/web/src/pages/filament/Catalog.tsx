import {
  type FilamentBrand,
  type FilamentColor,
  type FilamentMaterial,
  type FilamentName,
  filamentCatalogFilters,
  filamentColorFilters,
  filamentNameFilters,
} from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { ColorChip } from "../../components/ColorChip.tsx";
import type { Column } from "../../components/DataTable.tsx";
import {
  useFilamentBrands,
  useFilamentColors,
  useFilamentMaterials,
  useFilamentNames,
} from "../../lib/catalog.ts";
import { textLink } from "../../lib/cx.ts";
import { nameLabel, useFilamentPresets } from "../../lib/filament.ts";
import { formatCurrency, formatList } from "../../lib/format.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { sourceColumn } from "../catalog/sources.tsx";
import { editLink, Section } from "../printers/Catalog.tsx";

// The slicer library a preset came from (`<library>:<preset>`); hand-made ones have none.
const libraryOf = (source: string | null) => source?.split(":")[0] || null;

/** Slicer columns for brands and materials, worked out from their presets' presets. */
function useSlicerColumns() {
  const { t } = useTranslation();
  const presets = useFilamentPresets().data?.items ?? [];
  const column = <T,>(libs: (row: T) => (string | null)[]): Column<T> => ({
    id: "slicer",
    header: t("filament:catalog.slicer"),
    cell: (r) => {
      const names = [...new Set(libs(r).filter((l): l is string => !!l))]
        .map((l) => t(`filament:library.sources.${l}`, { defaultValue: l }))
        .sort();
      return names.length ? formatList(names) : t("printers:detail.info.none");
    },
  });
  // Brands and materials have no preset of their own: theirs are their presets' slicers.
  return {
    brand: column<FilamentBrand>((b) =>
      presets.filter((p) => p.brandId === b.id).map((p) => libraryOf(p.sourcePreset)),
    ),
    material: column<FilamentMaterial>((m) =>
      presets.filter((p) => p.materialId === m.id).map((p) => libraryOf(p.sourcePreset)),
    ),
  };
}

/** Filament brands, materials, names and colors. */
export function FilamentCatalog() {
  const { t } = useTranslation();
  const currency = usePreferences().data?.values.currency;
  const none = t("printers:detail.info.none");
  const slicer = useSlicerColumns();
  const brands = useFilamentBrands().data ?? [];
  const materials = useFilamentMaterials().data ?? [];
  const names = useFilamentNames().data ?? [];
  const colors = useFilamentColors().data ?? [];
  const brandOptions = brands.map((b) => ({ value: b.id, label: b.name }));
  const materialOptions = materials.map((m) => ({ value: m.id, label: m.name }));
  const nameOptions = names.map((n) => ({ value: n.id, label: nameLabel(t, n) }));
  return (
    <>
      <Section<FilamentBrand>
        kind="filament-brands"
        defaultSort="name"
        sync="filamentBrands"
        title={t("filament:catalog.brands.title")}
        name={(b) => b.name}
        add={{ to: "/filament/brands/new", label: t("filament:catalog.brands.add") }}
        filters={filamentCatalogFilters}
        columns={[
          {
            id: "name",
            header: t("filament:catalog.brands.name"),
            cell: (b) => editLink("/filament/brands/$id/edit", b.id, b.name),
            sort: "name",
            filter: "name",
          },
          {
            id: "url",
            header: t("filament:catalog.brands.url"),
            cell: (b) =>
              b.url ? (
                <a href={b.url} target="_blank" rel="noreferrer" className={textLink}>
                  {new URL(b.url).host}
                </a>
              ) : (
                none
              ),
          },
          slicer.brand,
          sourceColumn<FilamentBrand>(t, brands),
        ]}
      />
      <Section<FilamentMaterial>
        kind="filament-materials"
        defaultSort="name"
        sync="filamentMaterials"
        title={t("filament:catalog.materials.title")}
        name={(m) => m.name}
        add={{ to: "/filament/materials/new", label: t("filament:catalog.materials.add") }}
        filters={filamentCatalogFilters}
        columns={[
          {
            id: "name",
            header: t("filament:catalog.materials.name"),
            cell: (m) => editLink("/filament/materials/$id/edit", m.id, m.name),
            sort: "name",
            filter: "name",
          },
          {
            id: "temps",
            header: `${t("filament:presets.nozzleTemp")} / ${t("filament:presets.bedTemp")}`,
            cell: (m) =>
              m.nozzleTempC === null && m.bedTempC === null
                ? none
                : t("filament:presets.temps", {
                    nozzle: m.nozzleTempC ?? "–",
                    bed: m.bedTempC ?? "–",
                  }),
          },
          {
            id: "price",
            header: t("filament:catalog.materials.pricePerKg"),
            numeric: true,
            cell: (m) =>
              m.pricePerKg === null ? none : formatCurrency(m.pricePerKg / 100, currency),
          },
          slicer.material,
          sourceColumn<FilamentMaterial>(t, materials),
        ]}
      />
      {/* Names and colors (ADR-0029), entered by hand; a source syncs them from Step 22b on. */}
      <Section<FilamentName>
        kind="filament-names"
        defaultSort="name"
        sync="filamentNames"
        title={t("filament:catalog.names.title")}
        intro={t("filament:catalog.names.hint")}
        name={(n) => n.name}
        add={{ to: "/filament/names/new", label: t("filament:catalog.names.add") }}
        filters={filamentNameFilters}
        columns={[
          {
            id: "name",
            header: t("filament:catalog.names.name"),
            cell: (n) => editLink("/filament/names/$id/edit", n.id, n.name),
            sort: "name",
            filter: "name",
          },
          {
            id: "brand",
            header: t("filament:spools.brand"),
            cell: (n) => n.brand || none,
            sort: "brand",
            filter: "brandId",
            filterOptions: brandOptions,
          },
          {
            id: "material",
            header: t("filament:spools.material"),
            cell: (n) => n.material,
            sort: "material",
            filter: "materialId",
            filterOptions: materialOptions,
          },
          {
            id: "colors",
            header: t("filament:catalog.names.colors"),
            numeric: true,
            cell: (n) => n.colors,
          },
          sourceColumn<FilamentName>(t, names),
        ]}
      />
      <Section<FilamentColor>
        kind="filament-colors"
        defaultSort="name"
        sync="filamentColors"
        title={t("filament:catalog.colors.title")}
        name={(c) => c.colorName}
        add={{ to: "/filament/colors/new", label: t("filament:catalog.colors.add") }}
        filters={filamentColorFilters}
        columns={[
          {
            id: "color",
            header: t("filament:catalog.colors.color"),
            // The color's chip and its name, as the spool list draws them (6.7.0 Step 33b).
            cell: (c) => (
              <span className="flex items-center gap-2">
                <ColorChip hex={c.colorHex} name={c.colorName} />
                {editLink("/filament/colors/$id/edit", c.id, c.colorName)}
              </span>
            ),
            sort: "colorName",
            filter: "colorName",
          },
          {
            id: "name",
            header: t("filament:spools.filamentName"),
            cell: (c) => c.name,
            sort: "name",
            filter: "nameId",
            filterOptions: nameOptions,
          },
          {
            id: "brand",
            header: t("filament:spools.brand"),
            cell: (c) => c.brand || none,
            sort: "brand",
            filter: "brandId",
            filterOptions: brandOptions,
          },
          {
            id: "codes",
            header: t("filament:catalog.colors.codes"),
            numeric: true,
            cell: (c) => c.codes,
          },
          sourceColumn<FilamentColor>(t, colors),
        ]}
      />
    </>
  );
}
