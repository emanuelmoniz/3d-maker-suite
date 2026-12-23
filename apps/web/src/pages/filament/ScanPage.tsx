import type { ScanCatalogHit, ScanDatabaseHit, SpoolBatchLine } from "@3d-maker-suite/core";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { ColorChip } from "../../components/ColorChip.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { type Column, DataTable } from "../../components/DataTable.tsx";
import { DateInput } from "../../components/DateInput.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SaveBar, useBack } from "../../components/SaveBar.tsx";
import { Section } from "../../components/Section.tsx";
import { useCan } from "../../lib/auth.ts";
import { textLink } from "../../lib/cx.ts";
import { dateInputToIso, formatWeight } from "../../lib/format.ts";
import { useCapable } from "../../lib/integrations.ts";
import { lookupCode, useSaveBatch } from "../../lib/scan.ts";
import { CatalogSelect } from "./CatalogSelect.tsx";

/** The scanned code a line adds to its color (a catalog hit's color already has it: no code). */
type ScanCode = NonNullable<SpoolBatchLine["code"]>;

/** Where a line's color comes from: the Catalog's color, or a filament database's color. */
type ScanSource =
  | { kind: "catalog"; colorId: string }
  | {
      kind: "database";
      integrationId: string;
      brand: string;
      material: string;
      name: string;
      colorName: string;
    };

/** What a line shows of its filament. */
type Look = {
  brand: string;
  brandId: string | null;
  material: string;
  materialId: string | null;
  name: string;
  colorName: string;
  colorHex: string;
};

/**
 * One line of the scan list: its source, the code, how many, and what Edit changed. The line shows
 * its current look; `hit` keeps the one the lookup found, so `spool` holds only what Edit changed.
 */
type ScanLine = Look & {
  key: string;
  source: ScanSource;
  code?: ScanCode;
  quantity: number;
  hit: Look;
  /** The weight the box says; the spool starts at 1,000 g unless Edit says otherwise. */
  grams: number | null;
  /** What Edit changed on the color, only the changed fields. */
  spool?: SpoolBatchLine["spool"];
  saveToCatalog?: boolean;
};

const STORE = "scan-list";
const DEFAULT_GRAMS = 1000;
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (v: string, scale = 1) => (v ? Math.round(Number(v) * scale) : null);
const clampQty = (v: string) => Math.min(50, Math.max(1, Math.round(Number(v) || 1)));

/** The list lives in the browser until it is saved or cleared. */
const readStored = (): ScanLine[] => {
  try {
    const raw = sessionStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as ScanLine[]) : [];
  } catch {
    return [];
  }
};

/** Two lines are the same spool source: the Catalog's color, or the database's five names. */
const sameSource = (a: ScanSource, b: ScanSource) => {
  if (a.kind !== b.kind) return false;
  if (a.kind === "catalog") return b.kind === "catalog" && a.colorId === b.colorId;
  return (
    b.kind === "database" &&
    a.integrationId === b.integrationId &&
    a.brand === b.brand &&
    a.material === b.material &&
    a.name === b.name &&
    a.colorName === b.colorName
  );
};

const lookOf = (hit: ScanCatalogHit | ScanDatabaseHit): Look => ({
  brand: hit.brand,
  brandId: hit.brandId,
  material: hit.material,
  materialId: hit.materialId,
  name: hit.name,
  colorName: hit.colorName,
  colorHex: hit.colorHex,
});

const fromCatalog = (hit: ScanCatalogHit): ScanLine => ({
  key: crypto.randomUUID(),
  source: { kind: "catalog", colorId: hit.colorId },
  quantity: 1,
  ...lookOf(hit),
  hit: lookOf(hit),
  grams: hit.grams,
});

const fromDatabase = (hit: ScanDatabaseHit, code: ScanCode): ScanLine => ({
  key: crypto.randomUUID(),
  source: {
    kind: "database",
    integrationId: hit.integrationId,
    brand: hit.brand,
    material: hit.material,
    name: hit.name,
    colorName: hit.colorName,
  },
  code,
  quantity: 1,
  ...lookOf(hit),
  hit: lookOf(hit),
  grams: hit.grams,
});

