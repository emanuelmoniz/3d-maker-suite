import { Copy, Pencil, RotateCcw, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { type Column, DataTable } from "../../components/DataTable.tsx";
import { ApiError } from "../../lib/api.ts";
import { formatDateTime } from "../../lib/format.ts";
import type { TemplateActions } from "../../lib/templates.ts";

/** What both kinds of template rows have (6.5.0 Step 2). */
export interface TemplateRow {
  id: string;
  name: string;
  type: string;
  isDefault: boolean;
  builtIn: boolean;
  createdAt: string;
  updatedAt: string;
}

const ERRORS: Record<string, string> = {
  templates_full: "settings:templateTable.errors.templates_full",
  template_builtin: "settings:templateTable.errors.template_builtin",
  template_not_builtin: "settings:templateTable.errors.template_not_builtin",
};
const errorKey = (e: unknown) =>
  ERRORS[e instanceof ApiError ? (e.code ?? "") : ""] ?? "settings:templateTable.errors.generic";

const badge = "rounded-full border border-border px-2 text-xs text-muted";

/**
 * A list of templates (Settings → Documents and Settings → Emails, 6.5.0 Step 2): a `DataTable` like
 * every other list, so its search and filters are in the bar it draws above the table (Name is the
 * search box, Type and the kind's own columns are filter buttons); each row's actions at its end.
 * Every action saves at once.
 */
export function TemplatesTable<T extends TemplateRow>({
  label,
  rows,
  types,
  typeLabel,
  columns,
  actions,
  removeBody,
  onEdit,
}: {
  label: string;
  rows: T[];
  types: readonly string[];
  typeLabel: (type: string) => string;
  /** The kind's own columns, after Name and Type. */
  columns: Column<T>[];
  actions: TemplateActions;
  removeBody: string;
  onEdit: (row: T) => void;
}) {
  const { t } = useTranslation();
  const [removing, setRemoving] = useState<T | null>(null);
  const { create, makeDefault, reset, remove } = actions;
  const failed = [create, makeDefault, reset].find((m) => m.isError)?.error;
  const busy = [create, makeDefault, reset, remove].some((m) => m.isPending);

  const duplicate = (x: T) => {
    const { id: _i, isDefault: _d, builtIn: _b, createdAt: _c, updatedAt: _u, ...fields } = x;
    create.mutate({
      ...fields,
      name: t("settings:templateTable.copyName", { name: x.name }),
    } as never);
  };

  return (
    <div className="grid gap-3">
      {failed && (
        <p role="alert" className="text-bad">
          {t(errorKey(failed))}
        </p>
      )}
      <DataTable
        label={label}
        rows={rows}
        rowKey={(x) => x.id}
        columns={[
          {
            id: "name",
            header: t("settings:templateTable.columns.name"),
            cell: (x) => (
              <span className="inline-flex flex-wrap items-center gap-2">
                <span className="wrap-anywhere">{x.name}</span>
                {x.builtIn && <span className={badge}>{t("settings:templateTable.builtIn")}</span>}
              </span>
            ),
            sortValue: (x) => x.name.toLowerCase(),
            filterValue: (x) => x.name,
          },
          {
            id: "type",
            header: t("settings:templateTable.columns.type"),
            cell: (x) => typeLabel(x.type),
            sortValue: (x) => typeLabel(x.type).toLowerCase(),
            filterValue: (x) => x.type,
            filterOptions: types.map((x) => ({ value: x, label: typeLabel(x) })),
          },
          ...columns,
          {
            id: "default",
            header: t("settings:templateTable.columns.default"),
            cell: (x) =>
              x.isDefault && <span className={badge}>{t("settings:templateTable.default")}</span>,
            sortValue: (x) => (x.isDefault ? 0 : 1),
          },
          {
            id: "updated",
            header: t("settings:templateTable.columns.updated"),
            cell: (x) => <span className="whitespace-nowrap">{formatDateTime(x.updatedAt)}</span>,
            sortValue: (x) => x.updatedAt,
          },
          {
            id: "actions",
            header: t("settings:templateTable.columns.actions"),
            rowActions: "corner",
            cell: (x) => (
              <span className="inline-flex items-center gap-1">
                <Button
                  variant="ghost"
                  aria-label={t("settings:templateTable.editNamed", { name: x.name })}
                  title={t("settings:templateTable.edit")}
                  onClick={() => onEdit(x)}
                >
                  <Pencil className="size-4" aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  aria-label={t("settings:templateTable.duplicateNamed", { name: x.name })}
                  title={t("settings:templateTable.duplicate")}
                  disabled={busy}
                  onClick={() => duplicate(x)}
                >
                  <Copy className="size-4" aria-hidden />
                </Button>
                {!x.isDefault && (
                  <Button
                    variant="ghost"
                    aria-label={t("settings:templateTable.makeDefaultNamed", { name: x.name })}
                    title={t("settings:templateTable.makeDefault")}
                    disabled={busy}
                    onClick={() => makeDefault.mutate(x.id)}
                  >
                    <Star className="size-4" aria-hidden />
                  </Button>
                )}
                {x.builtIn ? (
                  <Button
                    variant="ghost"
                    aria-label={t("settings:templateTable.resetNamed", { name: x.name })}
                    title={t("settings:templateTable.reset")}
                    disabled={busy}
                    onClick={() => reset.mutate(x.id)}
                  >
                    <RotateCcw className="size-4" aria-hidden />
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    aria-label={t("settings:templateTable.removeNamed", { name: x.name })}
                    title={t("settings:templateTable.remove")}
                    onClick={() => {
                      remove.reset();
                      setRemoving(x);
                    }}
                  >
                    <Trash2 className="size-4 text-bad" aria-hidden />
                  </Button>
                )}
              </span>
            ),
          },
        ]}
      />
      <ConfirmDialog
        open={!!removing}
        destructive
        busy={remove.isPending}
        title={t("settings:templateTable.removeTitle", { name: removing?.name ?? "" })}
        description={remove.isError ? t(errorKey(remove.error)) : removeBody}
        confirmLabel={t("settings:templateTable.remove")}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })
        }
      />
    </div>
  );
}
