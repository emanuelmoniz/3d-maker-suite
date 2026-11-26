import { z } from "zod";
import { id, isoDate, syncPolicySchema } from "./entities.ts";
import { ROOT_EDIT_BY } from "./enums.ts";

/** Where a root's files live (ADR-0014): "hub" is a folder on this server. */
export const ROOT_HUB = "hub";

/**
 * `path` is `folder` or inside it, both absolute paths of one machine in its own form: a drive or
 * UNC path compares as Windows does (`\` or `/`, any case).
 */
export function devicePathIn(folder: string, path: string) {
  const win = /^([A-Za-z]:|\\\\)/.test(folder);
  const fold = (p: string) =>
    (win ? p.replace(/\//g, "\\").toLowerCase() : p).replace(/[\\/]+$/, "") + (win ? "\\" : "/");
  return fold(path).startsWith(fold(folder));
}

/**
 * `path`, inside `from` (`devicePathIn`), at the same place inside `to`, with `to`'s separators: a
 * shared folder that moved, also from a Windows computer to a Mac (6.3.0 Step 7d).
 */
export function devicePathMoved(from: string, to: string, path: string) {
  const parts = path
    .slice(from.replace(/[\\/]+$/, "").length)
    .split(/[\\/]/)
    .filter(Boolean);
  if (!parts.length) return to;
  const sep = /^([A-Za-z]:|\\\\)/.test(to) ? "\\" : "/";
  return [to.replace(/[\\/]+$/, ""), ...parts].join(sep);
}

/**
 * A root's periodic rescan: the safety net for watcher events lost on SMB, NFS and cloud folders.
 * The hub runs it on the schedule of catalog sync (`schedulePattern`), for a device root too.
 */
export const rootRescanSchema = syncPolicySchema
  .pick({ frequency: true, atMinute: true, atHour: true, atWeekday: true, atDay: true })
  .extend({ enabled: z.boolean() });
export type RootRescan = z.infer<typeof rootRescanSchema>;

/**
 * What a root's folder sits on (Plan 6.3.0 Step 5): `type` the file system's name when known
 * (`ext4`, `cifs`, `nfs4`, ...). `share`: SMB, NFS or FUSE, where change events only come for
 * changes made through this machine's mount, so only the rescan keeps the root current.
 * `readOnly`: nothing can be written to it.
 */
export const rootMountSchema = z.object({
  type: z.string().max(64).nullable(),
  share: z.boolean(),
  readOnly: z.boolean(),
});
export type RootMount = z.infer<typeof rootMountSchema>;

/** A folder searched for projects, with its own scan settings. */
export const rootSchema = z.object({
  id,
  name: z.string().min(1),
  location: z.string().min(1),
  /** Absolute on its location, as picked. */
  path: z.string().min(1),
  /** How many folder levels below the root a project may sit (1 = direct subfolders). */
  projectDepth: z.number().int().min(1).max(5),
  /** Subfolder levels below a project folder that are listed and watched; null = all. */
  filesDepth: z.number().int().min(0).nullable(),
  /** Off: its projects don't slice again when a file changes (unless a project says so). */
  autoSlice: z.boolean(),
  rescan: rootRescanSchema,
  /**
   * Who edits its files (ADR-0014): "roles" editors and admins, "admins", "users" the picked
   * `editorIds`, "none" nobody (view only). On a device root, a device's own user always may, and
   * anyone else also needs `editOtherDevices` unless picked.
   */
  editBy: z.enum(ROOT_EDIT_BY),
  editorIds: z.array(id),
  /** Whether the caller may edit its files (create projects in it, link its folders). */
  canEdit: z.boolean(),
  position: z.number().int(),
  createdAt: isoDate,
  updatedAt: isoDate,
  /**
   * "offline": its device isn't connected (last known data is shown). "missing": the folder isn't
   * there. "unshared": it isn't in its device's shared folders (last known data, like offline).
   * A hub root is "ok" here; its scan reports a missing one.
   */
  state: z.enum(["ok", "offline", "missing", "unshared"]),
  /** What the folder sits on, as last seen; null when not known (offline, missing, not shared). */
  mount: rootMountSchema.nullable(),
  /** The device a root lives on; null on the hub or when the device is gone. */
  deviceName: z.string().nullable(),
});
export type Root = z.infer<typeof rootSchema>;

const settings = rootSchema.pick({
  projectDepth: true,
  filesDepth: true,
  autoSlice: true,
  rescan: true,
  editBy: true,
  editorIds: true,
});
export const ROOT_RESCAN_DEFAULT: RootRescan = {
  enabled: true,
  frequency: "1h",
  atMinute: null,
  atHour: null,
  atWeekday: null,
  atDay: null,
};
export const ROOT_DEFAULTS: z.infer<typeof settings> = {
  projectDepth: 1,
  filesDepth: null,
  autoSlice: true,
  rescan: ROOT_RESCAN_DEFAULT,
  editBy: "roles",
  editorIds: [],
};

/**
 * A new root, on the hub or on a device (its id; it must be online). The name defaults to the
 * folder's own name, settings to `ROOT_DEFAULTS`.
 */
export const rootInputSchema = settings
  .partial()
  .extend({
    path: rootSchema.shape.path,
    name: rootSchema.shape.name.optional(),
    location: z.union([z.literal(ROOT_HUB), id]).default(ROOT_HUB),
  })
  .strict();
/** The path stays: a root at another path is another root (its projects point at this one). */
export const rootPatchSchema = settings.extend({ name: rootSchema.shape.name }).partial().strict();

export type RootInput = z.input<typeof rootInputSchema>;
export type RootPatch = z.infer<typeof rootPatchSchema>;
