import { createHash, timingSafeEqual } from "node:crypto";
import {
  type AlertKind,
  BULK_ITEMS,
  type BulkKind,
  type Capability,
  type EffectiveRights,
  exceeds,
  hasLevel,
  type MachineSection,
  mayEditMachine,
  mayViewMachine,
  type PermissionLevel,
  type PermissionModule,
  type PermissionSwitch,
  ROOT_HUB,
  receivedKinds,
  type TaggableType,
  USER_PREFERENCE_KEYS,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import {
  type AnyColumn,
  and,
  eq,
  inArray,
  isNull,
  lt,
  notInArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { HttpError } from "../errors.ts";
import { policyOf } from "../integrations/capabilities.ts";
import { accessGuard, isLoopback } from "./access.ts";
import { readPreferences } from "./preferences.ts";
import {
  isEnabled,
  readCookie,
  readSession,
  SESSION_COOKIE,
  type SessionUser,
  sessionCookie,
  sessionUser,
  tokenHash,
} from "./session.ts";

declare module "fastify" {
  interface FastifyRequest {
    /** The logged-in user; unset in the no-users mode and on public routes. */
    user?: SessionUser;
    /** The paired device behind a `Bearer` token (ADR-0014); it acts as `user`. */
    deviceId?: string;
  }
}

/** Whether the caller's rights meet a rule; `m` is the path's match (the tagged module needs it). */
type Need = (r: EffectiveRights, m?: RegExpExecArray) => boolean;
const at =
  (module: PermissionModule, level: PermissionLevel): Need =>
  (r) =>
    hasLevel(r.permissions, module, level);
const on =
  (p: PermissionSwitch): Need =>
  (r) =>
    r.permissions[p];
const either =
  (...needs: Need[]): Need =>
  (r, m) =>
    needs.some((n) => n(r, m));
const SESSION: Need = () => true;
/** The Admin role only; `can` lets it through before the rules. */
const ADMIN_ROLE: Need = () => false;
/** Write or manage on a module, or any on/off permission. */
const ANY_WRITE: Need = (r) =>
  Object.values(r.permissions).some((v) => v === true || v === "write" || v === "manage");
/** Who reads and who changes the tags of each taggable type (6.9.0 Step 5g, ADR-0016). */
const TAG_RIGHTS: Record<TaggableType, { read: Need; write: Need }> = {
  project: { read: at("projects", "read"), write: at("projects", "write") },
  print: { read: at("prints", "read"), write: at("prints", "write") },
  spool: { read: at("filament", "read"), write: at("filament", "write") },
  printer: { read: at("printers", "read"), write: at("printers", "write") },
  accessory: { read: at("printers", "read"), write: at("printers", "write") },
  quote: { read: at("costs", "read"), write: at("costs", "write") },
  order: { read: at("costs", "read"), write: at("costs", "write") },
  user: { read: on("users.manage"), write: on("users.manage") },
};
/** Types whose taggings only some callers read: the rest are read by everyone, as before. */
const TAG_READ_LIMITED: readonly TaggableType[] = ["quote", "order", "user"];
const TAGGED: Need = (r, m) => {
  const rights = TAG_RIGHTS[m?.[1] as TaggableType];
  return !!rights && rights.write(r);
};
/** Whether the caller may read the taggings of `type` (no user = the no-users mode, everything). */
export const mayReadTags = (user: SessionUser | undefined, type: TaggableType) =>
  !user ||
  user.rights.admin ||
  !TAG_READ_LIMITED.includes(type) ||
  TAG_RIGHTS[type].read(user.rights);
/** Bulk needs manage on the item's module, whatever one row of it needs (ADR-0018). */
const BULK: Need = (r, m) => {
  const module = BULK_ITEMS[m?.[1] as BulkKind]?.module;
  return !!module && hasLevel(r.permissions, module, "manage");
};

/** `^/api/(a|b)` followed by a slash or the end. */
const p = (prefixes: string) => new RegExp(`^/api/(${prefixes})(/|$)`);
const PRINTERS = "printers|accessories";
const CATALOG =
  "brands|printer-models|filament-brands|filament-materials|filament-names|filament-colors";
const PRESETS = "machine-presets|process-presets|filament/presets";
const ROOTS_OR_SLICERS = either(at("projects", "write"), on("integrations.manage"));

const LOAD_SPOOLS: Need = (r) =>
  r.permissions["printers.loadSpools"] && hasLevel(r.permissions, "printers", "read");

/** The import of an emails zip (6.7.0 Step 5b): the file can carry every type, so both rights. */
const IMPORT_EMAILS: Need = (r) =>
  r.permissions["settings.emails"] && hasLevel(r.permissions, "costs", "write");

// ADR-0016 permission table: [path, methods (R = GET/HEAD, W = the rest, * = all, or one method),
// need]. First match wins; a path no rule matches is Admin role only, so a new route fails closed.
const RULES: [RegExp, string, Need][] = [
  [p("auth"), "*", SESSION],
  // Writes are narrowed to the caller's keys by the route.
  [/^\/api\/preferences$/, "*", SESSION],
  [p("branding"), "R", SESSION],
  [p("branding"), "W", on("settings.branding")],
  // Channels hold the mail and ntfy servers' secrets. The mail server is Settings → Emails' (6.4.0
  // Step 19); the list shows each caller the channels they may open (route).
  [p("alerts/channels/email"), "*", on("settings.emails")],
  [/^\/api\/alerts\/channels$/, "GET", either(on("settings.alerts"), on("settings.emails"))],
  [p("alerts/channels"), "*", on("settings.alerts")],
  // Everyone reads, snoozes and dismisses their own alerts (ADR-0012).
  [/^\/api\/alerts\/[^/]+$/, "PATCH", SESSION],
  // Which kinds no enabled user gets: it looks at everyone's rights.
  [p("alerts/coverage"), "*", on("settings.alerts")],
  [p("alerts"), "R", SESSION],
  // `POST /alerts/evaluate`.
  [p("alerts"), "W", ANY_WRITE],
  [/^\/api\/tags\/taggings\/([^/]+)\//, "W", TAGGED],
  // 6.9.0 Step 5g: changing or deleting a tag is everyone's, so its own right; adding one stays
  // with anyone who writes something (below).
  [/^\/api\/tags\/usage$/, "*", on("tags.manage")],
  [/^\/api\/tags\/[^/]+$/, "PATCH", on("tags.manage")],
  [/^\/api\/tags\/[^/]+$/, "DELETE", on("tags.manage")],
  [p("tags"), "R", SESSION],
  [p("tags"), "W", ANY_WRITE],
  [/^\/api\/bulk\/([^/]+)$/, "POST", BULK],
  // ADR-0029: the filament databases' copies (Step 22): whoever reads the catalog reads them;
  // checking for a newer one is catalog manage.
  [p("catalog/filament-databases"), "R", either(at("catalog", "read"), at("filament", "read"))],
  [p("catalog/filament-databases"), "W", at("catalog", "manage")],
  // ADR-0020: the printer, spool and print forms' pickers read the catalog without `catalog`.
  [p(CATALOG), "R", either(at("printers", "read"), at("filament", "read"), at("catalog", "read"))],
  [p(CATALOG), "W", at("catalog", "manage")],
  // ADR-0021: the same pickers read presets, and Catalog's slicer columns (ADR-0023).
  [p(PRESETS), "R", either(at("printers", "read"), at("filament", "read"), at("catalog", "read"))],
  [p(PRESETS), "W", at("catalog", "manage")],
  // ADR-0029: a code is the filament's, so filament Write adds or removes one (a scan does it);
  // a brand, material, name or color entered by hand stays `catalog` manage (above).
  [p("filament-codes"), "R", either(at("filament", "read"), at("catalog", "read"))],
  [p("filament-codes"), "W", at("filament", "write")],
  [p(PRINTERS), "R", at("printers", "read")],
  // Logging work on accessories is write; their setup, and the printers', is manage.
  [/^\/api\/accessories\/[^/]+\/installs(\/|$)/, "W", at("printers", "write")],
  // Loading and clearing a slot's spool is its own switch (6.4.0 Step 9), on a printer they see.
  [/^\/api\/printers\/[^/]+\/slots$/, "PUT", LOAD_SPOOLS],
  // So is asking a printer to report its slots again (Step 11).
  [/^\/api\/printers\/status\/[^/]+\/read$/, "POST", LOAD_SPOOLS],
  [p(PRINTERS), "W", at("printers", "manage")],
  [p("maintenance"), "R", at("maintenance", "read")],
  [/^\/api\/maintenance\/tasks$/, "POST", at("maintenance", "write")],
  // Fixing or deleting a record: Write for the own ones, Manage for any; the route narrows it.
  [/^\/api\/maintenance\/tasks\/[^/]+$/, "W", at("maintenance", "write")],
  [p("maintenance"), "W", at("maintenance", "manage")],
  [p("filament"), "R", at("filament", "read")],
  // `POST /filament/spools/batch` (Step 23b) is this write too; the route itself checks `catalog`
  // manage for a brand, material, name or color it would have to make (403 catalog_manage_needed).
  [p("filament"), "W", at("filament", "write")],
  // Changing the root of many projects; each project and the root are checked by the route too.
  [/^\/api\/projects\/(folders|relink)$/, "*", at("projects", "manage")],
  [p("projects|roots"), "R", at("projects", "read")],
  [p("projects"), "W", at("projects", "write")],
  [p("roots"), "W", at("projects", "manage")],
  // A project's listings (ADR-0032) are its own: the route checks `projectAccessOf` on each.
  [p("publications"), "R", at("projects", "read")],
  [p("publications"), "W", at("projects", "write")],
  // "Add folder" in Projects browses the disk; the route confines it to the project roots.
  [/^\/api\/fs\/list$/, "GET", ROOTS_OR_SLICERS],
  [/^\/api\/fs\/folder$/, "POST", ROOTS_OR_SLICERS],
  [p("fs"), "*", either(at("projects", "manage"), on("integrations.manage"))],
  [p("prints"), "R", at("prints", "read")],
  [p("prints"), "W", at("prints", "write")],
  // A document template's preview: whoever edits the templates (6.4.0 Step 22a).
  [/^\/api\/costs\/document-templates\/preview$/, "POST", at("costs", "manage")],
  // The templates' own tables (6.5.0 Step 2): a quote picks a document template, so Read lists
  // them; changing one is Manage, as before. Email templates are Settings → Emails'.
  [p("document-templates"), "R", at("costs", "read")],
  [p("document-templates"), "W", at("costs", "manage")],
  [p("email-templates"), "*", on("settings.emails")],
  // The import of an exported zip (6.7.0 Step 5b): the file can carry every type, so both rights.
  [/^\/api\/emails\/import$/, "POST", IMPORT_EMAILS],
  // The email history (6.6.0 Step 27b): `alert` and `test` emails are the Emails settings', a
  // quote's and an order's need `costs`. The route narrows both to the emails each may reach.
  [/^\/api\/emails\/clean$/, "POST", on("settings.emails")],
  [p("emails"), "R", either(on("settings.emails"), at("costs", "read"))],
  [p("emails"), "W", either(on("settings.emails"), at("costs", "write"))],
  // Pictures in either kind of template (6.5.0 Step 10): who edits one uploads, anyone may see them.
  [p("template-images"), "R", SESSION],
  [p("template-images"), "W", either(at("costs", "manage"), on("settings.emails"))],
  // ADR-0031: whoever may use the AI connections reads which there are; setting them up (and
  // testing them, which may cost money) is Settings → AI.
  [/^\/api\/ai\/status$/, "GET", either(on("ai.use"), on("settings.ai"))],
  // A task's preview and run (6.9.0 Step 3): `ai.use`; the route checks the project in the body.
  [/^\/api\/ai\/(preview|run|photo-check)$/, "POST", on("ai.use")],
  [p("ai"), "*", on("settings.ai")],
  [p("costs|orders|clients"), "R", at("costs", "read")],
  [p("costs|orders|clients"), "W", at("costs", "write")],
  [p("stats"), "R", at("stats", "read")],
  // Managed slicer installs download half a gigabyte and ask GitHub (ADR-0013).
  [/^\/api\/integrations\/[^/]+\/slicer(\/|$)/, "*", on("integrations.manage")],
  // Sync now, a page's Sync, and an integration's review and import: narrowed per task by `mayTask`
  // in the route.
  [
    /^\/api\/integrations(\/[^/]+)?\/sync$/,
    "POST",
    either(on("integrations.sync"), on("integrations.manage")),
  ],
  // Catalog import cards (presets too) are catalog manage, the rest integrations.manage: narrowed
  // by the route.
  [
    /^\/api\/integrations\/[^/]+$/,
    "PATCH",
    either(on("integrations.manage"), at("catalog", "manage")),
  ],
  // The setup fields are left out without integrations.manage (route).
  [p("integrations"), "R", SESSION],
  [
    /^\/api\/import\/(integration\/[^/]+\/[^/]+|[^/]+\/apply)$/,
    "POST",
    either(on("integrations.review"), on("integrations.manage")),
  ],
  // Choose brands on Catalog → Sources: a Sources setting (ADR-0020).
  [
    /^\/api\/import\/catalog\/[^/]+$/,
    "*",
    either(on("integrations.manage"), at("catalog", "manage")),
  ],
  [p("integrations|import|slicer-zip"), "*", on("integrations.manage")],
  // The machine page (ADR-0021): its own user too, narrowed by the route (`machineGuard`). Revoke,
  // pairing, a user code or user change, and Update now stay hub.manage.
  [/^\/api\/hub\/devices$/, "R", SESSION],
  [/^\/api\/hub\/devices\/[^/]+\/(settings|folders)$/, "*", SESSION],
  [/^\/api\/hub\/devices\/[^/]+\/system$/, "R", SESSION],
  [/^\/api\/hub\/devices\/[^/]+\/(restart|stop|sync\/held)$/, "POST", SESSION],
  [/^\/api\/hub\/devices\/[^/]+$/, "PATCH", SESSION],
  // Picks (ADR-0021): hub.manage or projects manage, checked by the route.
  [/^\/api\/hub\/devices\/[^/]+\/picks(\/[^/]+)?$/, "*", SESSION],
  [/^\/api\/hub\/devices\/[^/]+\/slicers\/[^/]+$/, "PATCH", SESSION],
  [p("hub"), "*", on("hub.manage")],
  // ADR-0017, ADR-0021: the machines' preset lines and their held deletes are catalog write; the
  // switches themselves are the machine's (`/hub/devices/:id/slicers/:library`).
  [p("presets/devices"), "*", at("catalog", "write")],
  // Shown in Catalog and Presets settings → Sources, read-only; and on Integrations' slicer cards,
  // where the hub's slicer is picked.
  [p("catalog/sources"), "R", either(at("catalog", "read"), on("integrations.manage"))],
  [p("presets"), "R", either(at("projects", "read"), at("catalog", "read"))],
  [p("presets"), "W", at("catalog", "write")],
  // Removes the app and, if asked, all the data (6.3.0 Step 8f).
  [/^\/api\/server-config\/uninstall$/, "*", ADMIN_ROLE],
  [p("server|server-config|updates|docs"), "*", on("settings.server")],
  // A restored database carries anyone's rights.
  [/^\/api\/backups\/([^/]+\/)?restore$/, "*", ADMIN_ROLE],
  [p("backups"), "*", on("settings.backup")],
  [p("logs"), "*", on("settings.logs")],
  // A root's picked editors.
  [/^\/api\/users$/, "GET", either(on("users.manage"), at("projects", "manage"))],
  [p("users|roles"), "*", on("users.manage")],
];

const keys = (need: Need, ...names: string[]) => names.map((k) => [k, need] as const);
// ADR-0016 preference keys. Each user's own display keys are always allowed; a key missing here
// is Admin role only.
const KEYS: Record<string, Need> = Object.fromEntries([
  ...keys(
    at("printers", "manage"),
    "defaultPrinterId",
    "printerStates",
    "printerLifetimeHours",
    "accessoryLifetimeHours",
  ),
  ...keys(at("projects", "manage"), "projectScanMaxFiles", "viewerMaxMb", "projectUploadMaxMb"),
  ...keys(at("prints", "manage"), "gramsPerHour", "failureReasons", "printReview"),
  ...keys(
    at("costs", "manage"),
    "currency",
    "energyCostPerKwh",
    "laborRatePerHour",
    "projectLaborRatePerHour",
    "failureMarginPct",
    "markupPct",
    "printerCountInCosts",
    "includeMaintenanceCost",
    "accessoryCountInCosts",
    "accessoryIncludeMaintenanceCost",
    "orderStatuses",
    "taxesEnabled",
    "taxes",
    "taxProductionIncluded",
    "taxLabourIncluded",
    "taxOtherIncluded",
    "quoteValidityDays",
  ),
  ...keys(on("integrations.manage"), "defaultSlicerId"),
  ...keys(
    on("hub.manage"),
    "hubEnabled",
    "hubDeleteGuard",
    "hubVersions",
    "hubVersionsKeep",
    "hubDefaultSyncMode",
    "deviceFolderMaxMb",
  ),
  ...keys(on("settings.server"), "updateChannel", "tagsEnabled"),
  ...keys(on("settings.ai"), "aiEnabled"),
  ...keys(on("settings.backup"), "backupAuto", "backupKeep"),
  ...keys(
    on("settings.logs"),
    "logActive",
    "logLevels",
    "logDetail",
    "logModules",
    "logRetentionDays",
    "logMaxEntries",
    "logRotation",
    "logSizeWarningMb",
  ),
  ...keys(
    on("settings.branding"),
    "appName",
    "brandShowName",
    "companyName",
    "companyAddressLine1",
    "companyAddressLine2",
    "companyPostalCode",
    "companyCity",
    "companyCountry",
    "companyEmail",
    "companyPhone",
    "companyWebsite",
    "companyVat",
    "companyAccent",
  ),
  ...keys(
    on("settings.alerts"),
    "lowSpoolGrams",
    "maintenanceLeadDays",
    "maintenanceLeadHours",
    "maintenanceLeadPrints",
  ),
]);
const OWN_KEYS: readonly string[] = USER_PREFERENCE_KEYS;

/** Whether `rights` may change the preference `key` (a global one, or their own display key). */
export const mayPatchKey = (rights: EffectiveRights, key: string) =>
  rights.admin || OWN_KEYS.includes(key) || !!KEYS[key]?.(rights);

/** The entries of `next` that differ from `prev`: what a patch actually changes. */
export const changed = <T extends object>(next: Partial<T> | undefined, prev: Partial<T>) =>
  next &&
  (Object.fromEntries(
    Object.entries(next).filter(([k, v]) => prev[k as keyof T] !== v),
  ) as Partial<T>);

/**
 * ADR-0016 escalation rule: a user manager outside the Admin role sets nothing above their own
 * effective value (no user = the no-users mode, the Admin role).
 */
export function assertWithin(
  caller: SessionUser | undefined,
  values: Parameters<typeof exceeds>[1],
) {
  if (!caller || caller.rights.admin) return;
  const over = exceeds(caller.rights, values);
  if (over.length)
    throw new HttpError(403, "escalation", `More than you have yourself: ${over.join(", ")}`);
}

const READS = ["GET", "HEAD"];

/** Whether `rights` may call `method url` (ADR-0016). The Admin role may do everything. */
export function can(rights: EffectiveRights, url: string, method: string): boolean {
  if (rights.admin) return true;
  const path = url.split("?")[0] ?? "";
  const read = READS.includes(method);
  for (const [re, methods, need] of RULES) {
    if (methods === "R" ? !read : methods === "W" ? read : methods !== "*" && methods !== method)
      continue;
    const m = re.exec(path);
    if (m) return need(rights, m);
  }
  return false;
}

/**
 * The per-task gate on sync and review (ADR-0016): `integrations.manage` (and the no-users mode)
 * always; with only `integrations.sync` (`.review`), the task's flag must be on.
 */
export function mayTask(
  db: Db,
  user: SessionUser | undefined,
  integrationId: string,
  type: Capability,
  flag: "editorSync" | "editorReview",
) {
  const p = user?.rights.permissions;
  if (!p || p["integrations.manage"]) return;
  const allowed = flag === "editorSync" ? p["integrations.sync"] : p["integrations.review"];
  if (allowed && policyOf(db, integrationId, type)[flag]) return;
  throw new HttpError(403, "forbidden", "Not allowed for your role");
}

/**
 * A machine page route (ADR-0021): the device, once the caller may see its page, or edit `section`
 * of it ("manage": hub.manage only). 404 for an unknown device; no user (no-users mode) may all.
 */
export function machineGuard(
  db: Db,
  user: SessionUser | undefined,
  deviceId: string,
  section?: MachineSection | "manage",
) {
  const row = db.select().from(schema.devices).where(eq(schema.devices.id, deviceId)).get();
  if (!row) throw new HttpError(404, "not_found", "Device not found");
  if (!user) return row;
  const { rights } = user;
  const ok =
    section === "manage"
      ? rights.admin || rights.permissions["hub.manage"]
      : section
        ? mayEditMachine(rights, user.id, row, section)
        : mayViewMachine(rights, user.id, row);
  // Someone else's machine is as unknown as a missing one.
  if (!mayViewMachine(rights, user.id, row))
    throw new HttpError(404, "not_found", "Device not found");
  if (!ok) throw new HttpError(403, "forbidden", "Not allowed for your role");
  return row;
}

export type Rights = Pick<SessionUser, "id" | "rights">;
type Root = typeof schema.roots.$inferSelect;
/** What `mayEditRoot` needs of a root: its `editBy`, picked users and, on a device, the device's user. */
export type RootRule = Pick<Root, "editBy" | "location"> & {
  editorIds: string[];
  deviceUserId: string | null;
};

/**
 * Whether `user` may edit files in a root (ADR-0014, in ADR-0016 permissions). No user (no-users
 * mode): yes. It needs projects write. On a device root its own user always may; anyone else
 * follows `editBy`, and needs `projects.editOtherDevices` there unless picked by name.
 */
export function mayEditRoot(user: Rights | undefined, root: RootRule) {
  if (!user) return true;
  const { admin, permissions, projectRights } = user.rights;
  if (!hasLevel(permissions, "projects", "write")) return false;
  const device = root.location !== ROOT_HUB;
  if (device && root.deviceUserId === user.id) return true;
  if (root.editBy === "none") return false;
  if (root.editBy === "users") return root.editorIds.includes(user.id);
  if (root.editBy === "admins" && !admin) return false;
  return !device || projectRights["projects.editOtherDevices"];
}

/**
 * What `user` may do with a project (ADR-0014). "none": hidden (not theirs, and no
 * `projects.seeAll`). "edit" needs the root's edit right (a project without a folder has no root)
 * and the project being theirs or `projects.editOthers`. Else "read": download only.
 */
export function projectAccess(
  user: Rights | undefined,
  project: { ownerId: string | null },
  root: RootRule | null,
): "edit" | "read" | "none" {
  if (!user) return "edit";
  const mine = project.ownerId === user.id;
  const { permissions, projectRights } = user.rights;
  if (!mine && !projectRights["projects.seeAll"]) return "none";
  if (!hasLevel(permissions, "projects", "write") || (root && !mayEditRoot(user, root)))
    return "read";
  return mine || projectRights["projects.editOthers"] ? "edit" : "read";
}

/** A root's `RootRule` from the database. */
export function rootRule(db: Db, root: Root): RootRule {
  const { devices, rootEditors } = schema;
  const deviceUserId =
    root.location === ROOT_HUB
      ? null
      : (db.select({ id: devices.userId }).from(devices).where(eq(devices.id, root.location)).get()
          ?.id ?? null);
  const editorIds = db
    .select({ id: rootEditors.userId })
    .from(rootEditors)
    .where(eq(rootEditors.rootId, root.id))
    .all()
    .map((r) => r.id);
  return { editBy: root.editBy, location: root.location, editorIds, deviceUserId };
}

/** `projectAccess` of a stored project; "edit" for an unknown id, so its route answers 404. */
export function projectAccessOf(db: Db, user: Rights | undefined, id: string) {
  if (!user) return "edit";
  const { projects, roots } = schema;
  const p = db
    .select({ ownerId: projects.ownerId, root: roots })
    .from(projects)
    .leftJoin(roots, eq(roots.id, projects.rootId))
    .where(eq(projects.id, id))
    .get();
  if (!p) return "edit";
  return projectAccess(user, p, p.root && rootRule(db, p.root));
}

/** The list condition for the projects `user` sees (ADR-0014); undefined = all. */
export const visibleProjects = (user: Rights | undefined): SQL | undefined =>
  !user || user.rights.projectRights["projects.seeAll"]
    ? undefined
    : eq(schema.projects.ownerId, user.id);

/** `visibleProjects` as an expression on a `projects` row (joins, subqueries, CASE). */
export const projectVisible = (user: Rights | undefined): SQL => visibleProjects(user) ?? sql`1`;

const PROJECT_KINDS: AlertKind[] = ["slice_setup_changed", "slice_failed", "hub_conflict"];

/**
 * The alerts `user` gets (ADR-0016), as a condition on `alerts`: a kind they subscribe to and have
 * the permission for; a project's alert only when they see the project (a hub conflict outside a
 * project needs only the kind); a sync task's only when its policy flag lets them, unless they have
 * `integrations.manage`. undefined = all (the no-users mode).
 */
export function alertVisible(
  user: Pick<SessionUser, "id" | "rights" | "subscriptions"> | undefined,
): SQL | undefined {
  if (!user) return undefined;
  const { alerts, projects, syncPolicies } = schema;
  const { permissions, projectRights } = user.rights;
  const kinds = receivedKinds(permissions, user.subscriptions);
  if (!kinds.length) return sql`0`;
  const ctx = (key: string) => sql`json_extract(${alerts.context}, ${`$.${key}`})`;
  const project = ctx("projectId");
  const policy = (flag: AnyColumn) =>
    sql`EXISTS (SELECT 1 FROM ${syncPolicies} WHERE ${syncPolicies.integrationId} = ${ctx("integrationId")} AND ${syncPolicies.type} = ${ctx("type")} AND ${flag})`;
  return and(
    inArray(alerts.kind, kinds),
    projectRights["projects.seeAll"]
      ? undefined
      : or(
          notInArray(alerts.kind, PROJECT_KINDS),
          sql`${project} IS NULL`,
          sql`EXISTS (SELECT 1 FROM ${projects} WHERE ${projects.id} = ${project} AND ${projectVisible(user)})`,
        ),
    permissions["integrations.manage"]
      ? undefined
      : or(
          notInArray(alerts.kind, ["sync_pending", "sync_success", "sync_error"]),
          and(eq(alerts.kind, "sync_pending"), policy(syncPolicies.editorReview)),
          and(
            inArray(alerts.kind, ["sync_success", "sync_error"]),
            policy(syncPolicies.editorSync),
          ),
        ),
  );
}

/** 403 unless `user` may edit files in `root` (create a project there, link one of its folders). */
export function assertRootEditable(db: Db, user: Rights | undefined, root: Root) {
  if (!mayEditRoot(user, rootRule(db, root)))
    throw new HttpError(403, "forbidden", "You can't change files in this folder");
}

const PROJECT_PATH = /^\/api\/projects\/([0-9a-f-]{36})(\/|$)/i;

/** Read-only branding the sign-in page needs: the name, the show-name switch, the logo. */
const PUBLIC_READS = ["/api/branding/public", "/api/branding/logo"];

/** What the first-run screen calls from any address before the first admin (6.3.0 Step 1b). */
const FIRST_RUN = ["/api/auth/setup", "/api/health", ...PUBLIC_READS];

/** No session needed: the SPA and its assets (the login page has to load), health, setup (and its restore), login, device pairing, and the public branding reads. */
export const isPublic = (url: string, method = "GET") => {
  const path = url.split("?")[0] ?? "";
  return (
    !path.startsWith("/api/") ||
    ["/api/health", "/api/auth/setup", "/api/auth/login", "/api/hub/pair"].includes(path) ||
    // The first-run restore (6.3.0 Step 8e): its routes refuse once a user exists.
    path.startsWith("/api/auth/setup/") ||
    ((method === "GET" || method === "HEAD") && PUBLIC_READS.includes(path))
  );
};

export const hasUsers = (db: Db) =>
  !!db.select({ id: schema.users.id }).from(schema.users).limit(1).get();

/** Accounts are in force: some exist and the switch is on. Otherwise the no-users mode. */
export const accountsOn = (db: Db) => readPreferences(db).accountsEnabled && hasUsers(db);

export const isLoopbackIp = (ip: string) =>
  ip === "::1" || ip.startsWith("127.") || ip.startsWith("::ffff:127.");

/** Directly or through a reverse proxy. A forged header only makes the cookie Secure. */
export const isHttps = (req: FastifyRequest) =>
  req.protocol === "https" || req.headers["x-forwarded-proto"] === "https";

const digest = (s: string) => createHash("sha256").update(s).digest();
export const sameSecret = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

const deny = (reply: FastifyReply, status: number, code: string, message: string) =>
  reply.status(status).send({ error: { code, message } });

const SEEN_EVERY_MS = 15_000;

/**
 * The enabled user behind a device token, or null (unknown or revoked token, user or role disabled, hub
 * off). Marks the device seen, at most every 15 s.
 */
export function readDevice(db: Db, token: string, now = new Date()) {
  if (!readPreferences(db).hubEnabled) return null;
  const { devices, roles, users } = schema;
  const row = db
    .select({ id: devices.id, user: users, role: roles })
    .from(devices)
    .innerJoin(users, eq(users.id, devices.userId))
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(eq(devices.tokenHash, tokenHash(token)))
    .get();
  if (!row || !isEnabled(row)) return null;
  const stale = new Date(now.getTime() - SEEN_EVERY_MS).toISOString();
  db.update(devices)
    .set({ lastSeenAt: now.toISOString() })
    .where(
      and(eq(devices.id, row.id), or(isNull(devices.lastSeenAt), lt(devices.lastSeenAt, stale))),
    )
    .run();
  return { deviceId: row.id, user: sessionUser(row.user, row.role) };
}

/**
 * The one onRequest hook (ADR-0012). No users, or the accounts switch off: the old access guard
 * (host guard, `APP_PASSWORD`).
 * Users: a session (or a device token, ADR-0014) for everything but the public routes, then the
 * permission table. The host guard stays
 * on for loopback binds, so a DNS-rebinding page can't reach setup from the server's own browser.
 * `allowedHosts` (`APP_ALLOWED_HOSTS`) lists the public names a reverse proxy forwards; both guards accept them.
 */
export function authGuard(
  db: Db,
  access?: { host: string; password?: string; allowedHosts?: string[] },
) {
  const legacy = access && accessGuard(access);
  const hostOnly =
    access &&
    isLoopback(access.host) &&
    accessGuard({ host: access.host, allowedHosts: access.allowedHosts });

  return async (req: FastifyRequest, reply: FastifyReply) => {
    if (!accountsOn(db)) {
      // No user yet (6.3.0 Step 1b): the first-run screen opens from any address. Setup itself
      // still needs the token there (`firstRun`), so a DNS-rebinding page gets nowhere; every other
      // call says to create the first admin. APP_PASSWORD keeps guarding everything.
      if (access && !access.password && !hasUsers(db)) {
        const path = req.url.split("?")[0] ?? "";
        if (FIRST_RUN.includes(path) || path.startsWith("/api/auth/setup/")) return;
        return legacy?.(req, reply, "setup_required");
      }
      return legacy?.(req, reply);
    }
    const blocked = hostOnly && (await hostOnly(req, reply));
    if (blocked) return blocked;
    if (isPublic(req.url, req.method)) return;

    const bearer = /^Bearer (\S+)$/.exec(req.headers.authorization ?? "")?.[1];
    if (bearer) {
      // Not a 401: the connector would take that as a revoke and drop its token.
      if (!readPreferences(db).hubEnabled) return deny(reply, 404, "hub_off", "The hub is off");
      const device = readDevice(db, bearer);
      if (!device) return deny(reply, 401, "unauthorized", "Device not paired");
      req.user = device.user;
      req.deviceId = device.deviceId;
    } else {
      const token = readCookie(req.headers.cookie, SESSION_COOKIE);
      const session = token ? readSession(db, token) : null;
      if (!token || !session) return deny(reply, 401, "unauthorized", "Login required");
      if (session.refreshed)
        reply.header("set-cookie", sessionCookie(token, session.expiresAt, isHttps(req)));
      req.user = session.user;
    }
    req.log = req.log.child({ actor: req.user.id });
    // Any user's device holds its event stream and reports on its own roots; the hub routes need
    // hub.manage otherwise.
    const path = req.url.split("?")[0] ?? "";
    const own = req.deviceId && (path === "/api/hub/events" || path.startsWith("/api/hub/device/"));
    if (!own && !can(req.user.rights, req.url, req.method))
      return deny(reply, 403, "forbidden", "Not allowed for your role");
    // One project's routes (projects, files, slicing): hidden is a 404, download-only refuses writes.
    const projectId = PROJECT_PATH.exec(path)?.[1];
    if (projectId) {
      const access = projectAccessOf(db, req.user, projectId);
      if (access === "none") return deny(reply, 404, "not_found", "Project not found");
      if (access === "read" && !READS.includes(req.method))
        return deny(reply, 403, "forbidden", "This project is download-only for you");
    }
  };
}

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;

/** 5 failed logins per email + IP lock that pair for 15 minutes. In memory: a restart clears it. */
export function loginLimiter(now = Date.now) {
  const fails = new Map<string, { n: number; at: number }>();
  const live = (k: string) => {
    const e = fails.get(k);
    return e && now() - e.at < LOCK_MS ? e : undefined;
  };
  return {
    locked: (k: string) => (live(k)?.n ?? 0) >= MAX_FAILS,
    fail(k: string) {
      // ponytail: sweeps only when big; a timer if memory ever matters.
      if (fails.size > 10_000)
        for (const [key, e] of fails) if (now() - e.at >= LOCK_MS) fails.delete(key);
      fails.set(k, { n: (live(k)?.n ?? 0) + 1, at: now() });
    },
    clear: (k: string) => fails.delete(k),
  };
}
