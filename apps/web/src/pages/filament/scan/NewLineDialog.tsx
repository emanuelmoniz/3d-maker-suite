import type { ScanCatalogHit, ScanDatabaseHit } from "@3d-maker-suite/core";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FormDialog } from "../../../components/FormDialog.tsx";
import { FindColor } from "./FindColor.tsx";
import { LineFields } from "./LineFields.tsx";
import { codeOf, DEFAULT_GRAMS, type ScanCode, type ScanDefaults } from "./lines.ts";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/**
 * The New spool window (Step 5): what a code found nowhere opens — Edit's fields with the scanned
 * code in Barcode and the defaults' price and date, the note that filling the spool in once makes
 * the next scan find it, and the fold that finds the color instead above them. Its Add gives the
 * page the form and the Barcode's code (`null` when the field is empty); a wrong check digit shows
 * the message under the field and keeps the window open.
 */
export function NewLineDialog({
  open,
  code,
  defaults,
  manage,
  hasDb,
  admin,
  onAdd,
  onHit,
  onMany,
  onCancel,
}: {
  open: boolean;
  /** The scanned code, in the Barcode field and on the line the Add makes. */
  code: ScanCode;
  defaults: ScanDefaults;
  manage: boolean;
  hasDb: boolean;
  admin: boolean;
  /** The form, the Barcode's code, and the Brand/Material picks the fields named themselves. */
  onAdd: (
    f: FormData,
    barcode: ScanCode | null,
    picked: { brand?: { id: string; name: string }; material?: { id: string; name: string } },
  ) => void;
  onHit: (hit: ScanCatalogHit | ScanDatabaseHit) => void;
  onMany: (hits: (ScanCatalogHit | ScanDatabaseHit)[]) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState<string>();
  // The Brand and Material picks, for the line's names.
  const picked = useRef<{
    brand?: { id: string; name: string };
    material?: { id: string; name: string };
  }>({});
  return (
    <FormDialog
      open={open}
      title={t("filament:scan.newTitle")}
      submitLabel={t("filament:scan.add")}
      onCancel={onCancel}
      before={
        open ? (
          <div className="grid gap-4">
            <p>{manage ? t("filament:scan.notFoundBody") : t("filament:scan.noRight")}</p>
            <FindColor hasDb={hasDb} admin={admin} onHit={onHit} onMany={onMany} />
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
        onAdd(f, barcode, picked.current);
      }}
    >
      {open && (
        <LineFields
          brandId={null}
          materialId={null}
          material=""
          name=""
          colorHex="#808080"
          colorName=""
          code={code}
          initialGrams={DEFAULT_GRAMS}
          price={defaults.price}
          purchased={defaults.purchased}
          required
          barcodeHint={t("filament:scan.readCodeHint")}
          barcodeError={error}
          onPickBrand={(row) => {
            picked.current.brand = row ? { id: row.id, name: row.name } : undefined;
          }}
          onPickMaterial={(row) => {
            picked.current.material = row ? { id: row.id, name: row.name } : undefined;
          }}
        />
      )}
    </FormDialog>
  );
}
