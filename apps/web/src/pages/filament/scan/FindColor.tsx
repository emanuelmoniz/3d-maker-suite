import type { ScanCatalogHit, ScanDatabaseHit, ScanLookupQuery } from "@3d-maker-suite/core";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/Button.tsx";
import { Collapsible } from "../../../components/Collapsible.tsx";
import { Combobox, type ComboOption } from "../../../components/Combobox.tsx";
import { FormField, inputClass } from "../../../components/FormField.tsx";
import { useFilamentBrands, useFilamentColors, useFilamentNames } from "../../../lib/catalog.ts";
import { textLink } from "../../../lib/cx.ts";
import { databaseColors, lookupCode } from "../../../lib/scan.ts";
import { HitPicks } from "./HitPicks.tsx";

/**
 * The New spool window's find part (Step 5): a closed fold above its fields holding the old panel's
 * brand, filament code and color pick. Its queries run only while the window is open (the fold
 * mounts with it). A hit calls `onHit`: the window fills its fields from it and stays open. Several
 * are listed under the filament code to pick from. `byHand`: the window
 * opened without a code, so finding the color is what it is for, and the fold starts open.
 */
export function FindColor({
  hasDb,
  admin,
  byHand,
  onHit,
}: {
  hasDb: boolean;
  admin: boolean;
  byHand: boolean;
  onHit: (hit: ScanCatalogHit | ScanDatabaseHit) => void;
}) {
  const { t } = useTranslation();
  const [brand, setBrand] = useState("");
  const [article, setArticle] = useState("");
  const [articleNote, setArticleNote] = useState<string>();
  const [pickName, setPickName] = useState("");
  const [pickColor, setPickColor] = useState("");
  const [many, setMany] = useState<{
    hits: (ScanCatalogHit | ScanDatabaseHit)[];
    picked: number;
  }>();
  const lookup = useMutation({ mutationFn: (q: ScanLookupQuery) => lookupCode(q) });
  // The database's brands, one brand's names, its colors of one name.
  const dbBrands = useQuery({
    queryKey: ["scan", "db-brands"],
    queryFn: () => databaseColors({}),
  });
  const dbNames = useQuery({
    queryKey: ["scan", "db-names", brand],
    queryFn: () => databaseColors({ brand }),
    enabled: !!brand,
  });
  const dbColors = useQuery({
    queryKey: ["scan", "db-colors", brand, pickName],
    queryFn: () => databaseColors({ brand, name: pickName }),
    enabled: !!brand && !!pickName,
  });
  const catalogBrands = useFilamentBrands().data ?? [];
  const catalogNames = useFilamentNames().data ?? [];
  const catalogColors = useFilamentColors().data ?? [];

  /** The Brand: the Catalog's brands, the database's merged by name, database-only marked. */
  const brandOptions: ComboOption[] = [];
  const seenBrands = new Set<string>();
  for (const b of catalogBrands) {
    if (b.archivedAt) continue;
    seenBrands.add(b.name.toLowerCase());
    brandOptions.push({ value: b.name, label: b.name });
  }
  const dbBrandNames = dbBrands.data && "brands" in dbBrands.data ? dbBrands.data.brands : [];
  for (const name of dbBrandNames) {
    if (!seenBrands.has(name.toLowerCase()))
      brandOptions.push({ value: name, label: name, group: t("filament:scan.onlyInDatabase") });
  }

  /** The Name: the brand's names in the Catalog and the database, merged by name. */
  const nameOptions: ComboOption[] = [];
  const seenNames = new Set<string>();
  const lowerBrand = brand.toLowerCase();
  for (const n of catalogNames) {
    if (n.archivedAt || n.brand.toLowerCase() !== lowerBrand) continue;
    seenNames.add(n.name.toLowerCase());
    nameOptions.push({ value: n.name, label: n.name });
  }
  const dbNamesOfBrand = dbNames.data && "names" in dbNames.data ? dbNames.data.names : [];
  for (const name of dbNamesOfBrand) {
    if (!seenNames.has(name.toLowerCase())) nameOptions.push({ value: name, label: name });
  }

  /** The Color: the picked name's colors, the Catalog's first, swatches on each. */
  const pickOptions: (ComboOption & { hit: ScanCatalogHit | ScanDatabaseHit })[] = [];
  const seenColorIds = new Set<string>();
  const lowerName = pickName.toLowerCase();
  for (const c of catalogColors) {
    if (c.archivedAt || c.brand.toLowerCase() !== lowerBrand || c.name.toLowerCase() !== lowerName)
      continue;
    seenColorIds.add(c.id);
    pickOptions.push({
      value: String(pickOptions.length),
      label: c.colorName,
      color: c.colorHex,
      hit: {
        colorId: c.id,
        brandId: c.brandId,
        brand: c.brand,
        materialId: c.materialId,
        material: c.material,
        name: c.name,
        colorName: c.colorName,
        colorHex: c.colorHex,
        grams: null,
        refill: false,
      },
    });
  }
  const dbColorsOfName = dbColors.data && "colors" in dbColors.data ? dbColors.data.colors : [];
  for (const hit of dbColorsOfName) {
    if (hit.colorId) {
      if (seenColorIds.has(hit.colorId)) continue;
      seenColorIds.add(hit.colorId);
      pickOptions.push({
        value: String(pickOptions.length),
        label: hit.colorName,
        color: hit.colorHex,
        hit: {
          colorId: hit.colorId,
          brandId: hit.brandId,
          brand: hit.brand,
          materialId: hit.materialId ?? "",
          material: hit.material,
          name: hit.name,
          colorName: hit.colorName,
          colorHex: hit.colorHex,
          grams: hit.grams,
          refill: hit.refill,
        },
      });
    } else {
      pickOptions.push({
        value: String(pickOptions.length),
        label: hit.colorName,
        color: hit.colorHex,
        hit,
      });
    }
  }

  const onBrand = (v: string) => {
    setBrand(v);
    setArticleNote(undefined);
    setMany(undefined);
    setPickName("");
    setPickColor("");
  };

  /** The Find: the brand's filament code, in the Catalog then the database. */
  const onFind = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = article.trim();
    if (!brand || !q || lookup.isPending) return;
    setArticleNote(undefined);
    setMany(undefined);
    const res = await lookup.mutateAsync({ brand, article: q }).catch(() => undefined);
    if (!res) return;
    const hits = [...res.catalog, ...res.database];
    if (!hits.length) return setArticleNote(t("filament:scan.noArticle"));
    if (hits.length > 1) return setMany({ hits, picked: -1 });
    const hit = hits[0];
    if (hit) onHit(hit);
  };

  /** One of the several colors the filament code fits. */
  const onManyPick = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const hit = many?.hits[many.picked];
    if (!hit) return;
    setMany(undefined);
    onHit(hit);
  };

  /** The pick: the Catalog's color or the database's. */
  const onPick = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const hit = pickOptions[Number(pickColor)]?.hit;
    if (!hit) return;
    onHit(hit);
  };

  return (
    <Collapsible
      as="h3"
      title={byHand ? t("filament:scan.findColor") : t("filament:scan.findInstead")}
      defaultOpen={byHand}
    >
      <div className="grid gap-4">
        {!hasDb && (
          <div className="grid gap-2">
            <p className="text-muted">{t("filament:scan.noDatabase")}</p>
            {admin ? (
              <Link to="/settings/integrations" hash="ofd" className={textLink}>
                {t("filament:scan.addDatabase")}
              </Link>
            ) : (
              <p className="text-muted">{t("filament:scan.askAdmin")}</p>
            )}
          </div>
        )}
        <FormField label={t("filament:scan.brand")}>
          {(p) => <Combobox {...p} value={brand} onChange={onBrand} options={brandOptions} />}
        </FormField>
        <form className="grid gap-4" onSubmit={onFind}>
          <FormField
            label={t("filament:scan.articleCode")}
            hint={t("filament:scan.articleHint")}
            note={articleNote}
          >
            {(p) => (
              <div className="flex gap-2">
                <input
                  {...p}
                  value={article}
                  onChange={(e) => setArticle(e.target.value)}
                  className={inputClass}
                  autoComplete="off"
                />
                <Button
                  type="submit"
                  busy={lookup.isPending}
                  disabled={!brand || !article.trim()}
                  className="shrink-0"
                >
                  {t("filament:scan.find")}
                </Button>
              </div>
            )}
          </FormField>
        </form>
        {many && (
          <form className="grid gap-4" onSubmit={onManyPick}>
            <p className="font-medium">{t("filament:scan.which")}</p>
            <HitPicks
              hits={many.hits}
              picked={many.picked}
              onPick={(picked) => setMany({ ...many, picked })}
            />
            <Button type="submit" disabled={many.picked < 0} className="w-fit">
              {t("filament:scan.useColor")}
            </Button>
          </form>
        )}
        <form className="grid gap-4" onSubmit={onPick}>
          <p className="font-medium">{t("filament:scan.pickColor")}</p>
          <FormField label={t("filament:scan.name")}>
            {(p) => (
              <Combobox
                {...p}
                value={pickName}
                onChange={(v) => {
                  setPickName(v);
                  setPickColor("");
                }}
                options={nameOptions}
              />
            )}
          </FormField>
          <FormField label={t("filament:scan.color")}>
            {(p) => (
              <Combobox {...p} value={pickColor} onChange={setPickColor} options={pickOptions} />
            )}
          </FormField>
          <Button type="submit" disabled={!pickColor} className="w-fit">
            {t("filament:scan.useColor")}
          </Button>
        </form>
        <p className="text-muted">
          <Link to="/catalog/filament" hash="filament-colors" className={textLink}>
            {t("filament:scan.taughtCodes")}
          </Link>
        </p>
      </div>
    </Collapsible>
  );
}
