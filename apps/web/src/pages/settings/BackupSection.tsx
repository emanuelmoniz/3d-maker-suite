import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { History } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { ApiError, api, uploadWithProgress } from "../../lib/api.ts";
import { useCan, useIsAdmin } from "../../lib/auth.ts";
import { textLink } from "../../lib/cx.ts";
import { formatDateTime, formatMegabytes } from "../../lib/format.ts";
import { usePrefsDraftContext } from "../../lib/preferences.ts";
import { useRestartServer } from "./ServerSection.tsx";

type Backup = { name: string; size: number; createdAt: string; auto: boolean; versions: boolean };
const KEY = ["backups"];
type RestoreInfo = { backup: string | null; createdAt: string | null; undo: boolean };
/** The data kept from before the last restore (`pre-restore`, 7 days, 6.3.0 Step 8f). */
type PreviousData = { until: string; canUndo: boolean; undo: boolean };
const RESTORE_KEY = ["backups", "restore"];

/**
 * A restore waiting for the next start, the one this start applied (6.3.0 Step 8d), and the data
 * kept from before the last one (Step 8f). Admins only.
 */
const useRestoreStatus = () =>
  useQuery({
    queryKey: RESTORE_KEY,
    queryFn: () =>
      api<{
        waiting: RestoreInfo | null;
        restored: RestoreInfo | null;
        previous: PreviousData | null;
      }>("GET", "/api/backups/restore"),
    enabled: useIsAdmin(),
  });

// i18n keys are written out in full so `pnpm i18n:check` can see them.
const TEXTS = {
  waiting: [
    "settings:backup.waiting",
    "settings:backup.waitingUnnamed",
    "settings:backup.undoWaiting",
  ],
  restored: [
    "settings:backup.restored",
    "settings:backup.restoredUnnamed",
    "settings:backup.undone",
  ],
} as const;

/** "Restored from backup X (made on …)"; without the name for a restore staged before 6.3.0. */
function restoreText(
  t: ReturnType<typeof useTranslation>["t"],
  [named, unnamed, undo]: (typeof TEXTS)[keyof typeof TEXTS],
  r: RestoreInfo,
) {
  if (r.undo) return t(undo);
  const date = r.createdAt ? formatDateTime(r.createdAt) : "";
  return r.backup ? t(named, { backup: r.backup, date }) : t(unnamed, { date });
}

/**
 * Settings: a staged restore replaces all data at the next start, whatever starts it, so it never
 * waits unseen. A Docker rollback for an older image has its own banner (AppShell).
 */
export function RestoreBanner() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const waiting = useRestoreStatus().data?.waiting;
  const { restart, run } = useRestartServer();
  const cancel = useMutation({
    mutationFn: () => api("DELETE", "/api/backups/restore"),
    onSuccess: () => qc.invalidateQueries({ queryKey: RESTORE_KEY }),
  });
  if (!waiting) return null;
  return (
    <div
      role="status"
      className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-warn/40 bg-surface-2 px-4 py-2.5"
    >
      <History className="size-4 shrink-0 text-warn" aria-hidden />
      <span className="min-w-0 flex-1 font-medium">{restoreText(t, TEXTS.waiting, waiting)}</span>
      <Button
        variant="primary"
        disabled={restart.isSuccess || cancel.isPending}
        busy={restart.isPending}
        onClick={() => run(true)}
      >
        {t("settings:backup.restartNow")}
      </Button>
      <Button
        disabled={restart.isPending || restart.isSuccess}
        busy={cancel.isPending}
        onClick={() => cancel.mutate()}
      >
        {t("settings:backup.cancelRestore")}
      </Button>
    </div>
  );
}

/** Why a backup was refused: from a newer version (6.3.0 Step 8c), no room for it, or not a backup. */
export function BackupError({ error }: { error: Error }) {
  const { t } = useTranslation();
  const code = error instanceof ApiError ? error.code : undefined;
  const newer =
    error instanceof ApiError && code === "newer_backup"
      ? (error.details as { version?: string; app: string })
      : null;
  return (
    <p role="alert" className="text-bad">
      {newer
        ? t(newer.version ? "settings:backup.newer" : "settings:backup.newerUnknown", newer)
        : code === "insufficient_storage"
          ? t("settings:backup.noSpace")
          : t("settings:backup.error")}
    </p>
  );
}

