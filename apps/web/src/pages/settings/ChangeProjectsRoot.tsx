import type { ProjectFolderRow, ProjectRelinkResult, Root } from "@3d-maker-suite/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AddDialog } from "../../components/AddDialog.tsx";
import type { BulkRow } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { type Column, DataTable, type ListQuery } from "../../components/DataTable.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { RootStateBadge } from "../../components/RootStateBadge.tsx";
import { SelectionBar, SelectionResult } from "../../components/SelectionBar.tsx";
import { ApiError, api } from "../../lib/api.ts";
import { projectName, useProjectFolders, useRelinkProjects } from "../../lib/projects.ts";
import { useRoots } from "../../lib/roots.ts";

const SKIPS = {
  not_found: "settings:projects.relink.skips.not_found",
  forbidden: "settings:projects.relink.skips.forbidden",
  no_folder: "settings:projects.relink.skips.no_folder",
  same_root: "settings:projects.relink.skips.same_root",
  folder_in_use: "settings:projects.relink.skips.folder_in_use",
  scan_failed: "settings:projects.relink.skips.scan_failed",
  move_unavailable: "settings:projects.relink.skips.move_unavailable",
  folder_exists: "settings:projects.relink.skips.folder_exists",
  invalid_folder: "settings:projects.relink.skips.invalid_folder",
  move_failed: "settings:projects.relink.skips.move_failed",
  failed: "settings:projects.relink.skips.failed",
} as const;

type Skipped = {
  id: string;
  code: string;
  usedBy?: ProjectRelinkResult["skipped"][number]["usedBy"];
};
/** What Change folder or Unlink did; `skipped` stay selected. */
type Outcome = { done: string; skipped: Skipped[] };

/** A folder as the list names it: its path, or its path and the machine it is on. */
const rootLabel = (t: TFunction, roots: Root[], id: string | null) => {
  const r = roots.find((x) => x.id === id);
  if (!r) return "";
  return r.deviceName
    ? t("settings:projects.relink.rootOn", { path: r.path, device: r.deviceName })
    : r.path;
};

