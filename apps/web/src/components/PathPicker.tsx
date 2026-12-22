import type { FsListResponse } from "@3d-maker-suite/core";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError, api } from "../lib/api.ts";
import { textLink } from "../lib/cx.ts";
import { Button } from "./Button.tsx";
import { inputClass } from "./FormField.tsx";

/**
 * Why a device's folders can't be listed: its connector is off, doesn't answer, is too old, or
 * doesn't share the folder.
 */
const DEVICE_ERRORS: Record<
  string,
  | "common:pathPicker.deviceOffline"
  | "common:pathPicker.deviceTimeout"
  | "common:pathPicker.deviceOutdated"
  | "common:pathPicker.notShared"
> = {
  device_outdated: "common:pathPicker.deviceOutdated",
  device_offline: "common:pathPicker.deviceOffline",
  device_timeout: "common:pathPicker.deviceTimeout",
  path_denied: "common:pathPicker.notShared",
};

type Sep = FsListResponse["sep"];

const fetchList = (q: Record<string, string>) =>
  api<FsListResponse>("GET", `/api/fs/list?${new URLSearchParams(q)}`);

/** The folder holding `p` ("C:\a\b.exe" → "C:\a"), or null when there's none to start from. */
const parentOf = (p: string) => {
  const dir = p.slice(0, Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\")));
  return /^[A-Za-z]:$/.test(dir) ? `${dir}\\` : dir || (p.startsWith("/") ? "/" : null);
};

/** Path segments as crumbs: "C:\Users\me" → C:\ › Users › me, "/home/me" → / › home › me. */
const crumbs = (path: string, sep: Sep) => {
  const parts = path.split(sep);
  if (parts.length > 1 && parts.at(-1) === "") parts.pop();
  return parts.map((part, i) => ({
    label: part || sep,
    path: i === 0 ? part + sep : parts.slice(0, i + 1).join(sep),
  }));
};

/** `p` is below `root` (not the root itself). Case is ignored: the server checks for real. */
const below = (p: string, root: string, sep: Sep) => {
  const r = root.replace(/[\\/]+$/, "").toLowerCase();
  return p.toLowerCase().startsWith(r + sep);
};

/** Where a folder can come from: this server, or a machine's shared folders (ADR-0021). */
export type PickSource = {
  id: string;
  name: string;
  device?: string;
  within?: string[];
  pickRoots?: boolean;
  canCreate?: boolean;
};

/**
 * "Browse…" button + modal that lists folders on the server's machine (or on a paired `device`,
 * through its connector), because a browser can't hand over a full local path. The text input
 * next to it stays the source of truth. With `sources`, a source is picked first, then a folder
 * from it with that source's settings.
 */
export function PathPicker({
  label,
  mode,
  ext,
  initial,
  sources,
  onPick,
  children,
  ...own
}: {
  /** The field's label; titles the dialog and names the button for screen readers. */
  label: string;
  mode: "folder" | "file";
  /** Extension filter for file mode; gets the server's separator so it can differ per OS. */
  ext?: (sep: Sep) => string | undefined;
  initial?: string;
  /** Only folders below these (the project roots): they are the top level, and can't be picked. */
  within?: string[];
  /** With `within`: the roots themselves can be picked too. */
  pickRoots?: boolean;
  /** Offer "New folder" inside the folder being shown (folder mode). */
  canCreate?: boolean;
  /** Browse this device's folders instead (folder mode; no "New folder"). */
  device?: string;
  /** Pick a source first; its fields replace `within`, `pickRoots`, `canCreate` and `device`. */
  sources?: PickSource[];
  /** The folder, and the id of the source it came from (with `sources`). */
  onPick: (path: string, source?: string) => void;
  /** Button text; default "Browse…". */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [path, setPath] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const source = sources?.find((s) => s.id === sourceId);
  // Still choosing where to browse.
  const choosing = !!sources && !source;
  const { within, pickRoots, canCreate, device } = sources ? (source ?? {}) : own;
  const [naming, setNaming] = useState(false);
  const [newName, setNewName] = useState("");
  const create = useMutation({
    mutationFn: (name: string) =>
      api<{ path: string }>("POST", "/api/fs/folder", { path: dir.data?.path, name }),
    onSuccess: (r) => {
      setNaming(false);
      setNewName("");
      setPath(r.path);
    },
  });

  // Roots also tell us the server's separator, which the extension filter needs.
  const roots = useQuery({
    queryKey: ["fs", device, "roots"],
    queryFn: () => fetchList(device ? { device } : {}),
    retry: !device,
    enabled: open && !choosing,
  });
  const sep = roots.data?.sep;
  const filter = sep && ext?.(sep);
  const dir = useQuery({
    queryKey: ["fs", device, path, mode, filter],
    queryFn: () =>
      fetchList({
        path: path ?? "",
        mode,
        ...(filter ? { ext: filter } : {}),
        ...(device ? { device } : {}),
      }),
    enabled: open && !!path && !!sep,
    retry: false,
  });
  const top =
    within && roots.data
      ? {
          ...roots.data,
          // Just the root's own name: the way there isn't the user's business inside the roots.
          entries: within.map((r) => ({
            name: r.split(/[\\/]/).filter(Boolean).at(-1) ?? r,
            path: r,
            type: "dir" as const,
          })),
        }
      : roots.data;
  const data = path ? dir.data : top;
  const failed = path ? dir.error : roots.error;
  const failure = failed instanceof ApiError ? failed.code : undefined;
  // Inside `within`: going up from a root goes to the roots, and only folders below one are picked.
  const atRoot = !!within && !!path && !within.some((r) => sep && below(path, r, sep));
  const pickable =
    !!dir.data?.path &&
    (!within ||
      within.some(
        (r) =>
          sep &&
          dir.data?.path &&
          (below(dir.data.path, r, sep) ||
            (pickRoots && dir.data.path.toLowerCase() === r.replace(/[\\/]+$/, "").toLowerCase())),
      ));

  useEffect(() => {
    const d = ref.current;
    if (!d || open === d.open) return;
    if (open) d.showModal();
    else d.close();
  }, [open]);
  // Navigating replaces the list; keep keyboard focus in it.
  useEffect(() => listRef.current?.querySelector("button")?.focus(), [data]);

  const submitName = () => newName.trim() && create.mutate(newName.trim());
  const start = () => {
    setNewName("");
    setNaming(false);
    create.reset();
    setSourceId(null);
    const from = sources ? undefined : initial?.trim();
    setPath(from ? (mode === "folder" ? from : parentOf(from)) : null);
    setOpen(true);
  };
  const pick = (p: string) => {
    setOpen(false);
    onPick(p, source?.id);
  };

  return (
    <>
      <Button onClick={start} aria-label={t("common:pathPicker.browseFor", { field: label })}>
        {children ?? t("common:pathPicker.browse")}
      </Button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: backdrop click is a pointer shortcut; Escape closes natively */}
      <dialog
        ref={ref}
        aria-label={label}
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => e.target === ref.current && setOpen(false)}
        className="m-auto max-h-[85vh] w-11/12 max-w-dialog-md flex-col gap-3 rounded-lg border border-border bg-surface p-5 text-fg open:flex"
      >
        <h2 className="text-base font-semibold">{label}</h2>
        <nav aria-label={t("common:pathPicker.location")} className="flex items-center gap-2">
          <Button
            variant="ghost"
            className="shrink-0"
            disabled={!path && !source}
            onClick={() =>
              path ? setPath(atRoot ? null : (dir.data?.parent ?? null)) : setSourceId(null)
            }
          >
            {t("common:pathPicker.up")}
          </Button>
          <ol className="flex min-w-0 flex-wrap items-center gap-1 text-sm">
            <li>
              <button
                type="button"
                className={`inline-flex min-h-8 items-center px-1 ${textLink}`}
                onClick={() => {
                  setSourceId(null);
                  setPath(null);
                }}
              >
                {sources ? t("common:pathPicker.sources") : t("common:pathPicker.roots")}
              </button>
            </li>
            {source && (
              <li className="flex items-center gap-1">
                <span aria-hidden="true">›</span>
                <button
                  type="button"
                  className={`inline-flex min-h-8 items-center px-1 ${textLink}`}
                  onClick={() => setPath(null)}
                >
                  {source.name}
                </button>
              </li>
            )}
            {data?.path &&
              sep &&
              crumbs(data.path, sep)
                .filter(
                  (c) =>
                    !within ||
                    within.some(
                      (r) =>
                        below(c.path, r, sep) ||
                        c.path.toLowerCase() === r.replace(/[\\/]+$/, "").toLowerCase(),
                    ),
                )
                .map((c) => (
                  <li key={c.path} className="flex items-center gap-1 wrap-anywhere">
                    <span aria-hidden="true">›</span>
                    <button
                      type="button"
                      className={`inline-flex min-h-8 items-center px-1 ${textLink}`}
                      onClick={() => setPath(c.path)}
                    >
                      {c.label}
                    </button>
                  </li>
                ))}
          </ol>
        </nav>
        {canCreate && !device && mode === "folder" && !!dir.data?.path && (
          <div className="grid gap-2">
            {naming ? (
              // Not a <form>: the picker can sit inside one (the project edit page), and a nested
              // submit would save that page and close this dialog.
              <div className="flex flex-wrap gap-2">
                <input
                  className={`${inputClass} min-w-0 flex-1`}
                  aria-label={t("common:pathPicker.newFolderName")}
                  maxLength={255}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    submitName();
                  }}
                  autoFocus
                />
                <Button disabled={create.isPending || !newName.trim()} onClick={submitName}>
                  {t("common:pathPicker.create")}
                </Button>
                <Button variant="ghost" onClick={() => setNaming(false)}>
                  {t("common:actions.cancel")}
                </Button>
              </div>
            ) : (
              <div>
                <Button onClick={() => setNaming(true)}>{t("common:pathPicker.newFolder")}</Button>
              </div>
            )}
            {create.isError && (
              <p role="alert" className="text-bad">
                {t(
                  create.error instanceof ApiError && create.error.code === "path_exists"
                    ? "common:pathPicker.exists"
                    : "common:pathPicker.createError",
                )}
              </p>
            )}
          </div>
        )}
        {choosing ? (
          <ul
            ref={listRef}
            className="min-h-0 flex-1 overflow-y-auto rounded-md border border-border"
          >
            {sources.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-3 text-left hover:bg-surface-2 focus-visible:bg-surface-2"
                  onClick={() => {
                    setSourceId(s.id);
                    setPath(null);
                  }}
                >
                  <span aria-hidden="true">{s.device ? "💻" : "🖥️"}</span>
                  <span className="wrap-anywhere">{s.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (path ? dir.isError : roots.isError) ? (
          <p role="alert" className="text-bad">
            {t(DEVICE_ERRORS[failure ?? ""] ?? "common:pathPicker.error")}
          </p>
        ) : data?.entries.length === 0 ? (
          <p className="text-muted">
            {t(device && !path ? "common:pathPicker.deviceNone" : "common:pathPicker.empty")}
          </p>
        ) : (
          <ul
            ref={listRef}
            className="min-h-0 flex-1 overflow-y-auto rounded-md border border-border"
          >
            {data?.entries.map((e) => (
              <li key={e.path}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-3 text-left hover:bg-surface-2 focus-visible:bg-surface-2"
                  onClick={() => (e.type === "dir" ? setPath(e.path) : pick(e.path))}
                >
                  <span aria-hidden="true">{e.type === "dir" ? "📁" : "📄"}</span>
                  <span className="wrap-anywhere" title={within ? e.path : undefined}>
                    {e.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={() => setOpen(false)}>{t("common:actions.cancel")}</Button>
          {mode === "folder" && (
            <Button
              variant="primary"
              disabled={!pickable || !path}
              onClick={() => dir.data?.path && pick(dir.data.path)}
            >
              {t("common:pathPicker.select")}
            </Button>
          )}
        </div>
      </dialog>
    </>
  );
}
