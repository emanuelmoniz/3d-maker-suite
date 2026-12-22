import {
  DOCUMENT_TEMPLATE_TYPES,
  type DocumentTemplate,
  type DocumentTemplateRow,
  type DocumentTemplatesFile,
  type DocumentTemplateType,
  documentTemplatesFileSchema,
  EMAIL_TEMPLATE_TYPES,
  type EmailTemplate,
  type EmailTemplateRow,
  type EmailTemplatesFile,
  type EmailTemplateType,
  emailTemplatesFileSchema,
  isBuiltInTemplate,
  type TemplatesImportResult,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { type Column, DataTable } from "../../components/DataTable.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { ApiError } from "../../lib/api.ts";
import { textLink } from "../../lib/cx.ts";
import { same } from "../../lib/same.ts";
import {
  useDocumentTemplateActions,
  useDocumentTemplates,
  useEmailTemplateActions,
  useEmailTemplates,
} from "../../lib/templates.ts";
import { DOCUMENT_TYPE_LABELS } from "../settings/documents/labels.ts";
import { EMAIL_TYPE_LABELS } from "../settings/emails/labels.ts";
import type { FileKind } from "./fileKinds.ts";

/** What to do with one template of the file: the server's two, plus Skip (left out of the choices). */
type Action = "create" | "update" | "skip";

const badge = "rounded-full border border-border px-2 text-xs text-muted";

const ERRORS: Record<string, string> = {
  templates_full: "settings:templateTable.errors.templates_full",
};
const errorKey = (e: unknown) =>
  ERRORS[e instanceof ApiError ? (e.code ?? "") : ""] ?? "import:files.templates.failed";

/** What is compared: the template's own fields, without what the server keeps. */
const compared = (x: object) => {
  const {
    id: _i,
    isDefault: _d,
    builtIn: _b,
    createdAt: _c,
    updatedAt: _u,
    ...rest
  } = x as Record<string, unknown>;
  return rest;
};

interface Row {
  index: number;
  template: EmailTemplate | DocumentTemplate;
  /** The template with the file's id here, when there is one. */
  mine: EmailTemplateRow | DocumentTemplateRow | undefined;
  identical: boolean;
}

interface Picked {
  file: EmailTemplatesFile | DocumentTemplatesFile;
  /** What the person changed; a row without one starts on its own choice. */
  overrides: Record<number, Action>;
}

/**
 * The Import tab's templates flow (6.7.0 Step 4c): the `.json` file a kind exports is read in the
 * browser, and each template of it gets a choice — create a new one, update the one with its id
 * here, or skip. Nothing is sent until the confirm.
 */
export function TemplatesImport({ kind, picker }: { kind: FileKind; picker?: ReactNode }) {
  const { t } = useTranslation();
  const isEmail = kind === "emailTemplates";
  // One kind is active at a time (the page keys this by kind); the other's query stays off.
  const email = useEmailTemplates(isEmail);
  const docs = useDocumentTemplates(!isEmail);
  const emailActions = useEmailTemplateActions();
  const docActions = useDocumentTemplateActions();
  const list = isEmail ? email : docs;
  const importFile = (isEmail ? emailActions : docActions).importFile;

  const [picked, setPicked] = useState<Picked | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [done, setDone] = useState<TemplatesImportResult | null>(null);
  const [confirming, setConfirming] = useState(false);

  const mineOf = new Map((list.data ?? []).map((r) => [r.id, r]));
  const names = new Set([...mineOf.values()].map((r) => r.name));
  const rows: Row[] = ((picked?.file.templates ?? []) as (EmailTemplate | DocumentTemplate)[]).map(
    (template, index) => {
      const mine = mineOf.get(template.id);
      return {
        index,
        template,
        mine,
        identical: !!mine && same(compared(template), compared(mine)),
      };
    },
  );
  // Not here, or here and different: Create, so nothing of yours changes unless you say so.
  // Here and the same: Skip, with the note under the choice.
  const actionOf = (r: Row) =>
    picked?.overrides[r.index] ?? (r.mine && r.identical ? "skip" : "create");
  const setAction = (index: number, action: Action) =>
    setPicked((p) => (p ? { ...p, overrides: { ...p.overrides, [index]: action } } : p));

  const read = async (file: File) => {
    setDone(null);
    try {
      const parsed = (isEmail ? emailTemplatesFileSchema : documentTemplatesFileSchema).safeParse(
        JSON.parse(await file.text()),
      );
      if (!parsed.success) throw new Error("not a templates file");
      setPicked({ file: parsed.data, overrides: {} });
      setInvalid(false);
    } catch {
      setPicked(null);
      setInvalid(true);
    }
  };

  const count = rows.filter((r) => actionOf(r) !== "skip").length;
  const choices = () =>
    rows.flatMap((r) => {
      const action = actionOf(r);
      if (action === "skip") return [];
      // A name a template here already has: the new one takes "(imported)" on its name.
      const taken = action === "create" && names.has(r.template.name);
      return [
        {
          index: r.index,
          action,
          ...(taken && {
            name: t("import:files.templates.importedName", { name: r.template.name }).slice(0, 100),
          }),
        },
      ];
    });

  const typeLabel = (type: string) =>
    isEmail
      ? t(EMAIL_TYPE_LABELS[type as EmailTemplateType])
      : t(DOCUMENT_TYPE_LABELS[type as DocumentTemplateType]);
  const types = (isEmail ? EMAIL_TEMPLATE_TYPES : DOCUMENT_TEMPLATE_TYPES) as readonly string[];

  const columns: Column<Row>[] = [
    {
      id: "name",
      header: t("settings:templateTable.columns.name"),
      title: true,
      cell: (r) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <span className="wrap-anywhere">{r.template.name}</span>
          {isBuiltInTemplate(r.template.id) && (
            <span className={badge}>{t("settings:templateTable.builtIn")}</span>
          )}
        </span>
      ),
      sortValue: (r) => r.template.name.toLowerCase(),
      filterValue: (r) => r.template.name,
    },
    {
      id: "type",
      header: t("settings:templateTable.columns.type"),
      cell: (r) => typeLabel(r.template.type),
      sortValue: (r) => typeLabel(r.template.type).toLowerCase(),
      filterValue: (r) => r.template.type,
      filterOptions: types.map((x) => ({ value: x, label: typeLabel(x) })),
    },
    {
      id: "action",
      header: t("import:files.templates.action"),
      // A labelled field as wide as its column: the picker fills the field, not a fixed width.
      cell: (r) => (
        <span className="grid gap-1">
          <Combobox
            aria-label={t("import:files.templates.actionOf", { name: r.template.name })}
            className="w-full"
            value={actionOf(r)}
            onChange={(v) => setAction(r.index, v as Action)}
            options={[
              { value: "create", label: t("import:files.templates.create") },
              ...(r.mine ? [{ value: "update", label: t("import:files.templates.update") }] : []),
              { value: "skip", label: t("import:files.templates.skip") },
            ]}
          />
          {r.identical && actionOf(r) === "skip" && (
            <span className="text-muted">{t("import:files.templates.same")}</span>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="grid gap-4 rounded-lg border border-border bg-surface p-4">
        <div className="grid gap-2">
          <h3 className="font-medium">{t("import:import.step1")}</h3>
          <div className="flex flex-wrap items-end gap-3">{picker}</div>
        </div>
        <div className="grid gap-2 border-t border-border pt-4">
          <h3 className="font-medium">{t("import:import.step2")}</h3>
          <div className="flex items-center gap-1.5">
            <label className="inline-flex h-9 w-fit cursor-pointer items-center whitespace-nowrap rounded-md bg-accent px-3 font-medium text-accent-fg hover:opacity-90 focus-within:outline-2">
              {t("import:upload.choose")}
              <input
                type="file"
                accept=".json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void read(file);
                  e.target.value = "";
                }}
              />
            </label>
            <HintIcon text={t("import:files.templates.uploadHint")} />
          </div>
        </div>
      </div>

      {invalid && (
        <p role="alert" className="text-bad">
          {t("import:files.templates.invalid")}
        </p>
      )}
      {picked && (
        <DataTable
          label={t("import:files.templates.table")}
          rows={rows}
          rowKey={(r) => String(r.index)}
          columns={columns}
        />
      )}
      {picked && (
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            disabled={importFile.isPending}
            onClick={() => {
              setPicked(null);
              setInvalid(false);
              setDone(null);
              importFile.reset();
            }}
          >
            {t("common:actions.cancel")}
          </Button>
          <Button variant="primary" disabled={!count} onClick={() => setConfirming(true)}>
            {t("import:files.templates.submit", { count })}
          </Button>
        </div>
      )}
      {done && (
        <p role="status" className="font-medium text-ok">
          {t("import:files.templates.done", { created: done.created, updated: done.updated })}{" "}
          <Link to={isEmail ? "/settings/emails" : "/settings/documents"} className={textLink}>
            {t("import:files.templates.view")}
          </Link>
        </p>
      )}
      <ConfirmDialog
        open={confirming}
        title={t("import:files.templates.confirmTitle")}
        description={
          importFile.isError
            ? t(errorKey(importFile.error))
            : t("import:files.templates.confirmBody")
        }
        busy={importFile.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          if (!picked) return;
          importFile.mutate(
            { file: picked.file, choices: choices() },
            {
              onSuccess: (result) => {
                setConfirming(false);
                setDone(result);
                setPicked(null);
              },
            },
          );
        }}
      />
    </>
  );
}