/** What the last change did: how many were done, and each skipped project with its reason. */
function RelinkSummary({ result, rows }: { result: Outcome; rows: BulkRow[] }) {
  const { t } = useTranslation();
  return (
    <>
      <p>
        {result.done}{" "}
        {result.skipped.length > 0 &&
          t("settings:projects.relink.skipped", { count: result.skipped.length })}
      </p>
      {result.skipped.length > 0 && (
        <ul className="list-disc pl-5 text-muted">
          {result.skipped.map((s) => {
            const row = rows.find((r) => r.id === s.id);
            return (
              <li key={s.id} className="wrap-anywhere">
                {t("settings:projects.relink.skip", {
                  project: row?.name ?? s.id,
                  reason: s.usedBy
                    ? t("settings:projects.relink.skips.used_by", {
                        project: projectName(t, s.usedBy),
                      })
                    : t(SKIPS[s.code as keyof typeof SKIPS] ?? SKIPS.failed),
                })}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/**
 * The bar over ticked projects: Change root… and Unlink, each asking first. The skipped ones stay
 * selected, listed with why.
 */
function RelinkBar({
  rows,
  clear,
  done,
  roots,
}: {
  rows: BulkRow[];
  clear: () => void;
  done: (blocked: string[]) => void;
  roots: Root[];
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const relink = useRelinkProjects();
  const [rootId, setRootId] = useState("");
  const [move, setMove] = useState(false);
  const [editing, setEditing] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Unlink and keep: nothing on disk changes, and scans leave the folders alone (`release`).
  const unlink = useMutation({
    mutationFn: async (ids: string[]) => {
      const skipped: Skipped[] = [];
      // ponytail: one request per project, in turn; a bulk endpoint if hundreds at once get slow.
      for (const id of ids)
        await api("DELETE", `/api/projects/${id}/folder?files=keep`).catch((e) =>
          skipped.push({ id, code: e instanceof ApiError ? (e.code ?? "") : "" }),
        );
      return { count: ids.length - skipped.length, skipped };
    },
    onSuccess: (r) => {
      setOutcome({
        done: t("settings:projects.relink.unlinked", { count: r.count }),
        skipped: r.skipped,
      });
      done(r.skipped.map((s) => s.id));
      setUnlinking(false);
      void qc.invalidateQueries({ queryKey: ["projects"] });
    },
  });
  const dismiss = () => {
    relink.reset();
    unlink.reset();
  };

  return (
    <>
      <SelectionBar count={rows.length} onClear={clear}>
        <Button
          onClick={() => {
            dismiss();
            setRootId("");
            setMove(false);
            setEditing(true);
          }}
        >
          {t("settings:projects.relink.action")}
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            dismiss();
            setUnlinking(true);
          }}
        >
          {t("settings:projects.relink.unlink", { count: rows.length })}
        </Button>
      </SelectionBar>
      <SelectionResult open={!!outcome} onDismiss={() => setOutcome(null)}>
        {outcome && <RelinkSummary result={outcome} rows={rows} />}
      </SelectionResult>
      <FormDialog
        open={editing}
        title={t("settings:projects.relink.submit", { count: rows.length })}
        submitLabel={t("settings:projects.relink.confirmLabel")}
        busy={relink.isPending}
        error={relink.isError ? t("settings:projects.relink.error") : undefined}
        onCancel={() => setEditing(false)}
        onSubmit={() =>
          relink.mutate(
            { ids: rows.map((r) => r.id), rootId, move },
            {
              // Done ones leave the selection; skipped ones stay, listed with why.
              onSuccess: (result) => {
                setOutcome({
                  done: t("settings:projects.relink.moved", { count: result.moved.length }),
                  skipped: result.skipped,
                });
                done(result.skipped.map((s) => s.id));
                setEditing(false);
              },
            },
          )
        }
      >
        <FormField label={t("settings:projects.relink.newRoot")}>
          {(p) => (
            <Combobox
              {...p}
              required
              placeholder={t("settings:projects.relink.pickRoot")}
              value={rootId}
              onChange={setRootId}
              options={roots
                .filter((r) => r.canEdit)
                .map((r) => ({ value: r.id, label: rootLabel(t, roots, r.id) }))}
            />
          )}
        </FormField>
        <div className="flex items-center gap-1.5">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={move} onChange={(e) => setMove(e.target.checked)} />
            {t("settings:projects.relink.moveFiles")}
          </label>
          <HintIcon text={t("settings:projects.relink.hint")} />
        </div>
        {/* Says what Change root will do, so no second confirm is needed. */}
        {rootId && (
          <p className="text-muted wrap-anywhere">
            {t(move ? "settings:projects.relink.confirmMove" : "settings:projects.relink.confirm", {
              count: rows.length,
              path: rootLabel(t, roots, rootId),
            })}
          </p>
        )}
      </FormDialog>
      <ConfirmDialog
        open={unlinking}
        title={t("settings:projects.relink.unlinkTitle", { count: rows.length })}
        description={t("settings:projects.relink.unlinkBody")}
        confirmLabel={unlink.isPending ? t("common:bulk.working") : t("projects:folder.unlink")}
        onCancel={() => setUnlinking(false)}
        onConfirm={() => {
          if (!unlink.isPending) unlink.mutate(rows.map((r) => r.id));
        }}
      >
        {unlink.isError && (
          <p role="alert" className="text-bad">
            {t("projects:folder.error")}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}

/** The table: filter and select projects, then Change root… on the bar. Mounted while the dialog is open. */
function RelinkForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const rows = useProjectFolders().data ?? [];
  const roots = useRoots();
  const [query, setQuery] = useState<ListQuery>({});

  const dataColumns: Column<ProjectFolderRow>[] = [
    {
      id: "name",
      header: t("settings:projects.relink.project"),
      archivedMark: true,
      cell: (r) => projectName(t, r),
      sortValue: (r) => r.number,
      filterValue: (r) => projectName(t, r),
    },
    {
      id: "root",
      header: t("settings:projects.relink.root"),
      cell: (r) => rootLabel(t, roots, r.rootId),
      sortValue: (r) => rootLabel(t, roots, r.rootId),
      filterValue: (r) => r.rootId ?? "",
      filterOptions: roots.map((r) => ({ value: r.id, label: rootLabel(t, roots, r.id) })),
      filterEntity: true,
    },
    {
      id: "folder",
      header: t("settings:projects.relink.folder"),
      cell: (r) => r.folder,
      sortValue: (r) => r.folder ?? "",
      filterValue: (r) => r.folder ?? "",
    },
    {
      id: "state",
      header: t("settings:projects.relink.state"),
      cell: (r) =>
        r.folderState === "ok" ? (
          t("settings:projects.relink.stateOk")
        ) : (
          <RootStateBadge state={r.folderState ?? "missing"} />
        ),
      sortValue: (r) => r.folderState ?? "",
      filterValue: (r) => r.folderState ?? "",
      filterOptions: [
        { value: "ok", label: t("settings:projects.relink.stateOk") },
        { value: "missing", label: t("common:rootState.missing") },
        { value: "offline", label: t("common:rootState.offline") },
      ],
    },
  ];
  return (
    <div className="grid gap-4">
      <DataTable
        label={t("settings:projects.relink.table")}
        select={{
          can: true,
          name: (r) => projectName(t, r),
          // Select all takes every row the filters leave that you can edit.
          when: (r) => r.canEdit,
          bar: (s) => <RelinkBar {...s} roots={roots} />,
        }}
        columns={dataColumns}
        rows={rows}
        rowKey={(r) => r.id}
        client={{ query, onQueryChange: setQuery }}
      />
      <div>
        <Button onClick={onClose}>{t("common:actions.close")}</Button>
      </div>
    </div>
  );
}

/**
 * Changes the root of many projects: same relative folders. The files stay where they are, unless
 * "Move files" takes them along.
 */
export function ChangeProjectsRoot() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button onClick={() => setOpen(true)}>{t("settings:projects.relink.open")}</Button>
      <AddDialog
        open={open}
        wide
        title={t("settings:projects.relink.title")}
        onClose={() => setOpen(false)}
      >
        <RelinkForm onClose={() => setOpen(false)} />
      </AddDialog>
    </div>
  );
}
