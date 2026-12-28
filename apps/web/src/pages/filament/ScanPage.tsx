import type { ScanCatalogHit, ScanDatabaseHit, ScanLookupQuery } from "@3d-maker-suite/core";
import { docsUrl } from "@3d-maker-suite/core";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Pencil, ScanBarcode, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Collapsible } from "../../components/Collapsible.tsx";
import { ColorChip } from "../../components/ColorChip.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { type Column, DataTable } from "../../components/DataTable.tsx";
import { DateInput } from "../../components/DateInput.tsx";
import { DeleteBar } from "../../components/DeleteBar.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { IconButton } from "../../components/IconButton.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SaveBar, useBack } from "../../components/SaveBar.tsx";
import { SelectionResult } from "../../components/SelectionBar.tsx";
import { Swatch } from "../../components/Swatch.tsx";
import { useCan } from "../../lib/auth.ts";
import { useFilamentBrands, useFilamentMaterials } from "../../lib/catalog.ts";
import { textLink } from "../../lib/cx.ts";
import { dateInputToIso, formatWeight } from "../../lib/format.ts";
import { useCapable } from "../../lib/integrations.ts";
import { lookupCode, useDatabaseOn, useSaveBatch } from "../../lib/scan.ts";
import { SuggestDialog } from "./SuggestDialog.tsx";
import { BulkLinesDialog } from "./scan/BulkLinesDialog.tsx";
import { CameraScan, canUseCamera } from "./scan/CameraScan.tsx";
import { LineFields } from "./scan/LineFields.tsx";
import {
  codeOf,
  DEFAULT_GRAMS,
  DEFAULTS_STORE,
  EMPTY_DEFAULTS,
  editLine,
  type LineChange,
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
import { NewLineDialog } from "./scan/NewLineDialog.tsx";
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
  // Step 5: a code the lookup found nowhere opens the New spool window with it; Search with an
  // empty field opens it with no code.
  const [newLine, setNewLine] = useState<{ code?: ScanCode } | null>(null);
  const [camera, setCamera] = useState(false);
  const cameraOk = canUseCamera();
  const [which, setWhich] = useState<{
    hits: (ScanCatalogHit | ScanDatabaseHit)[];
    code?: ScanCode;
    picked: number;
  } | null>(null);
  const capable = useCapable("spools").length > 0;
  const databaseOn = useDatabaseOn();
  const manage = useCan("catalog", "manage");
  const admin = useCan("integrations.manage");
  const brands = useFilamentBrands().data ?? [];
  const materials = useFilamentMaterials().data ?? [];
  // Step 6: the ticked lines, the bulk edit window over them, and what it changed.
  const [bulkIds, setBulkIds] = useState<string[]>([]);
  const [bulkEditing, setBulkEditing] = useState(false);
  const [bulkResult, setBulkResult] = useState<number | null>(null);
  const lookup = useMutation({
    mutationFn: (q: ScanLookupQuery) => lookupCode(q),
    onSuccess: (r) => setHasDb(r.hasDatabase),
  });
  const save = useSaveBatch();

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

  /** A line joins the list; the same source again asks to add one more spool. */
  const addLine = (line: ScanLine) => {
    const same = lines.find((l) => sameSource(l.source, line.source));
    if (same) setAgain(same);
    else setLines((ls) => [...ls, line]);
  };

  /**
   * Step 5's add path: the typed code, or one the camera or a photo read (Step 25). While a window
   * is open the camera's reads are ignored: one code, one window, one question.
   */
  const add = async (raw?: string) => {
    if (raw !== undefined && (newLine !== null || which !== null || again !== null)) return;
    const q = (raw ?? code).trim();
    if (lookup.isPending) return;
    setError(undefined);
    if (!q) {
      // Nothing typed: the New spool window opens to find the color by hand.
      if (raw === undefined) setNewLine({});
      return;
    }
    const res = await lookup.mutateAsync({ code: q }).catch(() => undefined);
    if (!res) return; // the request itself failed; nothing is added
    if (res.parsed.kind === "invalid") return setError(t("filament:scan.invalid"));
    const scanned: ScanCode = { kind: res.parsed.kind, code: res.parsed.code };
    // A line already holds this code — a second box of the same spool: ask for one more, not for
    // everything again.
    const same = lines.find((l) => l.code?.kind === scanned.kind && l.code.code === scanned.code);
    if (same) return setAgain(same);
    const hits = [...res.catalog, ...res.database];
    if (!hits.length) {
      // Nothing found: the New spool window opens with the code (Step 5).
      setNewLine({ code: scanned });
      return;
    }
    if (hits.length > 1) return setWhich({ hits, code: scanned, picked: -1 });
    const hit = hits[0];
    if (!hit) return;
    addLine(lineFor(hit, scanned));
    // A code the camera or a photo read leaves what is typed in the field alone.
    if (raw === undefined) setCode("");
  };

  /**
   * The window's Add: what the by-hand form made — with `catalog` manage a `manual` line that
   * makes the color and takes the Barcode's code, without it a `none` line whose code is not
   * remembered. The weight, price and date go on through `editLine`; the price and date only when
   * they differ from the defaults'.
   */
  const onNewLine = (
    f: FormData,
    barcode: ScanCode | null,
    pickedRows: { brand?: { id: string; name: string }; material?: { id: string; name: string } },
  ) => {
    if (!newLine) return;
    const materialId = text(f, "materialId");
    const fields = {
      materialId,
      name: text(f, "name"),
      colorName: text(f, "colorName"),
      colorHex: text(f, "colorHex"),
    };
    if (!materialId || !fields.name || !fields.colorName) return;
    const material = pickedRows.material?.name ?? "";
    const brandId = text(f, "brandId") || null;
    const brandName = pickedRows.brand?.name ?? "";
    const look: Look = {
      brand: brandName,
      brandId,
      material,
      materialId: materialId || null,
      name: fields.name,
      colorName: fields.colorName,
      colorHex: fields.colorHex,
    };
    const base = { key: crypto.randomUUID(), quantity: 1, ...look, hit: look, grams: null };
    const price = text(f, "price");
    const purchased = text(f, "purchased");
    addLine(
      editLine(
        manage
          ? {
              ...base,
              source: {
                kind: "manual",
                manual: {
                  ...(brandId ? { brandId } : { brandName: brandName || undefined }),
                  ...fields,
                },
              },
            }
          : {
              ...base,
              source: { kind: "none" },
              spool: { ...(brandId ? { brandId } : {}), ...fields },
            },
        {
          grams: num(text(f, "initialGrams")),
          ...(price !== defaults.price ? { price } : {}),
          ...(purchased !== defaults.purchased ? { purchased } : {}),
          ...(manage && barcode ? { code: barcode } : {}),
        },
      ),
    );
    setNewLine(null);
    setCode("");
  };

  /** The window's find: a hit adds its line with the scanned code and closes the window. */
  const onHit = (hit: ScanCatalogHit | ScanDatabaseHit) => {
    if (!newLine) return;
    addLine(lineFor(hit, newLine.code));
    setNewLine(null);
    setCode("");
  };

  /** Several colors have the code: the window closes and **Which one is it?** opens. */
  const onMany = (hits: (ScanCatalogHit | ScanDatabaseHit)[]) => {
    if (!newLine) return;
    setWhich({ hits, code: newLine.code, picked: -1 });
    setNewLine(null);
    setCode("");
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

  /** The bulk edit window's Apply: one change on every ticked line; they stay ticked. */
  const onBulkApply = (change: LineChange) => {
    const ids = new Set(bulkIds);
    setLines((ls) => ls.map((l) => (ids.has(l.key) ? editLine(l, change) : l)));
    setBulkEditing(false);
    setBulkResult(ids.size);
  };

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
        {/* The page's main way in is the live camera; without a secure address, a photo. */}
        <PhotoScan
          onCode={add}
          primary={!cameraOk}
          before={
            cameraOk &&
            !camera && (
              <Button variant="primary" onClick={() => setCamera(true)}>
                <ScanBarcode aria-hidden="true" className="size-4" />
                {t("filament:scan.camera")}
              </Button>
            )
          }
        >
          {/* On the buttons' line on a desktop, else under them. */}
          <form
            className="sm:max-w-md xl:flex-1"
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
                    {t("filament:scan.search")}
                  </Button>
                </div>
              )}
            </FormField>
          </form>
        </PhotoScan>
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
        {lines.length ? (
          <DataTable
            label={t("filament:scan.title")}
            rows={lines}
            rowKey={(l) => l.key}
            columns={columns}
            // The lines aren't saved yet, so no right beyond the page's; the bar deletes the
            // ticked lines from the list and offers the bulk edit window over them.
            select={{
              can: true,
              name: lineName,
              bar: (s) => (
                <DeleteBar
                  {...s}
                  remove={async (ids) => {
                    const gone = new Set(ids);
                    setLines((ls) => ls.filter((l) => !gone.has(l.key)));
                    return [];
                  }}
                  busy={false}
                  title={t("filament:scan.deleteMany", { count: s.rows.length })}
                  description={t("filament:scan.deleteBody")}
                >
                  <Button
                    onClick={() => {
                      setBulkIds(s.rows.map((r) => r.id));
                      setBulkEditing(true);
                    }}
                  >
                    {t("import:edit.open")}
                  </Button>
                </DeleteBar>
              ),
            }}
            notice={
              bulkResult !== null && (
                <SelectionResult open onDismiss={() => setBulkResult(null)}>
                  <p className="font-medium">
                    {t("import:edit.result.done", { count: bulkResult })}
                  </p>
                </SelectionResult>
              )
            }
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
      {newLine && (
        <NewLineDialog
          open
          code={newLine.code}
          defaults={defaults}
          manage={manage}
          hasDb={hasDb || databaseOn}
          admin={admin}
          onAdd={onNewLine}
          onHit={onHit}
          onMany={onMany}
          onCancel={() => setNewLine(null)}
        />
      )}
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
      {bulkEditing && (
        <BulkLinesDialog
          open
          count={bulkIds.length}
          manage={manage}
          brands={brands}
          materials={materials}
          onApply={onBulkApply}
          onCancel={() => setBulkEditing(false)}
        />
      )}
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
