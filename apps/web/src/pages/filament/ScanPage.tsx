import type { ScanCatalogHit, ScanDatabaseHit, ScanLookupQuery } from "@3d-maker-suite/core";
import { docsUrl } from "@3d-maker-suite/core";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Pencil, ScanBarcode, Send, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Collapsible } from "../../components/Collapsible.tsx";
import { ColorChip } from "../../components/ColorChip.tsx";
import { Combobox, type ComboOption } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { type Column, DataTable } from "../../components/DataTable.tsx";
import { DateInput } from "../../components/DateInput.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { IconButton } from "../../components/IconButton.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SaveBar, useBack } from "../../components/SaveBar.tsx";
import { Section } from "../../components/Section.tsx";
import { Swatch } from "../../components/Swatch.tsx";
import { useCan } from "../../lib/auth.ts";
import {
  useFilamentBrands,
  useFilamentColors,
  useFilamentMaterials,
  useFilamentNames,
} from "../../lib/catalog.ts";
import { textLink } from "../../lib/cx.ts";
import { shownCode } from "../../lib/filamentCodes.ts";
import { dateInputToIso, formatWeight } from "../../lib/format.ts";
import { useCapable } from "../../lib/integrations.ts";
import { databaseColors, lookupCode, useDatabaseOn, useSaveBatch } from "../../lib/scan.ts";
import { CatalogSelect } from "./CatalogSelect.tsx";
import { SuggestDialog } from "./SuggestDialog.tsx";
import { CameraScan, canUseCamera } from "./scan/CameraScan.tsx";
import { LineFields } from "./scan/LineFields.tsx";
import {
  codeOf,
  DEFAULT_GRAMS,
  DEFAULTS_STORE,
  EMPTY_DEFAULTS,
  editLine,
  type Look,
  lineFor,
  readDefaults,
  readStored,
  type ScanCode,
  type ScanDefaults,
  type ScanLine,
  STORE,
  sameSource,
  shownOf,
  toBatchLine,
} from "./scan/lines.ts";
import { PhotoScan } from "./scan/PhotoScan.tsx";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (v: string, scale = 1) => (v ? Math.round(Number(v) * scale) : null);
const clampQty = (v: string) => Math.min(50, Math.max(1, Math.round(Number(v) || 1)));

/**
 * Bulk add spools: type a code, look it up in the Catalog and
 * the filament databases, and one line per hit; the list is saved in one batch.
 */