export function BackupSection() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  // The schedule is saved with Settings' Save; backups and restores act at once.
  const { values: prefs, saved, set } = usePrefsDraftContext();
  // A restored database carries anyone's rights, so only the Admin role restores (ADR-0016).
  const admin = useIsAdmin();
  const list = useQuery({
    queryKey: KEY,
    queryFn: () => api<Backup[]>("GET", "/api/backups"),
    enabled: useCan("settings.backup"),
  });
  const [restoring, setRestoring] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);
  const { restored, previous } = useRestoreStatus().data ?? {};
  const { restart, run } = useRestartServer();
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });

  const create = useMutation({ mutationFn: () => api("POST", "/api/backups"), onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (name: string) => api("DELETE", `/api/backups/${name}`),
    onSuccess: refresh,
  });
  // The row being deleted; pending until the list is read again, as onSuccess returns refresh's promise.
  const deleting = remove.isPending ? remove.variables : null;
  // Streamed to disk on the server, so its size has no limit but the free space (6.3.0 Step 8e).
  const [progress, setProgress] = useState(0);
  const upload = useMutation({
    mutationFn: (file: File) => {
      setProgress(0);
      return uploadWithProgress(
        "POST",
        "/api/backups/upload",
        file,
        "application/zip",
        setProgress,
      );
    },
    onSuccess: refresh,
  });
  // Restore and restart in one go; if the restart fails, the banner keeps the waiting restore in view.
  const restore = useMutation({
    mutationFn: (name: string) => api("POST", `/api/backups/${name}/restore`, { confirm: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: RESTORE_KEY });
      run(true);
    },
    onSettled: () => setRestoring(null),
  });
  // Undo restore: the kept data is staged like a backup and the app restarts (6.3.0 Step 8f).
  const undo = useMutation({
    mutationFn: () => api("POST", "/api/backups/pre-restore/restore", { confirm: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: RESTORE_KEY });
      run(true);
    },
    onSettled: () => setUndoing(false),
  });

  const error = [create, remove, upload, restore, undo, restart].find((m) => m.isError)?.error;

  return (
    <div className="grid gap-4">
      {prefs && (
        <>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={prefs.backupAuto}
              onChange={(e) => set({ backupAuto: e.target.checked })}
            />
            <span className="font-medium">{t("settings:backup.auto")}</span>
          </label>
          <FormField label={t("settings:backup.keep")} hint={t("settings:backup.keepHint")}>
            {(p) => (
              <input
                {...p}
                className={inputClass}
                type="number"
                min={1}
                max={100}
                required
                key={`keep-${saved?.backupKeep}`}
                defaultValue={saved?.backupKeep}
                onChange={(e) => set({ backupKeep: e.target.valueAsNumber })}
              />
            )}
          </FormField>
        </>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" busy={create.isPending} onClick={() => create.mutate()}>
          {t("settings:backup.create")}
        </Button>
        <label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-border bg-surface px-3 font-medium hover:bg-surface-2 focus-within:outline-2">
          {t("settings:backup.upload")}
          <input
            type="file"
            disabled={upload.isPending}
            accept=".zip,application/zip"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload.mutate(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {upload.isPending && (
        <progress
          className="h-2 w-full accent-accent"
          aria-label={t("settings:backup.uploading")}
          value={progress}
          max={1}
        />
      )}
      {error && <BackupError error={error} />}
      {restored && (
        <p role="status" className="font-medium text-ok">
          {restoreText(t, TEXTS.restored, restored)}
        </p>
      )}
      {previous?.canUndo && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1">
            {t(previous.undo ? "settings:backup.previousUndone" : "settings:backup.previous", {
              date: formatDateTime(previous.until),
            })}
          </p>
          <Button onClick={() => setUndoing(true)}>
            {t(previous.undo ? "settings:backup.redoRestore" : "settings:backup.undoRestore")}
          </Button>
        </div>
      )}

      {list.data?.length ? (
        <ul className="divide-y divide-border rounded-md border border-border">
          {list.data.map((b) => (
            <li key={b.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{formatDateTime(b.createdAt)}</div>
                <div className="text-muted">
                  {formatMegabytes(b.size)}
                  {b.auto ? ` · ${t("settings:backup.automatic")}` : ""}
                  {b.versions ? ` · ${t("settings:backup.withVersions")}` : ""}
                </div>
              </div>
              <a className={textLink} href={`/api/backups/${b.name}`} download>
                {t("settings:backup.download")}
              </a>
              {admin && (
                <Button onClick={() => setRestoring(b.name)} disabled={deleting === b.name}>
                  {t("settings:backup.restore")}
                </Button>
              )}
              <Button
                variant="ghost"
                busy={deleting === b.name}
                disabled={remove.isPending}
                onClick={() => remove.mutate(b.name)}
              >
                {t("settings:backup.delete")}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">{t("settings:backup.empty")}</p>
      )}

      <ConfirmDialog
        open={restoring !== null}
        destructive
        busy={restore.isPending}
        title={t("settings:backup.confirmTitle")}
        description={t("settings:backup.confirmBody")}
        confirmLabel={t("settings:backup.restoreAndRestart")}
        onConfirm={() => restoring && restore.mutate(restoring)}
        onCancel={() => setRestoring(null)}
      />
      <ConfirmDialog
        open={undoing}
        destructive
        busy={undo.isPending}
        title={t(previous?.undo ? "settings:backup.redoTitle" : "settings:backup.undoTitle")}
        description={t("settings:backup.undoBody")}
        confirmLabel={t(
          previous?.undo ? "settings:backup.redoAndRestart" : "settings:backup.undoAndRestart",
        )}
        onConfirm={() => undo.mutate()}
        onCancel={() => setUndoing(false)}
      />
    </div>
  );
}
