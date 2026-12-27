import type {
  AiStatus,
  ImageRole,
  PhotoCheckResult,
  ProjectDetail,
  ProjectFile,
  ProjectFilesList,
  Publication,
  PublishPlatform,
} from "@3d-maker-suite/core";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Eye, ImageOff, Plus, Sparkles, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AiPromptDialog, type AiPromptSend } from "../../components/AiPromptDialog.tsx";
import { Button } from "../../components/Button.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { IconButton } from "../../components/IconButton.tsx";
import { ImageViewer } from "../../components/ImageViewer.tsx";
import { Menu } from "../../components/Menu.tsx";
import { SearchPicker } from "../../components/SearchPicker.tsx";
import { aiErrorText, checkPhoto, shrinkToJpeg } from "../../lib/ai.ts";
import { ApiError, api } from "../../lib/api.ts";
import { cx } from "../../lib/cx.ts";
import { formatList } from "../../lib/format.ts";
import { uploadProjectFile } from "../../lib/projectFiles.ts";
import { projectImageUrl } from "../../lib/projects.ts";

/** A listing's image as stored, with its order (core names no separate type for it). */
type ImageRow = Publication["images"][number];

/** The roles in their order; profilePhoto only with a print profile. */
const ROLES: readonly ImageRole[] = ["cover", "photo", "profilePhoto", "render"];
const ROLE_KEYS: Record<ImageRole, string> = {
  cover: "publishing:images.cover",
  photo: "publishing:images.photo",
  profilePhoto: "publishing:images.profilePhoto",
  render: "publishing:images.render",
};

const ext = (path: string) => path.slice(path.lastIndexOf(".") + 1).toLowerCase();
/** SVG and GIF can't be a cover or a photo: never offered there. */
const NOT_COVER_PHOTO = new Set(["svg", "gif"]);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const ratioOf = (w: number, h: number) => `${w / gcd(w, h)}:${h / gcd(w, h)}`;

/** The image's pixels, read in the browser; null when it can't be read (an SVG without a size). */
function sizeOf(src: string): Promise<{ width: number | null; height: number | null }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth || null, height: img.naturalHeight || null });
    img.onerror = () => resolve({ width: null, height: null });
    img.src = src;
  });
}

const tileButton =
  "inline-flex size-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80";

/** The roles whose photos AI may look at (Step 12): not the renders. */
const CHECKED_ROLES = new Set<ImageRole>(["cover", "photo", "profilePhoto"]);
const NOTE_KEYS = {
  render: "ai:photos.render",
  blurry: "ai:photos.blurry",
  cropped: "ai:photos.cropped",
  colors: "ai:photos.colors",
} as const;

/** What AI said about one picture: its answers, or the error code of its failed check. */
type Note = { result: PhotoCheckResult } | { error: string };

/** The connection the server picks for the photo check: the default if it reads images, else the first. */
function photoConnection(connections: AiStatus["connections"]) {
  const first = connections.find((c) => c.isDefault) ?? connections[0];
  return first?.readsImages ? first : connections.find((c) => c.readsImages);
}

type Transfer = { key: number; role: ImageRole; name: string; fraction: number };

type GroupProps = {
  role: ImageRole;
  /** Every image of the listing, in order; the group shows its own role. */
  images: ImageRow[];
  /** The project's image files, for the add picker. */
  files: ProjectFile[];
  listed: Set<string>;
  readOnly: boolean;
  offline: boolean;
  withProfile: boolean;
  /** What the platform asks: the check's min, and its ratios when it sets them. */
  need?: number;
  ratios?: string[];
  /** The group's hint, beside its title. */
  hint?: string;
  /** An upload of this group is running. */
  busy: boolean;
  uploads: Transfer[];
  url: (path: string) => string;
  onAdd: (paths: string[]) => void;
  onUpload: (files: File[]) => void;
  onMove: (img: ImageRow, dir: -1 | 1) => void;
  onSetRole: (img: ImageRow, role: ImageRole) => void;
  onAlsoProfile: (img: ImageRow) => void;
  onRemove: (img: ImageRow) => void;
  onPreview: (path: string) => void;
  /** AI looks at this group's photos (Step 12); left out when AI is off or the group isn't checked. */
  check?: {
    /** The pictures AI can look at: their file is there. */
    count: number;
    noModel: boolean;
    running: boolean;
    /** Another group's check is going. */
    otherRunning: boolean;
    notes: Record<string, Note>;
    onStart: () => void;
    onStop: () => void;
  };
};

