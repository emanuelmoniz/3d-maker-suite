import {
  IMPORT_ENTITIES,
  type ImportEntity,
  SHEET_FORMATS,
  type SheetFormat,
} from "@3d-maker-suite/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { FormField } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { useFileExport, useTemplate } from "../../lib/import.ts";
import { ENTITIES, templateBody } from "./entities.ts";
import { FILE_KINDS, type FileKind, isFileKind, useFileKinds } from "./fileKinds.ts";

// i18n keys are written out in full so `pnpm i18n:check` can see them.
const FORMATS: Record<SheetFormat, string> = {
  xlsx: "import:formats.xlsx",
  csv: "import:formats.csv",
  json: "import:formats.json",
};

/** The format a template or an export is written as. */
export function FormatField({
  value,
  onChange,
}: {
  value: SheetFormat;
  onChange: (f: SheetFormat) => void;
}) {
  const { t } = useTranslation();
  return (
    <FormField label={t("import:formats.label")}>
      {(p) => (
        <Combobox
          {...p}
          value={value}
          onChange={(v) => onChange(v as SheetFormat)}
          options={SHEET_FORMATS.map((f) => ({ value: f, label: t(FORMATS[f]) }))}
        />
      )}
    </FormField>
  );
}

export function ExportSection() {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<ImportEntity | FileKind>("spools");
  const [format, setFormat] = useState<SheetFormat>("xlsx");
  const fileKinds = useFileKinds();
  // A spreadsheet export and a file export; only the picked one ever runs.
  const sheet = useTemplate(choice as ImportEntity, "export");
  const file = useFileExport(isFileKind(choice) ? FILE_KINDS[choice].path : "");
  const name = t(isFileKind(choice) ? FILE_KINDS[choice].label : ENTITIES[choice].label);

  return (
    <section aria-label={t("import:exportAll.title")} className="grid gap-4">
      <div className="grid gap-2 rounded-lg border border-border bg-surface p-4">
        <div className="flex items-center gap-1.5">
          <h3 className="font-medium">
            {t(isFileKind(choice) ? "import:files.title" : "import:exportAll.sheetTitle")}
          </h3>
          <HintIcon
            text={t(isFileKind(choice) ? "import:files.exportHint" : "import:exportAll.sheetHint")}
          />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <FormField label={t("import:exportAll.sheetWhat")}>
            {(p) => (
              <Combobox
                {...p}
                value={choice}
                onChange={(v) => setChoice(v as ImportEntity | FileKind)}
                options={[
                  ...IMPORT_ENTITIES.map((e) => ({ value: e, label: t(ENTITIES[e].label) })),
                  ...fileKinds.map((k) => ({ value: k, label: t(FILE_KINDS[k].label) })),
                ]}
              />
            )}
          </FormField>
          {isFileKind(choice) ? (
            <p className="text-sm text-muted">{t(FILE_KINDS[choice].note)}</p>
          ) : (
            <FormatField value={format} onChange={setFormat} />
          )}
          <Button
            busy={isFileKind(choice) ? file.isPending : sheet.isPending}
            onClick={() => {
              if (isFileKind(choice)) {
                const { ext } = FILE_KINDS[choice];
                file.mutate({ filename: t("import:export.filename", { name, ext }) });
              } else {
                sheet.mutate({
                  filename: t("import:export.filename", { name, ext: format }),
                  body: templateBody(choice, t),
                  format,
                });
              }
            }}
          >
            {t("import:export.download")}
          </Button>
        </div>
        {(isFileKind(choice) ? file.isError : sheet.isError) && (
          <p role="alert" className="text-bad">
            {t("import:template.error")}
          </p>
        )}
      </div>
    </section>
  );
}
