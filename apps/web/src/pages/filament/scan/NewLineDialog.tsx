import type { ScanCatalogHit, ScanDatabaseHit } from "@3d-maker-suite/core";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FormDialog } from "../../../components/FormDialog.tsx";
import { FindColor } from "./FindColor.tsx";
import { LineFields } from "./LineFields.tsx";
import {
  changeOf,
  codeOf,
  DEFAULT_GRAMS,
  editLine,
  lineFor,
  type PickedRows,
  type ScanCode,
  type ScanDefaults,
  type ScanLine,
} from "./lines.ts";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/**
 * The New spool window (Step 5): what a code found nowhere opens — Edit's fields with the scanned
 * code in Barcode and the defaults' price and date, the note that filling the spool in once makes
 * the next scan find it, and the fold that finds the color instead above them. Its Add gives the
 * page the form and the Barcode's code (`null` when the field is empty); a wrong check digit shows
 * the message under the field and keeps the window open. Without a code (Search with an empty
 * field) the fold starts open, to find the color by hand. A color found there fills the fields and
 * adds nothing: Add then gives the page that color's line with what was changed in the fields
 * (`onAddFound`).
 */
export function NewLineDialog({
  open,
  code,
  defaults,
  manage,
  hasDb,
  admin,
  onAdd,
  onAddFound,
  onCancel,
}: {
  open: boolean;
  /** The scanned code, in the Barcode field and on the line the Add makes; none for a find by hand. */
  code?: ScanCode;
  defaults: ScanDefaults;
  manage: boolean;
  hasDb: boolean;
  admin: boolean;
  /** The form, the Barcode's code, and the Brand/Material picks the fields named themselves. */
  onAdd: (f: FormData, barcode: ScanCode | null, picked: PickedRows) => void;
  /** The line of a color found in the fold, with the fields' changes on it. */
  onAddFound: (line: ScanLine) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState<string>();
  // The Brand and Material picks, for the line's names.
  const picked = useRef<PickedRows>({});
  // The color the fold found, and what the other fields held then: finding it keeps them.
  const [found, setFound] = useState<{
    line: ScanLine;
    barcode: string;
    grams: string;
    price: string;
    purchased: string;
  }>();
  const fields = useRef<HTMLDivElement>(null);
  const filled = useRef<HTMLParagraphElement>(null);
  const line = found?.line;

  const onHit = (hit: ScanCatalogHit | ScanDatabaseHit) => {
    const f = new FormData(fields.current?.closest("form") ?? undefined);
    picked.current = {};
    setError(undefined);
    setFound({
      line: lineFor(hit, code),
      barcode: text(f, "barcode"),
      grams: text(f, "initialGrams"),
      price: text(f, "price"),
      purchased: text(f, "purchased"),
    });
  };

  // The filled fields are under the fold: bring them into view and say what happened.
  useEffect(() => {
    if (!line) return;
    filled.current?.focus({ preventScroll: true });
    filled.current?.scrollIntoView({ block: "start" });
  }, [line]);

  return (
    <FormDialog
      open={open}
      title={t("filament:scan.newTitle")}
      submitLabel={t("filament:scan.add")}
      onCancel={onCancel}
      before={
        open ? (
          <div className="grid gap-4">
            {!code && <p>{t("filament:scan.byHandBody")}</p>}
            {!manage && !line && <p>{t("filament:scan.noRight")}</p>}
            {code && manage && !line && <p>{t("filament:scan.notFoundBody")}</p>}
            <FindColor hasDb={hasDb} admin={admin} byHand={!code} onHit={onHit} />
          </div>
        ) : undefined
      }
      onSubmit={(f) => {
        const barcode = codeOf(text(f, "barcode"), code);
        if (barcode === "invalid") {
          setError(t("filament:spools.barcodeInvalid"));
          return;
        }
        setError(undefined);
        if (line)
          onAddFound(editLine(line, changeOf(f, line, picked.current, defaults, barcode, manage)));
        else onAdd(f, barcode, picked.current);
      }}
    >
      {open && (
        <div ref={fields} className="grid gap-4">
          {line && (
            <p ref={filled} role="status" tabIndex={-1} className="scroll-mt-5 font-medium">
              {t("filament:scan.filled")}
            </p>
          )}
          <LineFields
            key={line?.key}
            brandId={line?.brandId ?? null}
            materialId={line?.materialId ?? null}
            material={line?.material ?? ""}
            name={line?.name ?? ""}
            colorHex={line?.colorHex ?? "#808080"}
            colorName={line?.colorName ?? ""}
            code={code}
            barcode={found?.barcode}
            initialGrams={found?.grams ?? DEFAULT_GRAMS}
            price={found?.price ?? defaults.price}
            purchased={found?.purchased ?? defaults.purchased}
            required={!line}
            saveToCatalog={line && manage ? true : undefined}
            barcodeHint={code ? t("filament:scan.readCodeHint") : undefined}
            barcodeError={error}
            onPickBrand={(row) => {
              picked.current.brand = row ? { id: row.id, name: row.name } : undefined;
            }}
            onPickMaterial={(row) => {
              picked.current.material = row ? { id: row.id, name: row.name } : undefined;
            }}
          />
        </div>
      )}
    </FormDialog>
  );
}
