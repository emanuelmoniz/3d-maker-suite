import {
  DOCUMENT_FORMATS,
  DOCUMENT_LAYOUTS,
  DOCUMENT_TEMPLATE_TYPES,
  type DocumentTemplateType,
} from "@3d-maker-suite/core";
import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { useDocumentTemplateActions, useDocumentTemplates } from "../../lib/templates.ts";
import type { StartFrom } from "./documents/DocumentTemplatePage.tsx";
import { SelectField } from "./documents/fields.tsx";
import { DOCUMENT_TYPE_LABELS, FORMAT_LABELS, LAYOUT_LABELS } from "./documents/labels.ts";
import { TemplatesTable } from "./TemplatesTable.tsx";

const START_LABELS = {
  builtIn: "settings:documents.start.builtIn",
  empty: "settings:documents.start.empty",
} as const;
const START_HINTS = {
  builtIn: "settings:documents.start.builtInHint",
  empty: "settings:documents.start.emptyHint",
} as const;

/** Where a new template starts (6.5.0 Step 8): its type, and its type's built-in or empty. */
function NewTemplateDialog({ onCancel }: { onCancel: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [type, setType] = useState<DocumentTemplateType>("quote");
  const [start, setStart] = useState<StartFrom>("builtIn");
  return (
    <FormDialog
      open
      title={t("settings:documents.new")}
      submitLabel={t("settings:documents.start.submit")}
      onCancel={onCancel}
      onSubmit={() =>
        navigate({
          to: "/settings/documents/new",
          search: { type, start } as never,
        })
      }
    >
      {DOCUMENT_TEMPLATE_TYPES.length > 1 && (
        <SelectField
          label={t("settings:documents.templates.type")}
          value={type}
          options={DOCUMENT_TEMPLATE_TYPES.map((x) => ({
            value: x,
            label: t(DOCUMENT_TYPE_LABELS[x]),
          }))}
          onChange={setType}
        />
      )}
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-medium">{t("settings:documents.start.title")}</legend>
        {(["builtIn", "empty"] as const).map((x) => (
          <label
            key={x}
            className="flex cursor-pointer gap-3 rounded-md border border-border p-3 has-checked:border-accent has-checked:bg-accent-soft"
          >
            <input
              type="radio"
              name="start"
              value={x}
              checked={start === x}
              onChange={() => setStart(x)}
              className="mt-1 accent-accent"
            />
            <span className="grid gap-0.5">
              <span className="font-medium">
                {t(START_LABELS[x], { type: t(DOCUMENT_TYPE_LABELS[type]) })}
              </span>
              <span className="text-muted">{t(START_HINTS[x])}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </FormDialog>
  );
}

/**
 * Settings → Documents (6.5.0 Step 2): everything about the documents the app makes, starting with
 * the document templates, which left Accounting. Type-agnostic: orders and invoices come here too.
 * A template opens in its editor page (Step 8).
 */
export function DocumentsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const list = useDocumentTemplates();
  const actions = useDocumentTemplateActions();
  const [adding, setAdding] = useState(false);
  const typeLabel = (type: string) => t(DOCUMENT_TYPE_LABELS[type as "quote"]);

  return (
    <>
      <PageHeader
        title={t("settings:documents.title")}
        description={t("settings:documents.description")}
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            {t("settings:documents.new")}
          </Button>
        }
      />
      {list.isError && (
        <p role="alert" className="text-bad">
          {t("settings:loadError")}
        </p>
      )}
      {list.data && (
        <TemplatesTable
          label={t("settings:documents.templates.title")}
          rows={list.data}
          types={DOCUMENT_TEMPLATE_TYPES}
          typeLabel={typeLabel}
          actions={actions}
          removeBody={t("settings:documents.templates.removeBody")}
          onEdit={(x) => navigate({ to: "/settings/documents/$id", params: { id: x.id } })}
          columns={[
            {
              id: "paper",
              header: t("settings:templateTable.columns.paper"),
              cell: (x) => t(FORMAT_LABELS[x.format]),
              sortValue: (x) => t(FORMAT_LABELS[x.format]),
              filterValue: (x) => x.format,
              filterOptions: DOCUMENT_FORMATS.map((x) => ({
                value: x,
                label: t(FORMAT_LABELS[x]),
              })),
            },
            {
              id: "layout",
              header: t("settings:templateTable.columns.layout"),
              cell: (x) => t(LAYOUT_LABELS[x.layout]),
              sortValue: (x) => t(LAYOUT_LABELS[x.layout]),
              filterValue: (x) => x.layout,
              filterOptions: DOCUMENT_LAYOUTS.map((x) => ({
                value: x,
                label: t(LAYOUT_LABELS[x]),
              })),
            },
          ]}
        />
      )}
      {adding && <NewTemplateDialog onCancel={() => setAdding(false)} />}
    </>
  );
}