/** One role's group: its tiles, its count against the platform, add and upload, order and remove. */
function Group({
  role,
  images,
  files,
  listed,
  readOnly,
  offline,
  withProfile,
  need,
  ratios,
  hint,
  busy,
  uploads,
  url,
  onAdd,
  onUpload,
  onMove,
  onSetRole,
  onAlsoProfile,
  onRemove,
  onPreview,
  check,
}: GroupProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const label = t(ROLE_KEYS[role]);
  const entries = images.filter((im) => im.role === role);
  const mine = uploads.filter((u) => u.role === role);
  const noSvg = role === "cover" || role === "photo";
  const offered = files
    .filter(
      (f) =>
        f.kind === "image" &&
        !entries.some((im) => im.path === f.path) &&
        !(noSvg && NOT_COVER_PHOTO.has(ext(f.path))),
    )
    .map((f) => ({ id: f.path, label: f.path }));

  return (
    // The id is the checklist's jump target for this role's lines; tabIndex lets it take focus.
    <section
      id={`group-${role}`}
      tabIndex={-1}
      aria-labelledby={`images-${role}`}
      className="grid gap-2"
    >
      <h3 id={`images-${role}`} className="font-medium">
        {label}{" "}
        <span className="text-muted">
          {need != null
            ? t("publishing:images.have", { have: entries.length, need })
            : t("publishing:images.count", { count: entries.length })}
        </span>
        {hint && <HintIcon text={hint} />}
      </h3>

      {entries.length ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {entries.map((im, i) => {
            const first = i === 0;
            const last = i === entries.length - 1;
            const shapes =
              role === "cover" &&
              ratios?.length &&
              im.width != null &&
              im.height != null &&
              !ratios.includes(ratioOf(im.width, im.height));
            return (
              <li
                key={`${im.role}:${im.path}`}
                className="overflow-hidden rounded-lg border border-border bg-surface"
              >
                <div className="relative aspect-square bg-surface-2">
                  {listed.has(im.path) ? (
                    <>
                      <img
                        src={url(im.path)}
                        alt=""
                        loading="lazy"
                        className="size-full object-contain"
                      />
                      {/* design-ok: over a photo */}
                      <button
                        type="button"
                        onClick={() => onPreview(im.path)}
                        aria-label={t("publishing:images.preview", { name: im.path })}
                        className={cx(tileButton, "absolute bottom-1.5 right-1.5")}
                      >
                        <Eye className="size-4" aria-hidden />
                      </button>
                    </>
                  ) : (
                    <div className="flex size-full flex-col items-center justify-center gap-1 text-muted">
                      <ImageOff className="size-6" aria-hidden />
                      <span className="text-xs">{t("publishing:images.missing")}</span>
                    </div>
                  )}
                </div>
                {shapes && (
                  <p className="wrap-anywhere px-2 pt-1.5 text-xs text-muted">
                    {t("publishing:images.ratio", {
                      width: im.width ?? 0,
                      height: im.height ?? 0,
                      ratios: formatList(ratios ?? []),
                    })}
                  </p>
                )}
                <p className="wrap-anywhere px-2 py-1.5 text-xs">{im.path}</p>
                <PhotoNote note={check?.notes[`${im.role}:${im.path}`]} />
                {!readOnly && (
                  <div className="flex items-center gap-0.5 px-1 pb-1">
                    <IconButton
                      label={t("publishing:images.left")}
                      disabled={first}
                      onClick={() => onMove(im, -1)}
                    >
                      <ChevronLeft className="size-4" aria-hidden />
                    </IconButton>
                    <IconButton
                      label={t("publishing:images.right")}
                      disabled={last}
                      onClick={() => onMove(im, 1)}
                    >
                      <ChevronRight className="size-4" aria-hidden />
                    </IconButton>
                    <Menu label={t("publishing:images.move", { name: im.path })}>
                      {ROLES.filter(
                        (r) =>
                          r !== im.role &&
                          (r !== "profilePhoto" || withProfile) &&
                          !images.some((x) => x.role === r && x.path === im.path),
                      ).map((r) => (
                        <Button
                          key={r}
                          variant="ghost"
                          className="justify-start"
                          onClick={() => onSetRole(im, r)}
                        >
                          {t("publishing:images.moveTo", { role: t(ROLE_KEYS[r]) })}
                        </Button>
                      ))}
                      {withProfile &&
                        role !== "profilePhoto" &&
                        !images.some((x) => x.role === "profilePhoto" && x.path === im.path) && (
                          <Button
                            variant="ghost"
                            className="justify-start"
                            onClick={() => onAlsoProfile(im)}
                          >
                            {t("publishing:images.alsoProfile")}
                          </Button>
                        )}
                    </Menu>
                    <IconButton
                      label={t("publishing:images.remove", { name: im.path })}
                      onClick={() => onRemove(im)}
                    >
                      <X className="size-4" aria-hidden />
                    </IconButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted">{t("publishing:images.empty")}</p>
      )}

      {check && check.count > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {check.noModel ? (
            <p className="text-muted">{t("ai:photos.noModel")}</p>
          ) : (
            <>
              <Button busy={check.running} disabled={check.otherRunning} onClick={check.onStart}>
                {/* While busy the button shows its spinner where the icon goes. */}
                {!check.running && <Sparkles className="size-4" aria-hidden />}
                {t("ai:photos.check")}
              </Button>
              {check.running && <Button onClick={check.onStop}>{t("ai:draft.stop")}</Button>}
            </>
          )}
          {Object.keys(check.notes).some((k) => k.startsWith(`${role}:`)) && (
            <p className="text-muted">{t("ai:photos.advice")}</p>
          )}
        </div>
      )}

      {mine.length > 0 && (
        <ul className="grid gap-2" aria-live="polite">
          {mine.map((u) => (
            <li
              key={u.key}
              className="flex flex-col gap-1 rounded-md border border-border bg-surface-2 p-2"
            >
              <span className="wrap-anywhere">
                {t("projects:files.uploading", { name: u.name })}
              </span>
              <progress
                className="h-2 w-full accent-accent"
                aria-label={u.name}
                value={u.fraction}
                max={1}
              />
            </li>
          ))}
        </ul>
      )}

      {!readOnly && (
        <div className="grid gap-2">
          <Button
            className="justify-self-start"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Plus className="size-4" aria-hidden />
            {t("publishing:images.add")}
          </Button>
          {open && (
            <div className="grid max-w-md gap-2">
              <SearchPicker
                browse
                label={label}
                hint={noSvg ? t("publishing:images.noSvg") : undefined}
                options={offered}
                value={picked}
                onChange={setPicked}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={!picked.length}
                  onClick={() => {
                    onAdd(picked);
                    setPicked([]);
                    setOpen(false);
                  }}
                >
                  {t("publishing:images.addSelected")}
                </Button>
                {!offline && (
                  <Button busy={busy} onClick={() => input.current?.click()}>
                    <Upload className="size-4" aria-hidden />
                    {t("publishing:images.upload")}
                  </Button>
                )}
              </div>
            </div>
          )}
          <input
            ref={input}
            type="file"
            multiple
            hidden
            tabIndex={-1}
            aria-label={t("publishing:images.uploadPick")}
            onChange={(e) => {
              if (e.target.files?.length) onUpload(Array.from(e.target.files));
              e.target.value = "";
            }}
          />
        </div>
      )}
    </section>
  );
}

/** What AI found in one picture: each question it answered `yes` to, or that it found nothing. */
function PhotoNote({ note }: { note?: Note }) {
  const { t } = useTranslation();
  if (!note) return null;
  if ("error" in note)
    return (
      <p role="alert" className="px-2 pb-1.5 text-xs text-bad">
        {aiErrorText(note.error, t)}
      </p>
    );
  const found = (Object.keys(NOTE_KEYS) as (keyof typeof NOTE_KEYS)[]).filter(
    (k) => note.result[k] === "yes",
  );
  if (!found.length) return <p className="px-2 pb-1.5 text-xs text-muted">{t("ai:photos.fine")}</p>;
  return (
    <ul className="grid gap-0.5 px-2 pb-1.5 text-xs text-warn">
      {found.map((k) => (
        <li key={k}>{t(NOTE_KEYS[k])}</li>
      ))}
    </ul>
  );
}

/**
 * A listing's images, one group per role, in the order they were added. The whole list is the
 * form's value, saved with the page's save bar. Nothing is deleted or replaced on disk: remove
 * takes the image out of the listing only, and an upload into a taken name gets a number.
 */
export function ListingImages({
  project,
  images,
  onChange,
  platform,
  withProfile,
  readOnly,
  photoCheck,
}: {
  project: ProjectDetail;
  images: ImageRow[];
  onChange: (images: ImageRow[]) => void;
  platform?: PublishPlatform;
  withProfile: boolean;
  readOnly: boolean;
  /** AI may look at the photos (Step 12): the listing and the connections it could use. */
  photoCheck?: { publicationId: string; connections: AiStatus["connections"] };
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  // The list as it is now, for the uploads' size reads that land after the last render.
  const latest = useRef(images);
  latest.current = images;
  const [viewing, setViewing] = useState<{ role: ImageRole; i: number } | null>(null);
  const [uploads, setUploads] = useState<Transfer[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const seq = useRef(0);
  // AI's advice on the pictures (Step 12): only on this page, never saved.
  const [asking, setAsking] = useState<ImageRole | null>(null);
  const [checking, setChecking] = useState<ImageRole | null>(null);
  const [notes, setNotes] = useState<Record<string, Note>>({});
  const stopper = useRef<AbortController | null>(null);
  useEffect(() => () => stopper.current?.abort(), []);
  const listed = new Set(project.meta.files.map((f) => f.path));
  const offline = project.folderState === "offline";
  const url = (path: string) => projectImageUrl(project.id, path);
  const roles = ROLES.filter((r) => r !== "profilePhoto" || withProfile);

  /** Reads an added image's size in the browser and saves it when it arrives. */
  const readSize = (role: ImageRole, path: string) => {
    void sizeOf(url(path)).then(({ width, height }) => {
      onChange(
        latest.current.map((im) =>
          im.role === role && im.path === path ? { ...im, width, height } : im,
        ),
      );
    });
  };

  /** Adds one image to its group; uploads use this, one at a time between awaits. */
  const addEntry = (role: ImageRole, path: string) => {
    onChange([
      ...latest.current,
      { path, role, width: null, height: null, sort: latest.current.length },
    ]);
    readSize(role, path);
  };

  /**
   * Adds several images in one change: `latest.current` only updates on a render, so a loop of
   * single adds would keep just the last.
   */
  const add = (role: ImageRole, paths: string[]) => {
    onChange([
      ...latest.current,
      ...paths.map((path, i) => ({
        path,
        role,
        width: null,
        height: null,
        sort: latest.current.length + i,
      })),
    ]);
    for (const p of paths) readSize(role, p);
  };

  /** Moves an image to another role: the same file can hold several roles. */
  const setRole = (img: ImageRow, role: ImageRole) =>
    onChange(images.map((im) => (im === img ? { ...im, role } : im)));

  /** Keeps the image in its group and adds it to the profile photos too. */
  const alsoProfile = (img: ImageRow) =>
    onChange([
      ...images,
      {
        path: img.path,
        role: "profilePhoto",
        width: img.width,
        height: img.height,
        sort: images.length,
      },
    ]);

  const remove = (img: ImageRow) => onChange(images.filter((im) => im !== img));

  /** Orders within the group: swaps the image with its neighbour of the same role. */
  const move = (img: ImageRow, dir: -1 | 1) => {
    const same = images.filter((x) => x.role === img.role);
    const i = same.indexOf(img);
    const j = i + dir;
    if (j < 0 || j >= same.length) return;
    const neighbour = same[j];
    if (neighbour == null) return;
    const next = [...images];
    const a = next.indexOf(img);
    const b = next.indexOf(neighbour);
    const x = next[a];
    const y = next[b];
    if (x == null || y == null) return;
    next[a] = y;
    next[b] = x;
    onChange(next);
  };

  /** Uploads into the project's `photos` (or `renders`) folder, made when missing; a taken name
      gets a number, never a replace. */
  const upload = async (role: ImageRole, files: File[]) => {
    setUploadError(null);
    if (
      (role === "cover" || role === "photo") &&
      files.some((f) => NOT_COVER_PHOTO.has(ext(f.name)))
    ) {
      setUploadError(t("publishing:images.noSvg"));
      return;
    }
    const id = project.id;
    const dir = role === "render" ? "renders" : "photos";
    let taken: Set<string>;
    try {
      const list = await api<ProjectFilesList>(
        "GET",
        `/api/projects/${id}/files?${new URLSearchParams({ path: dir })}`,
      );
      taken = new Set(list.entries.map((e) => e.path));
    } catch {
      // The folder is missing: make it. A mkdir that loses the race is fine.
      try {
        await api("POST", `/api/projects/${id}/files/folders`, { path: dir });
      } catch {
        /* already there */
      }
      taken = new Set();
    }
    for (const file of files) {
      let name = file.name;
      if (taken.has(name)) {
        const dot = name.lastIndexOf(".");
        const base = dot > 0 ? name.slice(0, dot) : name;
        const suffix = dot > 0 ? name.slice(dot) : "";
        let n = 1;
        while (taken.has(`${base}-${n}${suffix}`)) n++;
        name = `${base}-${n}${suffix}`;
      }
      taken.add(name);
      const path = `${dir}/${name}`;
      const key = ++seq.current;
      setUploads((u) => [...u, { key, role, name: path, fraction: 0 }]);
      try {
        const r = await uploadProjectFile(id, path, file, false, undefined, (fraction) =>
          setUploads((u) => u.map((x) => (x.key === key ? { ...x, fraction } : x))),
        );
        addEntry(role, r.path);
      } catch (e) {
        setUploadError(
          e instanceof ApiError && e.code === "device_offline"
            ? t("projects:files.deviceOffline")
            : t("publishing:images.uploadError"),
        );
      } finally {
        setUploads((u) => u.filter((x) => x.key !== key));
      }
    }
    qc.invalidateQueries({ queryKey: ["projects"] });
  };

  /** The pictures of a group AI can look at: the file is there. */
  const checkable = (role: ImageRole) =>
    images.filter((im) => im.role === role && listed.has(im.path));
  const model = photoCheck ? photoConnection(photoCheck.connections) : undefined;
  const request = useMemo(
    () =>
      photoCheck ? { task: "photoCheck" as const, publicationId: photoCheck.publicationId } : null,
    [photoCheck?.publicationId],
  );

  /** What **Send** does: one picture after the other, each shrunk in the browser first. */
  const runCheck = async ({ prompt, connection }: AiPromptSend) => {
    const role = asking;
    setAsking(null);
    if (!role || !photoCheck) return;
    const list = checkable(role);
    const stop = new AbortController();
    stopper.current = stop;
    setChecking(role);
    setNotes((n) => {
      const next = { ...n };
      for (const im of list) delete next[`${role}:${im.path}`];
      return next;
    });
    for (const im of list) {
      if (stop.signal.aborted) break;
      const key = `${role}:${im.path}`;
      try {
        const image = await shrinkToJpeg(url(im.path), stop.signal);
        const result = await checkPhoto(
          {
            publicationId: photoCheck.publicationId,
            role,
            connectionId: connection.id,
            prompt,
            image,
          },
          stop.signal,
        );
        setNotes((n) => ({ ...n, [key]: { result } }));
      } catch (e) {
        if (stop.signal.aborted) break;
        setNotes((n) => ({
          ...n,
          [key]: { error: e instanceof ApiError ? (e.code ?? "unknown") : "unknown" },
        }));
      }
    }
    if (stopper.current === stop) stopper.current = null;
    setChecking(null);
  };

  const preview = (role: ImageRole, path: string) => {
    const list = images.filter((im) => im.role === role && listed.has(im.path));
    setViewing({
      role,
      i: Math.max(
        0,
        list.findIndex((im) => im.path === path),
      ),
    });
  };

  const viewed = viewing
    ? images
        .filter((im) => im.role === viewing.role && listed.has(im.path))
        .map((im) => ({ src: url(im.path), label: im.path }))
    : null;

  return (
    <div className="grid gap-4">
      {offline && <p className="text-muted">{t("publishing:images.offline")}</p>}
      {uploadError && (
        <p role="alert" className="text-bad">
          {uploadError}
        </p>
      )}
      {roles.map((role) => {
        const countCheck = platform?.checks.find((c) => c.kind === "imageCount" && c.role === role);
        const ratioCheck = platform?.checks.find((c) => c.kind === "imageRatio" && c.role === role);
        return (
          <Group
            key={role}
            role={role}
            images={images}
            files={project.meta.files}
            listed={listed}
            readOnly={readOnly}
            offline={offline}
            withProfile={withProfile}
            need={countCheck?.kind === "imageCount" ? countCheck.min : undefined}
            ratios={ratioCheck?.kind === "imageRatio" ? ratioCheck.ratios : undefined}
            hint={
              role === "photo"
                ? t("publishing:images.photoHint")
                : role === "render"
                  ? t("publishing:images.renderHint")
                  : undefined
            }
            busy={uploads.some((u) => u.role === role)}
            uploads={uploads}
            url={url}
            onAdd={(paths) => add(role, paths)}
            onUpload={(files) => void upload(role, files)}
            onMove={(img, dir) => move(img, dir)}
            onSetRole={setRole}
            onAlsoProfile={alsoProfile}
            onRemove={remove}
            onPreview={(path) => preview(role, path)}
            check={
              photoCheck && CHECKED_ROLES.has(role)
                ? {
                    count: checkable(role).length,
                    noModel: !model,
                    running: checking === role,
                    otherRunning: checking !== null && checking !== role,
                    notes,
                    onStart: () => setAsking(role),
                    onStop: () => stopper.current?.abort(),
                  }
                : undefined
            }
          />
        );
      })}
      {request && (
        <AiPromptDialog
          open={asking !== null}
          title={t("ai:photos.ask", {
            count: asking ? checkable(asking).length : 0,
            name: model?.name ?? "",
          })}
          request={request}
          onSend={(v) => void runCheck(v)}
          onClose={() => setAsking(null)}
        />
      )}
      {viewing && viewed && viewed.length > 0 && (
        <ImageViewer
          images={viewed}
          index={Math.min(viewing.i, viewed.length - 1)}
          onIndex={(i) => setViewing({ ...viewing, i })}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}