export function ScanPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const back = useBack();
  const [lines, setLines] = useState<ScanLine[]>(readStored);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [hasDb, setHasDb] = useState(false);
  const [again, setAgain] = useState<ScanLine | null>(null);
  const [editing, setEditing] = useState<ScanLine | null>(null);
  const [barcodeError, setBarcodeError] = useState<string>();
  const [suggesting, setSuggesting] = useState<ScanLine | null>(null);
  const [clearing, setClearing] = useState(false);
  // The brand and material Edit picked, for the change's keys.
  const picked = useRef<{
    brand?: { id: string; name: string };
    material?: { id: string; name: string };
  }>({});
  const [defaults, setDefaults] = useState<ScanDefaults>(readDefaults);
  // Step 24b: a code the lookup found nowhere is identified here, once.
  const [panel, setPanel] = useState<ScanCode | null>(null);
  const [camera, setCamera] = useState(false);
  const cameraOk = canUseCamera();
  const [which, setWhich] = useState<{
    hits: (ScanCatalogHit | ScanDatabaseHit)[];
    code: ScanCode;
    picked: number;
  } | null>(null);
  const [brand, setBrand] = useState("");
  const [article, setArticle] = useState("");
  const [articleNote, setArticleNote] = useState<string>();
  const [pickName, setPickName] = useState("");
  const [pickColor, setPickColor] = useState("");
  const capable = useCapable("spools").length > 0;
  const databaseOn = useDatabaseOn();
  const manage = useCan("catalog", "manage");
  const admin = useCan("integrations.manage");
  const lookup = useMutation({
    mutationFn: (q: ScanLookupQuery) => lookupCode(q),
    onSuccess: (r) => setHasDb(r.hasDatabase),
  });
  const save = useSaveBatch();
  // The panel's picks: the database's brands, one brand's names, its colors of one name.
  const dbBrands = useQuery({
    queryKey: ["scan", "db-brands"],
    queryFn: () => databaseColors({}),
    enabled: panel !== null,
  });
  const dbNames = useQuery({
    queryKey: ["scan", "db-names", brand],
    queryFn: () => databaseColors({ brand }),
    enabled: panel !== null && !!brand,
  });
  const dbColors = useQuery({
    queryKey: ["scan", "db-colors", brand, pickName],
    queryFn: () => databaseColors({ brand, name: pickName }),
    enabled: panel !== null && !!brand && !!pickName,
  });
  const catalogBrands = useFilamentBrands().data ?? [];
  const catalogNames = useFilamentNames().data ?? [];
  const catalogColors = useFilamentColors().data ?? [];
  const materials = useFilamentMaterials().data ?? [];

  useEffect(() => {
    try {
      if (lines.length) sessionStorage.setItem(STORE, JSON.stringify(lines));
      else sessionStorage.removeItem(STORE);
    } catch {
      // Storage off: the list lives in the page only.
    }
  }, [lines]);

  useEffect(() => {
    try {
      const empty = !defaults.purchased && !defaults.price && !defaults.location;
      if (empty) sessionStorage.removeItem(DEFAULTS_STORE);
      else sessionStorage.setItem(DEFAULTS_STORE, JSON.stringify(defaults));
    } catch {
      // Storage off: the fields live in the page only.
    }
  }, [defaults]);

  /** The panel's Brand: the Catalog's brands, the database's merged by name, database-only marked. */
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

  /** The panel's Name: the brand's names in the Catalog and the database, merged by name. */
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

  /** The panel's Color: the picked name's colors, the Catalog's first, swatches on each. */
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

  /** A line joins the list; the same source again asks to add one more spool. */
  const addLine = (line: ScanLine) => {
    const same = lines.find((l) => sameSource(l.source, line.source));
    if (same) setAgain(same);
    else setLines((ls) => [...ls, line]);
  };

  /** The panel is done with: it closes and its picks reset. */
  const closePanel = () => {
    setPanel(null);
    setCode("");
    setBrand("");
    setArticle("");
    setArticleNote(undefined);
    setPickName("");
    setPickColor("");
  };

  /** Step 24's add path: the typed code, or one the camera or a photo read (Step 25). */
  const add = async (raw?: string) => {
    const q = (raw ?? code).trim();
    if (!q || lookup.isPending) return;
    setError(undefined);
    const res = await lookup.mutateAsync({ code: q }).catch(() => undefined);
    if (!res) return; // the request itself failed; nothing is added
    if (res.parsed.kind === "invalid") return setError(t("filament:scan.invalid"));
    const hits = [...res.catalog, ...res.database];
    const scanned: ScanCode = { kind: res.parsed.kind, code: res.parsed.code };
    if (!hits.length) {
      // Nothing found: the panel identifies the code once (Step 24b).
      setPanel(scanned);
      setBrand("");
      setArticle("");
      setArticleNote(undefined);
      setPickName("");
      setPickColor("");
      return;
    }
    setPanel(null);
    if (hits.length > 1) return setWhich({ hits, code: scanned, picked: -1 });
    const hit = hits[0];
    if (!hit) return;
    addLine(lineFor(hit, scanned));
    // A code the camera or a photo read leaves what is typed in the field alone.
    if (raw === undefined) setCode("");
  };

  /** The panel's Find: the brand's filament code, in the Catalog then the database. */
  const onFind = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = article.trim();
    if (!panel || !brand || !q || lookup.isPending) return;
    setArticleNote(undefined);
    const res = await lookup.mutateAsync({ brand, article: q }).catch(() => undefined);
    if (!res) return;
    const hits = [...res.catalog, ...res.database];
    if (!hits.length) return setArticleNote(t("filament:scan.noArticle"));
    if (hits.length > 1) {
      setWhich({ hits, code: panel, picked: -1 });
      closePanel();
      return;
    }
    const hit = hits[0];
    if (!hit) return;
    addLine(lineFor(hit, panel));
    closePanel();
  };

  /** The panel's brand pick: the Catalog's brand when it has one, else the name alone. */
  const brandId =
    catalogBrands.find((b) => !b.archivedAt && b.name.toLowerCase() === brand.toLowerCase())?.id ??
    null;

  const onBrand = (v: string) => {
    setBrand(v);
    setArticleNote(undefined);
    setPickName("");
    setPickColor("");
  };

  /** The panel's pick: the color's line from the Catalog's color or the database's. */
  const onPick = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const hit = pickOptions[Number(pickColor)]?.hit;
    if (!panel || !hit) return;
    addLine(lineFor(hit, panel));
    closePanel();
  };

  /**
   * The by-hand form: with `catalog` manage a `manual` line that makes the color and takes the
   * scanned code; without it a `none` line (Add without a color), whose code is not remembered.
   */
  const onHand = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const materialId = text(f, "materialId");
    const fields = {
      materialId,
      name: text(f, "name"),
      colorName: text(f, "colorName"),
      colorHex: text(f, "colorHex"),
    };
    if (!panel || !materialId || !fields.name || !fields.colorName) return;
    const material = materials.find((m) => m.id === materialId)?.name ?? "";
    const look: Look = { brand, brandId, material, ...fields };
    const base = { key: crypto.randomUUID(), quantity: 1, ...look, hit: look, grams: null };
    addLine(
      manage
        ? {
            ...base,
            source: {
              kind: "manual",
              manual: { ...(brandId ? { brandId } : { brandName: brand || undefined }), ...fields },
            },
            code: panel,
          }
        : {
            ...base,
            source: { kind: "none" },
            spool: { ...(brandId ? { brandId } : {}), ...fields },
          },
    );
    closePanel();
  };

  /**
   * The offer to suggest a line's code (Step 26b): a barcode or filament code of a line the user
   * identified, a database on, the browser online, and not suggested yet. Never automatic: the
   * dialog asks the server for the page, and a code the copy holds closes it.
   */
  const canSuggest = (l: ScanLine) =>
    !!l.code &&
    (l.code.kind === "gtin" || l.code.kind === "article") &&
    l.source.kind !== "catalog" &&
    databaseOn &&
    navigator.onLine &&
    !l.suggested;

  const lineDetails = (l: ScanLine) => ({
    gtin: l.code?.kind === "gtin" ? l.code.code : undefined,
    article: l.code?.kind === "article" ? l.code.code : undefined,
    brand: l.brand || undefined,
    material: l.material || undefined,
    name: l.name,
    colorName: l.colorName,
    hex: l.colorHex,
    grams: l.grams,
  });

  /** The line's name as the title column shows it and the row's action labels name it. */
  const lineName = (l: ScanLine) =>
    l.brand
      ? t("filament:spools.filamentOption", {
          brand: l.brand,
          name: l.name,
          color: l.colorName,
        })
      : t("filament:spools.filamentOptionNoBrand", { name: l.name, color: l.colorName });

  const total = lines.reduce((n, l) => n + l.quantity, 0);
  const onSave = () => {
    if (!lines.length) return;
    save.mutate(
      {
        purchasedAt: defaults.purchased ? dateInputToIso(defaults.purchased) : undefined,
        pricePaid: num(defaults.price, 100) ?? undefined,
        location: defaults.location || undefined,
        lines: lines.map(toBatchLine),
      },
      {
        onSuccess: () => {
          try {
            // The count travels through storage: the Filament page's default status filter
            // replaces the location, which would drop a router state.
            sessionStorage.setItem("scan-saved", String(total));
            sessionStorage.removeItem(STORE);
            sessionStorage.removeItem(DEFAULTS_STORE);
          } catch {
            // Storage off: nothing to clear.
          }
          navigate({ to: "/filament", ignoreBlocker: true });
        },
      },
    );
  };

  const columns: Column<ScanLine>[] = [
    {
      id: "filament",
      header: t("filament:scan.filament"),
      title: true,
      cell: (l) => (
        <span className="flex items-center gap-2">
          <ColorChip hex={l.colorHex} name={l.colorName} />
          {lineName(l)}
        </span>
      ),
      sortValue: (l) => `${l.brand} ${l.name} ${l.colorName}`.toLowerCase(),
      filterValue: (l) => `${l.brand} ${l.name} ${l.colorName}`,
    },
    {
      id: "quantity",
      header: t("filament:scan.quantity"),
      numeric: true,
      cell: (l) => (
        <input
          type="number"
          min={1}
          max={50}
          value={l.quantity}
          aria-label={t("filament:scan.quantity")}
          onChange={(e) =>
            setLines((ls) =>
              ls.map((x) => (x.key === l.key ? { ...x, quantity: clampQty(e.target.value) } : x)),
            )
          }
          className={`${inputClass} w-20`}
        />
      ),
    },
    {
      id: "weight",
      header: t("filament:scan.weight"),
      numeric: true,
      cell: (l) => {
        const grams = l.spool?.initialGrams ?? DEFAULT_GRAMS;
        return (
          <span className="flex items-baseline gap-2">
            {formatWeight(grams)}
            {l.grams !== null && l.grams !== grams && (
              <span className="text-xs text-muted">
                {t("filament:scan.boxSays", { grams: formatWeight(l.grams) })}
              </span>
            )}
          </span>
        );
      },
    },
    {
      id: "price",
      header: t("filament:spools.priceColumn"),
      numeric: true,
      cell: (l) => (
        <input
          type="number"
          min={0}
          step={0.01}
          value={shownOf(l, defaults).price}
          aria-label={t("filament:spools.priceColumn")}
          onChange={(e) =>
            setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, price: e.target.value } : x)))
          }
          className={`${inputClass} w-24`}
        />
      ),
    },
    {
      id: "purchased",
      header: t("filament:spools.purchasedAt"),
      cell: (l) => (
        <span className="block w-40">
          <DateInput
            value={shownOf(l, defaults).purchased}
            aria-label={t("filament:spools.purchasedAt")}
            onChange={(v) =>
              setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, purchased: v } : x)))
            }
          />
        </span>
      ),
    },
    {
      id: "actions",
      header: t("common:table.actions"),
      rowActions: "corner",
      cell: (l) => (
        <span className="flex items-center justify-end gap-1">
          <IconButton
            label={t("filament:scan.editNamed", { name: lineName(l) })}
            onClick={() => {
              picked.current = {};
              setBarcodeError(undefined);
              setEditing(l);
            }}
          >
            <Pencil className="size-4" aria-hidden />
          </IconButton>
          {canSuggest(l) && (
            <IconButton label={t("filament:suggest.action")} onClick={() => setSuggesting(l)}>
              <Send className="size-4" aria-hidden />
            </IconButton>
          )}
          <IconButton
            label={t("filament:scan.removeNamed", { name: lineName(l) })}
            onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
          >
            <Trash2 className="size-4 text-bad" aria-hidden />
          </IconButton>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t("filament:scan.title")}
        hint={capable ? t("filament:scan.syncNote") : undefined}
        backTo={{ to: "/filament" }}
        actions={
          lines.length ? (
            <Button onClick={() => setClearing(true)}>{t("filament:scan.clear")}</Button>
          ) : undefined
        }
      />
      <div className="grid gap-6">
        <Collapsible title={t("filament:scan.defaults")} hint={t("filament:scan.defaultsHint")}>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label={t("filament:spools.purchasedAt")}>
              {(p) => (
                <DateInput
                  {...p}
                  value={defaults.purchased}
                  onChange={(v) => setDefaults((d) => ({ ...d, purchased: v }))}
                />
              )}
            </FormField>
            <FormField label={t("filament:scan.pricePerSpool")}>
              {(p) => (
                <input
                  {...p}
                  type="number"
                  min={0}
                  step={0.01}
                  value={defaults.price}
                  onChange={(e) => setDefaults((d) => ({ ...d, price: e.target.value }))}
                  className={inputClass}
                />
              )}
            </FormField>
            <FormField label={t("filament:spools.locationLabel")}>
              {(p) => (
                <input
                  {...p}
                  value={defaults.location}
                  onChange={(e) => setDefaults((d) => ({ ...d, location: e.target.value }))}
                  className={inputClass}
                />
              )}
            </FormField>
          </div>
        </Collapsible>
        <form
          className="grid gap-4 sm:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <FormField
            label={t("filament:scan.code")}
            hint={t("filament:scan.codeHint")}
            note={lookup.isPending && hasDb ? t("filament:scan.checking") : undefined}
            error={error}
          >
            {(p) => (
              <div className="flex gap-2">
                <input
                  {...p}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className={inputClass}
                  autoComplete="off"
                />
                <Button type="submit" busy={lookup.isPending} className="shrink-0">
                  {t("filament:scan.add")}
                </Button>
              </div>
            )}
          </FormField>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          {cameraOk && !camera && (
            <Button onClick={() => setCamera(true)}>
              <ScanBarcode aria-hidden="true" className="size-4" />
              {t("filament:scan.camera")}
            </Button>
          )}
          <PhotoScan onCode={add} />
        </div>
        {!cameraOk && (
          <p className="text-muted">
            {t("filament:scan.httpsHint")}{" "}
            <a
              href={docsUrl("Public-Access")}
              target="_blank"
              rel="noreferrer"
              className={textLink}
            >
              {t("filament:scan.httpsLink")}
            </a>
          </p>
        )}
        {camera && <CameraScan onCode={add} onClose={() => setCamera(false)} />}
        {panel && (
          <Section title={t("filament:scan.notFoundTitle")}>
            <div className="grid gap-4">
              <p>
                <Trans
                  i18nKey="filament:scan.readCode"
                  values={{ code: shownCode(panel.kind, panel.code) }}
                  components={{ code: <span className="font-mono font-semibold" /> }}
                />
              </p>
              <p className="text-muted">{t("filament:scan.readCodeHint")}</p>
              <p className="text-muted">{t("filament:scan.notFoundBody")}</p>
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
                    <Combobox
                      {...p}
                      value={pickColor}
                      onChange={setPickColor}
                      options={pickOptions}
                    />
                  )}
                </FormField>
                <Button type="submit" disabled={!pickColor} className="w-fit">
                  {t("filament:scan.add")}
                </Button>
              </form>
              <form className="grid gap-4" onSubmit={onHand}>
                {manage ? (
                  <p className="font-medium">{t("filament:scan.byHand")}</p>
                ) : (
                  <p className="text-muted">{t("filament:scan.noRight")}</p>
                )}
                <CatalogSelect
                  kind="filament-materials"
                  name="materialId"
                  label={t("filament:spools.material")}
                  addLabel={t("filament:catalog.materials.add")}
                  required
                />
                <FormField label={t("filament:spools.filamentName")}>
                  {(p) => <input {...p} name="name" required className={inputClass} />}
                </FormField>
                <FormField label={t("filament:spools.colorName")}>
                  {(p) => <input {...p} name="colorName" required className={inputClass} />}
                </FormField>
                <FormField label={t("filament:spools.color")}>
                  {(p) => (
                    <input
                      {...p}
                      name="colorHex"
                      type="color"
                      defaultValue="#808080"
                      className={inputClass}
                    />
                  )}
                </FormField>
                <Button type="submit" className="w-fit">
                  {manage ? t("filament:scan.add") : t("filament:scan.withoutColor")}
                </Button>
              </form>
              <p className="text-muted">
                <Link to="/catalog/filament" hash="filament-colors" className={textLink}>
                  {t("filament:scan.taughtCodes")}
                </Link>
              </p>
            </div>
          </Section>
        )}
        {lines.length ? (
          <DataTable
            label={t("filament:scan.title")}
            rows={lines}
            rowKey={(l) => l.key}
            columns={columns}
          />
        ) : (
          <p className="text-muted">{t("filament:scan.empty")}</p>
        )}
        {lines.some((l) => l.source.kind === "database") && (
          <p className="text-muted">
            <Trans
              i18nKey="filament:scan.credit"
              components={{
                // The text carries the link's name for screen readers; Trans fills it from the key.
                0: (
                  <a
                    href="https://openfilamentdatabase.org"
                    target="_blank"
                    rel="noreferrer"
                    className={textLink}
                  >
                    {t("settings:sources.filamentDb.creditName")}
                  </a>
                ),
              }}
            />
          </p>
        )}
        <SaveBar
          dirty={lines.length > 0}
          busy={save.isPending}
          isNew
          blocked={!lines.length}
          saveLabel={t("filament:scan.save", { count: total })}
          status={
            save.isError ? (
              <span className="text-bad">{t("filament:spools.error")}</span>
            ) : undefined
          }
          onCancel={back}
          onSave={onSave}
        />
      </div>
      <ConfirmDialog
        open={again !== null}
        title={t("filament:scan.again")}
        description=""
        onConfirm={() => {
          if (again)
            setLines((ls) =>
              ls.map((l) =>
                l.key === again.key ? { ...l, quantity: Math.min(50, l.quantity + 1) } : l,
              ),
            );
          setAgain(null);
          setCode("");
        }}
        onCancel={() => setAgain(null)}
      />
      <ConfirmDialog
        open={clearing}
        destructive
        title={t("filament:scan.clearConfirm")}
        description=""
        onConfirm={() => {
          setLines([]);
          setDefaults(EMPTY_DEFAULTS);
          setClearing(false);
        }}
        onCancel={() => setClearing(false)}
      />
      <FormDialog
        open={which !== null}
        title={t("filament:scan.which")}
        submitLabel={t("filament:scan.add")}
        submitDisabled={which === null || which.picked < 0}
        onSubmit={(f) => {
          if (!which) return;
          const hit = which.hits[Number(text(f, "whichHit"))];
          if (!hit) return;
          addLine(lineFor(hit, which.code));
          setWhich(null);
          setCode("");
        }}
        onCancel={() => setWhich(null)}
      >
        {which && (
          <fieldset className="grid gap-2">
            {which.hits.map((hit, i) => (
              <label key={i} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="whichHit"
                  value={String(i)}
                  checked={which.picked === i}
                  onChange={() => setWhich((w) => (w ? { ...w, picked: i } : w))}
                />
                <Swatch hex={hit.colorHex} />
                <span>
                  {hit.brand
                    ? t("filament:spools.filamentOption", {
                        brand: hit.brand,
                        name: hit.name,
                        color: hit.colorName,
                      })
                    : t("filament:spools.filamentOptionNoBrand", {
                        name: hit.name,
                        color: hit.colorName,
                      })}
                </span>
                {hit.grams !== null && (
                  <span className="text-muted">{formatWeight(hit.grams)}</span>
                )}
                {hit.refill && <span className="text-muted">{t("filament:scan.refill")}</span>}
              </label>
            ))}
          </fieldset>
        )}
      </FormDialog>
      <FormDialog
        open={editing !== null}
        title={t("filament:scan.edit")}
        onCancel={() => setEditing(null)}
        onSubmit={(f) => {
          if (!editing) return;
          const code = codeOf(text(f, "barcode"), editing.code);
          // A wrong check digit: the message under the field, the window stays open.
          if (code === "invalid") {
            setBarcodeError(t("filament:spools.barcodeInvalid"));
            return;
          }
          setBarcodeError(undefined);
          const brandId = text(f, "brandId") || null;
          const brandName = picked.current.brand?.name ?? editing.brand;
          const materialId = text(f, "materialId") || editing.materialId;
          const materialName = picked.current.material?.name ?? editing.material;
          const shown = shownOf(editing, defaults);
          const price = text(f, "price");
          const purchased = text(f, "purchased");
          // The brand and material keys go in only when the pick differs from the one the window
          // opened with, and the price and date only when they differ from what the window opened
          // with, so a line that follows the default goes on following it.
          const change = {
            ...(brandId !== editing.brandId || brandName !== editing.brand
              ? { brand: brandId ? { id: brandId, name: brandName } : null }
              : {}),
            ...(materialId !== editing.materialId || materialName !== editing.material
              ? { material: { id: materialId ?? "", name: materialName } }
              : {}),
            name: text(f, "name"),
            colorName: text(f, "colorName"),
            colorHex: text(f, "colorHex"),
            grams: num(text(f, "initialGrams")),
            ...(price !== shown.price ? { price } : {}),
            ...(purchased !== shown.purchased ? { purchased } : {}),
            ...(code === null ? { code: null } : code ? { code } : {}),
            ...(manage && (editing.source.kind === "catalog" || editing.source.kind === "database")
              ? { saveToCatalog: f.has("saveToCatalog") }
              : {}),
          };
          setLines((ls) => ls.map((l) => (l.key === editing.key ? editLine(l, change) : l)));
          setEditing(null);
        }}
      >
        {editing && (
          <LineFields
            key={editing.key}
            brandId={editing.brandId}
            materialId={editing.materialId}
            material={editing.material}
            name={editing.name}
            colorHex={editing.colorHex}
            colorName={editing.colorName}
            code={editing.code}
            initialGrams={editing.spool?.initialGrams ?? DEFAULT_GRAMS}
            price={shownOf(editing, defaults).price}
            purchased={shownOf(editing, defaults).purchased}
            required={editing.source.kind === "manual"}
            barcodeError={barcodeError}
            saveToCatalog={
              manage && (editing.source.kind === "catalog" || editing.source.kind === "database")
                ? editing.saveToCatalog !== false
                : undefined
            }
            onPickBrand={(row) => {
              picked.current.brand = row ? { id: row.id, name: row.name } : undefined;
            }}
            onPickMaterial={(row) => {
              picked.current.material = row ? { id: row.id, name: row.name } : undefined;
            }}
          />
        )}
      </FormDialog>
      <SuggestDialog
        open={suggesting !== null}
        details={suggesting ? lineDetails(suggesting) : {}}
        query={
          suggesting
            ? {
                brand: suggesting.brand,
                material: suggesting.material,
                name: suggesting.name,
                color: suggesting.colorName,
                code: suggesting.code?.code,
              }
            : {}
        }
        onSuggested={() => {
          if (suggesting)
            setLines((ls) =>
              ls.map((l) => (l.key === suggesting.key ? { ...l, suggested: true } : l)),
            );
          setSuggesting(null);
        }}
        onCancel={() => setSuggesting(null)}
      />
    </>
  );
}
