import { TAGGABLE_TYPES, type Tag, type TaggableType } from "@3d-maker-suite/core";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { BulkRow } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { DataTable } from "../../components/DataTable.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { IconButton } from "../../components/IconButton.tsx";
import { Notice } from "../../components/Notice.tsx";
import { SelectionBar, SelectionResult } from "../../components/SelectionBar.tsx";
import { TagChip } from "../../components/TagList.tsx";
import { ApiError } from "../../lib/api.ts";
import { formatList, formatNumber } from "../../lib/format.ts";
import {
  TAG_TYPES,
  useCreateTag,
  useDeleteTag,
  useSaveTag,
  useTags,
  useTagUsage,
} from "../../lib/tags.ts";

type Translate = ReturnType<typeof useTranslation>["t"];

/** The counts of one tag, per type, from the usage rows. */
function countsOf(usage: { tagId: string; entityType: TaggableType; count: number }[], id: string) {
  const out: Partial<Record<TaggableType, number>> = {};
  for (const u of usage) if (u.tagId === id) out[u.entityType] = u.count;
  return out;
}

const totalOf = (usage: { tagId: string; count: number }[], id: string) =>
  usage.filter((u) => u.tagId === id).reduce((sum, u) => sum + u.count, 0);

/** "3 prints and 1 spool": the counts as phrases, in the type order. */
const itemsText = (t: Translate, counts: Partial<Record<TaggableType, number>>) =>
  formatList(
    TAGGABLE_TYPES.filter((type) => counts[type]).map((type) =>
      t(TAG_TYPES[type].count, { count: counts[type] }),
    ),
  );

/** What deleting says: how much it is used, or that nothing uses it. */
const deleteText = (
  t: Translate,
  usage: { tagId: string; entityType: TaggableType; count: number }[],
  ids: string[],
) => {
  const counts: Partial<Record<TaggableType, number>> = {};
  for (const id of ids)
    for (const type of TAGGABLE_TYPES)
      counts[type] = (counts[type] ?? 0) + (countsOf(usage, id)[type] ?? 0);
  const total = ids.reduce((sum, id) => sum + totalOf(usage, id), 0);
  return total
    ? t("tags:manage.deleteUsed", { items: itemsText(t, counts) })
    : t("tags:manage.deleteUnused");
};

/**
 * The bar over ticked tags (Step 5h, as `DeviceBar`): **Delete** asks first with the sums, then
 * deletes one request each; the ones that failed stay ticked.
 */