const toBatchLine = (l: ScanLine): SpoolBatchLine => ({
  quantity: l.quantity,
  ...(l.code ? { code: l.code } : {}),
  source:
    l.source.kind === "catalog"
      ? { colorId: l.source.colorId }
      : {
          database: {
            integrationId: l.source.integrationId,
            brand: l.source.brand,
            material: l.source.material,
            name: l.source.name,
            colorName: l.source.colorName,
          },
        },
  spool: l.spool ?? {},
  ...(l.saveToCatalog === undefined ? {} : { saveToCatalog: l.saveToCatalog }),
});

/**
 * Scan codes to add several spools at once (Step 24): type a code, look it up in the Catalog and
 * the filament databases, and one line per hit; the list is saved in one batch.
 */
export function ScanPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const back = useBack();
  const [lines, setLines] = useState<ScanLine[]>(readStored);
  const [code, setCode] = useState("");
  const [note, setNote] = useState<string>();
  const [error, setError] = useState<string>();
  const [hasDb, setHasDb] = useState(false);
  const [again, setAgain] = useState<ScanLine | null>(null);
  const [editing, setEditing] = useState<ScanLine | null>(null);
  const [clearing, setClearing] = useState(false);
  // The brand and material names Edit picked, for the line's title.
  const picked = useRef<{ brand?: string; material?: string }>({});
  const [purchasedAt, setPurchasedAt] = useState("");
  const [price, setPrice] = useState("");
  const [location, setLocation] = useState("");
  const capable = useCapable("spools").length > 0;
  const manage = useCan("catalog", "manage");
  const lookup = useMutation({
    mutationFn: (q: string) => lookupCode({ code: q }),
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

  const add = async () => {
    const q = code.trim();
    if (!q || lookup.isPending) return;
    setNote(undefined);
    setError(undefined);
    const res = await lookup.mutateAsync(q).catch(() => undefined);
    if (!res) return; // the request itself failed; nothing is added
    if (res.parsed.kind === "invalid") return setError(t("filament:scan.invalid"));
    const hits = res.catalog.length + res.database.length;
    if (!hits) return setNote(t("filament:scan.notFound"));
    if (hits > 1) return setNote(t("filament:scan.several"));
    // hits is one: the single hit is in one of the two lists.
    const hit = res.catalog[0] ?? res.database[0];
    if (!hit) return;
    const line =
      "integrationId" in hit
        ? fromDatabase(hit, { kind: res.parsed.kind, code: res.parsed.code })
        : fromCatalog(hit);
    const same = lines.find((l) => sameSource(l.source, line.source));
    if (same) return setAgain(same);
    setLines((ls) => [...ls, line]);
    setCode("");
  };

  const total = lines.reduce((n, l) => n + l.quantity, 0);
  const onSave = () => {
    if (!lines.length) return;
    save.mutate(
      {
        purchasedAt: purchasedAt ? dateInputToIso(purchasedAt) : undefined,
        pricePaid: num(price, 100) ?? undefined,
        location: location || undefined,
        lines: lines.map(toBatchLine),
      },
      {
        onSuccess: () => {
          try {
            // The count travels through storage: the Filament page's default status filter
            // replaces the location, which would drop a router state.
            sessionStorage.setItem("scan-saved", String(total));
            sessionStorage.removeItem(STORE);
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
          {l.brand
            ? t("filament:spools.filamentOption", {
                brand: l.brand,
                name: l.name,
                color: l.colorName,
              })
            : t("filament:spools.filamentOptionNoBrand", { name: l.name, color: l.colorName })}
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
      id: "actions",
      header: t("common:table.actions"),
      rowActions: "row",
      cell: (l) => (
        <span className="flex gap-2">
          <Button
            onClick={() => {
              picked.current = {};
              setEditing(l);
            }}
          >
            {t("filament:scan.edit")}
          </Button>
          <Button
            variant="danger"
            onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
          >
            {t("filament:scan.remove")}
          </Button>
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
            note={lookup.isPending && hasDb ? t("filament:scan.checking") : note}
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
        <Section title={t("filament:scan.forAll")}>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label={t("filament:spools.purchasedAt")}>
              {(p) => <DateInput {...p} value={purchasedAt} onChange={setPurchasedAt} />}
            </FormField>
            <FormField label={t("filament:scan.pricePerSpool")}>
              {(p) => (
                <input
                  {...p}
                  type="number"
                  min={0}
                  step={0.01}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className={inputClass}
                />
              )}
            </FormField>
            <FormField label={t("filament:spools.locationLabel")}>
              {(p) => (
                <input
                  {...p}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={inputClass}
                />
              )}
            </FormField>
          </div>
        </Section>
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
          setClearing(false);
        }}
        onCancel={() => setClearing(false)}
      />
      <FormDialog
        open={editing !== null}
        title={t("filament:scan.edit")}
        onCancel={() => setEditing(null)}
        onSubmit={(f) => {
          if (!editing) return;
          // The line shows the form; only what differs from the lookup's hit goes on its spool.
          const brandId = text(f, "brandId") || null;
          const look: Look = {
            brandId,
            brand: brandId ? (picked.current.brand ?? editing.brand) : "",
            materialId: text(f, "materialId") || editing.materialId,
            material: picked.current.material ?? editing.material,
            name: text(f, "name"),
            colorName: text(f, "colorName"),
            colorHex: text(f, "colorHex"),
          };
          const { hit } = editing;
          const spool: SpoolBatchLine["spool"] = {};
          if (look.brandId !== hit.brandId) spool.brandId = look.brandId;
          if (look.materialId && look.materialId !== hit.materialId)
            spool.materialId = look.materialId;
          if (look.name !== hit.name) spool.name = look.name || null;
          if (look.colorName !== hit.colorName) spool.colorName = look.colorName || null;
          if (look.colorHex !== hit.colorHex) spool.colorHex = look.colorHex;
          const grams = num(text(f, "initialGrams"));
          if (grams !== null && grams !== DEFAULT_GRAMS) spool.initialGrams = grams;
          setLines((ls) =>
            ls.map((l) =>
              l.key === editing.key
                ? {
                    ...l,
                    ...look,
                    spool: Object.keys(spool).length ? spool : undefined,
                    saveToCatalog: manage ? f.has("saveToCatalog") : undefined,
                  }
                : l,
            ),
          );
          setEditing(null);
        }}
      >
        {editing && (
          <div key={editing.key} className="grid gap-4">
            <CatalogSelect
              kind="filament-brands"
              name="brandId"
              label={t("filament:spools.brand")}
              addLabel={t("filament:catalog.brands.add")}
              defaultValue={editing.brandId}
              onPick={(row) => {
                picked.current.brand = row?.name;
              }}
            />
            <CatalogSelect
              kind="filament-materials"
              name="materialId"
              label={t("filament:spools.material")}
              addLabel={t("filament:catalog.materials.add")}
              required
              defaultValue={editing.materialId}
              onPick={(row) => {
                picked.current.material = row?.name;
              }}
            />
            <FormField label={t("filament:spools.filamentName")}>
              {(p) => (
                <input {...p} name="name" className={inputClass} defaultValue={editing.name} />
              )}
            </FormField>
            <FormField label={t("filament:spools.color")}>
              {(p) => (
                <input
                  {...p}
                  name="colorHex"
                  type="color"
                  className={inputClass}
                  defaultValue={editing.colorHex}
                />
              )}
            </FormField>
            <FormField label={t("filament:spools.colorName")}>
              {(p) => (
                <input
                  {...p}
                  name="colorName"
                  className={inputClass}
                  defaultValue={editing.colorName}
                />
              )}
            </FormField>
            <FormField label={t("filament:spools.initial")}>
              {(p) => (
                <input
                  {...p}
                  name="initialGrams"
                  type="number"
                  min={0}
                  step={0.01}
                  className={inputClass}
                  defaultValue={editing.spool?.initialGrams ?? DEFAULT_GRAMS}
                />
              )}
            </FormField>
            {manage && (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="saveToCatalog"
                  defaultChecked={editing.saveToCatalog !== false}
                />
                {t("filament:scan.saveToCatalog")}
              </label>
            )}
          </div>
        )}
      </FormDialog>
    </>
  );
}
