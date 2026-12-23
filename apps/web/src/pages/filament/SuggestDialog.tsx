import type { ScanSuggestQuery } from "@3d-maker-suite/core";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AddDialog } from "../../components/AddDialog.tsx";
import { Button } from "../../components/Button.tsx";
import { FormField } from "../../components/FormField.tsx";
import { Textarea } from "../../components/Textarea.tsx";
import { copyText } from "../../lib/clipboard.ts";
import { textLink } from "../../lib/cx.ts";
import { formatWeight } from "../../lib/format.ts";
import { suggestCode } from "../../lib/scan.ts";

/** What is known about the filament behind the code; only the known fields become detail lines. */
export type SuggestDetails = {
  gtin?: string;
  article?: string;
  brand?: string;
  material?: string;
  name?: string;
  colorName?: string;
  hex?: string;
  grams?: number | null;
  refill?: boolean;
};

/**
 * The offer to suggest a code the database copy lacks (Step 26b): the public notice, the details to
 * copy as plain text, the database's editor page, and Cancel. Nothing is sent anywhere: the user
 * submits on the database's own site. Opening it asks the server for the page and whether the copy
 * already holds the code (`known`): then it closes, unless the copy holds it with another weight or
 * refill (`differs`, Step 53), which the dialog says at its top.
 */
export function SuggestDialog({
  open,
  details,
  query,
  onSuggested,
  onCancel,
}: {
  open: boolean;
  details: SuggestDetails;
  query: ScanSuggestQuery;
  /** "Open the database" was pressed: the caller marks the code suggested and closes the dialog. */
  onSuggested: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const suggest = useQuery({
    queryKey: ["scan", "suggest", query],
    queryFn: () => suggestCode(query),
    enabled: open,
  });
  // The copy holds the code with the same weight and refill: nothing to suggest, so the dialog
  // never opens.
  useEffect(() => {
    if (open && suggest.data?.known && !suggest.data.differs) onCancel();
  }, [open, suggest.data, onCancel]);

  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (open) {
      setCopied(false);
      setManual(false);
    }
  }, [open]);

  // A barcode reads as printed (ADR-0029): without a leading zero.
  const gtin = details.gtin?.startsWith("0") ? details.gtin.slice(1) : details.gtin;
  const rows: [string, string | undefined][] = [
    [t("filament:suggest.fields.gtin"), gtin],
    [t("filament:suggest.fields.article"), details.article],
    [t("filament:suggest.fields.brand"), details.brand],
    [t("filament:suggest.fields.material"), details.material],
    [t("filament:suggest.fields.name"), details.name],
    [t("filament:suggest.fields.colorName"), details.colorName],
    [t("filament:suggest.fields.hex"), details.hex],
    [
      t("filament:suggest.fields.weight"),
      details.grams === null || details.grams === undefined
        ? undefined
        : formatWeight(details.grams),
    ],
    [
      t("filament:suggest.fields.kind"),
      details.refill === undefined
        ? undefined
        : details.refill
          ? t("filament:suggest.refill")
          : t("filament:suggest.spool"),
    ],
  ];
  const lines = rows.filter(([, value]) => value);
  const text = lines.map(([label, value]) => `${label}: ${value}`).join("\n");

  const copy = async () => {
    const ok = await copyText(text);
    if (ok) setCopied(true);
    else {
      // No clipboard here: the read-only text selects itself, the user copies by hand.
      setManual(true);
      area.current?.focus();
      area.current?.select();
    }
  };

  return (
    <AddDialog
      open={open && !!suggest.data && !(suggest.data.known && !suggest.data.differs)}
      title={t("filament:suggest.title")}
      onClose={onCancel}
    >
      <div className="grid gap-4">
        {suggest.data?.differs && <p>{t("filament:suggest.correction")}</p>}
        <p className="text-muted">{t("filament:suggest.public")}</p>
        <FormField label={t("filament:suggest.details")}>
          {(p) => (
            <Textarea
              {...p}
              ref={area}
              size="xl"
              readOnly
              value={text}
              onFocus={(e) => e.target.select()}
            />
          )}
        </FormField>
        {copied && (
          <span role="status" className="text-sm text-muted">
            {t("common:copy.copied")}
          </span>
        )}
        {manual && (
          <span role="status" className="text-sm text-muted">
            {t("filament:suggest.selectToCopy")}
          </span>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={copy}>{t("filament:suggest.copy")}</Button>
          {suggest.data && (
            <a
              href={suggest.data.url}
              target="_blank"
              rel="noreferrer"
              className={textLink}
              onClick={onSuggested}
            >
              {t("filament:suggest.open")}
            </a>
          )}
          <Button onClick={onCancel}>{t("common:actions.cancel")}</Button>
        </div>
      </div>
    </AddDialog>
  );
}