function TagBar({
  rows,
  clear,
  done,
}: {
  rows: BulkRow[];
  clear: () => void;
  done: (blocked: string[]) => void;
}) {
  const { t } = useTranslation();
  const usage = useTagUsage().data ?? [];
  const remove = useDeleteTag();
  const [asking, setAsking] = useState(false);
  const [outcome, setOutcome] = useState<BulkRow[] | null>(null);
  const run = async () => {
    const failed = await remove.mutateAsync(rows.map((r) => r.id));
    setAsking(false);
    setOutcome(rows.filter((r) => failed.includes(r.id)));
    done(failed);
  };
  return (
    <>
      <SelectionBar count={rows.length} onClear={clear}>
        <Button variant="danger" busy={remove.isPending} onClick={() => setAsking(true)}>
          {t("tags:manage.delete")}
        </Button>
      </SelectionBar>
      <SelectionResult open={!!outcome} onDismiss={() => setOutcome(null)}>
        {outcome &&
          (outcome.length ? (
            <>
              <p className="font-medium">
                {t("tags:manage.bulk.failed", { count: outcome.length })}
              </p>
              <ul className="grid max-h-60 gap-1 overflow-y-auto">
                {outcome.map((r) => (
                  <li key={r.id} className="wrap-anywhere">
                    {r.name}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="font-medium">{t("tags:manage.bulk.deleted")}</p>
          ))}
      </SelectionResult>
      <ConfirmDialog
        open={asking}
        destructive
        busy={remove.isPending}
        title={
          rows.length === 1
            ? t("tags:manage.deleteTitle", { name: rows[0]?.name ?? "" })
            : t("tags:manage.deleteMany", { count: rows.length })
        }
        description={deleteText(
          t,
          usage,
          rows.map((r) => r.id),
        )}
        confirmLabel={t("tags:manage.delete")}
        onCancel={() => setAsking(false)}
        onConfirm={() => void run()}
      />
    </>
  );
}

/**
 * The add and edit dialog: Name, Color and the eight **Where it can be used** checkboxes. A new
 * tag starts with none ticked, and Save waits for one. Unticking a type the tag is used on warns
 * what saving takes off, and the save then sends `?detach=true`.
 */
function TagDialog({
  tag,
  usage,
  onClose,
}: {
  tag: Tag | null;
  usage: TagUsageRow[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [name, setName] = useState(tag?.name ?? "");
  const [color, setColor] = useState(tag?.color ?? "#808080");
  const [types, setTypes] = useState<TaggableType[]>(tag ? [...tag.entityTypes] : []);
  const [taken, setTaken] = useState(false);
  const save = useSaveTag();
  const create = useCreateTag();
  const counts = tag ? countsOf(usage, tag.id) : {};
  const detached = TAGGABLE_TYPES.filter((type) => tag && !types.includes(type) && counts[type]);
  const submit = () => {
    setTaken(false);
    const body = { name: name.trim(), color, entityTypes: types };
    if (tag) {
      save.mutate(
        { id: tag.id, patch: body, detach: detached.length > 0 },
        {
          onSuccess: onClose,
          onError: (e) => {
            if (e instanceof ApiError && e.code === "duplicate_tag") setTaken(true);
            // Used meanwhile: load the usage again, so the notice appears.
            if (e instanceof ApiError && e.code === "tag_in_use")
              void qc.invalidateQueries({ queryKey: ["tags", "usage"] });
          },
        },
      );
    } else {
      create.mutate(body, {
        onSuccess: onClose,
        onError: (e) => {
          if (e instanceof ApiError && e.code === "duplicate_tag") setTaken(true);
        },
      });
    }
  };
  const busy = save.isPending || create.isPending;
  const failed = save.error ?? create.error;
  const error =
    failed &&
    !(
      failed instanceof ApiError &&
      (failed.code === "duplicate_tag" || failed.code === "tag_in_use")
    )
      ? t("settings:saveError")
      : undefined;
  return (
    <FormDialog
      open
      title={tag ? t("tags:manage.edit") : t("tags:manage.add")}
      busy={busy}
      submitDisabled={!name.trim() || !types.length}
      error={error}
      onSubmit={submit}
      onCancel={onClose}
    >
      <FormField label={t("tags:manage.name")} error={taken ? t("tags:manage.taken") : undefined}>
        {(p) => (
          <input
            {...p}
            required
            maxLength={60}
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </FormField>
      <FormField label={t("tags:manage.color")}>
        {(p) => (
          <input
            {...p}
            type="color"
            className={inputClass}
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
        )}
      </FormField>
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 font-medium">{t("tags:manage.where")}</legend>
        {TAGGABLE_TYPES.map((type) => (
          <label key={type} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={types.includes(type)}
              onChange={(e) =>
                setTypes(e.target.checked ? [...types, type] : types.filter((x) => x !== type))
              }
            />
            {t(TAG_TYPES[type].types)}
          </label>
        ))}
      </fieldset>
      {detached.length > 0 && (
        <Notice tone="warn">
          {t("tags:manage.detach", {
            items: itemsText(
              t,
              Object.fromEntries(detached.map((type) => [type, counts[type] ?? 0])),
            ),
          })}
        </Notice>
      )}
    </FormDialog>
  );
}

type TagUsageRow = { tagId: string; entityType: TaggableType; count: number };

/**
 * Settings → Tags (6.9.0 Step 5h): every tag, where it can be used, how much it is used, and
 * deleting it for good, one or several at a time.
 */
export function TagsPage() {
  const { t } = useTranslation();
  const list = useTags();
  const usage = useTagUsage();
  const remove = useDeleteTag();
  const [editing, setEditing] = useState<Tag | "new" | null>(null);
  const [removing, setRemoving] = useState<Tag | null>(null);

  if (list.isError)
    return (
      <p role="alert" className="text-bad">
        {t("settings:loadError")}
      </p>
    );
  if (!list.data) return null;

  const usageRows = usage.data ?? [];
  const typeOptions = TAGGABLE_TYPES.map((type) => ({
    value: type,
    label: t(TAG_TYPES[type].types),
  }));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button variant="primary" onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden />
          {t("tags:manage.add")}
        </Button>
      </div>
      <DataTable
        label={t("settings:tabs.tags")}
        rows={list.data}
        rowKey={(tag) => tag.id}
        select={{ can: true, name: (tag) => tag.name, bar: (s) => <TagBar {...s} /> }}
        columns={[
          {
            id: "name",
            header: t("tags:manage.tag"),
            title: true,
            cell: (tag) => <TagChip tag={tag} />,
            sortValue: (tag) => tag.name.toLowerCase(),
            filterValue: (tag) => tag.name,
          },
          {
            id: "usedIn",
            header: t("tags:manage.usedIn"),
            cell: (tag) =>
              tag.entityTypes.length === TAGGABLE_TYPES.length
                ? t("tags:manage.everywhere")
                : formatList(tag.entityTypes.map((type) => t(TAG_TYPES[type].types))),
            filterValue: (tag) => tag.entityTypes,
            filterOptions: typeOptions,
          },
          {
            id: "items",
            header: t("tags:manage.items"),
            numeric: true,
            cell: (tag) => formatNumber(totalOf(usageRows, tag.id)),
            sortValue: (tag) => totalOf(usageRows, tag.id),
            filterValue: (tag) => totalOf(usageRows, tag.id),
          },
          {
            id: "actions",
            header: t("common:table.actions"),
            headerCell: <span className="sr-only">{t("common:table.actions")}</span>,
            rowActions: "corner",
            cell: (tag) => (
              <span className="flex items-center justify-end gap-1">
                <IconButton
                  label={t("tags:manage.editNamed", { name: tag.name })}
                  onClick={() => setEditing(tag)}
                >
                  <Pencil className="size-4" aria-hidden />
                </IconButton>
                <IconButton
                  label={t("tags:manage.deleteNamed", { name: tag.name })}
                  onClick={() => {
                    remove.reset();
                    setRemoving(tag);
                  }}
                >
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              </span>
            ),
          },
        ]}
      />
      {editing && (
        <TagDialog
          tag={editing === "new" ? null : editing}
          usage={usageRows}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={!!removing}
        destructive
        busy={remove.isPending}
        title={t("tags:manage.deleteTitle", { name: removing?.name ?? "" })}
        description={removing ? deleteText(t, usageRows, [removing.id]) : ""}
        confirmLabel={t("tags:manage.delete")}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing && remove.mutate([removing.id], { onSuccess: () => setRemoving(null) })
        }
      />
    </div>
  );
}
