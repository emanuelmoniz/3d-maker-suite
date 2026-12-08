import { DOCUMENT_TEMPLATE_TYPES, type DocumentTemplateRow } from "@3d-maker-suite/core";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { useDocumentTemplateActions, useDocumentTemplates } from "../../lib/templates.ts";
import {
  DOCUMENT_TYPE_LABELS,
  DocumentTemplateDialog,
  FORMAT_LABELS,
  LAYOUT_LABELS,
} from "./DocumentTemplateDialog.tsx";
import { TemplatesTable } from "./TemplatesTable.tsx";

/**
 * Settings → Documents (6.5.0 Step 2): everything about the documents the app makes, starting with
 * the document templates, which left Accounting. Type-agnostic: orders and invoices come here too.
 */
export function DocumentsPage() {
  const { t } = useTranslation();
  const list = useDocumentTemplates();
  const actions = useDocumentTemplateActions();
  const [editing, setEditing] = useState<DocumentTemplateRow | "new" | null>(null);
  const current = editing === "new" ? null : editing;
  const save = current ? actions.patch : actions.create;
  const typeLabel = (type: string) => t(DOCUMENT_TYPE_LABELS[type as "quote"]);

  return (
    <>
      <PageHeader
        title={t("settings:documents.title")}
        description={t("settings:documents.description")}
        actions={
          <Button
            variant="primary"
            onClick={() => {
              actions.create.reset();
              setEditing("new");
            }}
          >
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
          onEdit={(x) => {
            actions.patch.reset();
            setEditing(x);
          }}
          columns={[
            {
              id: "paper",
              header: t("settings:templateTable.columns.paper"),
              cell: (x) => t(FORMAT_LABELS[x.format]),
              sortValue: (x) => t(FORMAT_LABELS[x.format]),
            },
            {
              id: "layout",
              header: t("settings:templateTable.columns.layout"),
              cell: (x) => t(LAYOUT_LABELS[x.layout]),
              sortValue: (x) => t(LAYOUT_LABELS[x.layout]),
            },
          ]}
        />
      )}
      {editing && (
        <DocumentTemplateDialog
          template={current}
          busy={save.isPending}
          error={save.isError ? t("settings:templateTable.errors.save") : undefined}
          onCancel={() => setEditing(null)}
          onSave={(f) =>
            (current
              ? actions.patch.mutateAsync({ id: current.id, ...f })
              : actions.create.mutateAsync(f)
            ).then(
              () => setEditing(null),
              () => undefined,
            )
          }
        />
      )}
    </>
  );
}
