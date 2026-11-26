import { randomBytes } from "node:crypto";
import { posix, win32 } from "node:path";
import {
  apiErrorSchema,
  compareVersions,
  connectorInfoSchema,
  connectorInstallSchema,
  connectorSettingsPatchSchema,
  connectorSettingsResultSchema,
  connectorSettingsSchema,
  connectorUpdateFailureSchema,
  deviceCanSlice,
  deviceHeldActionSchema,
  deviceLibraryUpdateSchema,
  devicePathIn,
  devicePathMoved,
  deviceSchema,
  deviceSystemSchema,
  deviceUpdateSchema,
  deviceUserChangeSchema,
  deviceUserCheckSchema,
  deviceUserPreviewSchema,
  deviceUserResultSchema,
  deviceUserSetSchema,
  emptyPresetLibrary,
  fsListResponseSchema,
  HUB_HEARTBEAT_MS,
  type HubEvent,
  type HubVersionsUsage,
  hasLevel,
  hubAddressSchema,
  hubVersionsUsageSchema,
  type IntegrationAdapter,
  isHeadless,
  type PairingCodeKind,
  pairingCodeCreateSchema,
  pairingCodeSchema,
  pairResultSchema,
  pairSchema,
  pendingPairingCodeSchema,
  pickCreateSchema,
  pickSchema,
  pickUpdateSchema,
  presetSwitches,
  ROOT_HUB,
  replaceCodeCreateSchema,
  type SharedFolder,
  sharedFolderCheckSchema,
  sharedFolderMoveSchema,
  sharedFolderPathSchema,
  sharedFolderSchema,
  workerConfigSchema,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { and, asc, count, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError } from "../errors.ts";
import { deviceLibraries, presetLibrary } from "../integrations/capabilities.ts";
import { catalogSource } from "../integrations/catalogSource.ts";
import type { DeviceCatalog } from "../integrations/deviceCatalog.ts";
import { bridgeable, reachSwitch } from "../integrations/sourceBridge.ts";
import { loginLimiter, machineGuard } from "../lib/auth.ts";
import type { HubChannel } from "../lib/hubChannel.ts";
import { deviceError, setPresetLibrary } from "../lib/machine.ts";
import { readPreferences } from "../lib/preferences.ts";
import { isEnabled, tokenHash } from "../lib/session.ts";
import { ensurePick, picksOf } from "../projects/picks.ts";
import { VERSION } from "../updates/updates.ts";

const {
  devicePicks,
  devices,
  hubEvents,
  integrations,
  pairingCodes,
  projects,
  roles,
  roots,
  users,
} = schema;
const params = z.object({ id: z.uuid() });
const errors = { 404: apiErrorSchema, 409: apiErrorSchema };

/** A desktop's code is typed at once; a NAS, server or container takes longer to set up (ADR-0024). */
const CODE_TTL_MS: Record<PairingCodeKind, number> = {
  desktop: 10 * 60_000,
  headless: 24 * 60 * 60_000,
};
// 32 symbols, no 0/O or 1/I; 256 % 32 = 0, so a byte maps without bias. 8 symbols = 40 bits.
const SYMBOLS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => {
  const s = [...randomBytes(8)].map((b) => SYMBOLS[b % 32]).join("");
  return `${s.slice(0, 4)}-${s.slice(4)}`;
};
/** Typed codes: any case, with or without the dash. */
const codeHash = (code: string) => tokenHash(code.toUpperCase().replace(/[^A-Z0-9]/g, ""));
/** A connector only ever moves up to its hub's version. */
const behindHub = (version: string) => {
  try {
    return compareVersions(version, VERSION) < 0;
  } catch {
    return false; // not a version: leave it alone
  }
};

/** No catalog work (a hub without one wired, in tests). */
const noCatalog = {
  connected: async () => ({ libraries: {} }),
  connectedInstall: async () => ({}),
  confirmInstall: async () => {},
  tell: async () => {},
};

/**
 * Hub management and pairing (ADR-0014). hub.manage (lib/auth.ts), except `POST /pair`, which is
 * public: the connector has only the code; `GET /events` and `/device/user`, which any paired
 * device may use; and the machine page's routes, which its own user may use too (ADR-0021,
 * `machineGuard`). With the hub off, none of it exists.
 */
export const hubRoutes =
  (
    db: Db,
    channel: HubChannel,
    /** A device opened its stream: its version may open or clear the outdated alert. */
    onConnect: () => void = () => {},
    /** Disk used by the kept file versions. */
    versionsUsage: () => HubVersionsUsage = () => ({ files: 0, bytes: 0 }),
    /** Catalog source and Receive catalog (ADR-0020, ADR-0021): connect headers and switches. */
    catalogs: Pick<
      DeviceCatalog,
      "connected" | "connectedInstall" | "confirmInstall" | "tell"
    > = noCatalog,
    adapters: IntegrationAdapter[] = [],
    /** Use slicer as server worker off: its worker integrations (and their slicers) go. */
    dropWorkers: (deviceId: string) => Promise<void> = async () => {},
    /** A Reach switch changed (and paused its sources): the connector fetches them again. */
    sourcesChanged: (deviceId: string) => void = () => {},
    /**
     * The address a connector that reached the hub at `used` should move to (`connectorAddress`,
     * 6.3.0 Step 7b), sent as `X-Hub-Address`; none without network settings (tests).
     */
    addressFor: (used: string | undefined) => string | undefined = () => undefined,
  ): FastifyPluginAsyncZod =>
  async (app) => {
    app.addHook("onRequest", async () => {
      if (!readPreferences(db).hubEnabled) throw new HttpError(404, "hub_off", "The hub is off");
    });

    app.get("/versions", { schema: { response: { 200: hubVersionsUsageSchema } } }, async () =>
      versionsUsage(),
    );

    /** A machine's worker rows, with their libraries: a managed one isn't in its slicer list. */
    const workerRows = (deviceId: string) =>
      db
        .select()
        .from(integrations)
        .all()
        .flatMap((row) => {
          const a = adapters.find((x) => x.id === row.adapterId);
          return a?.kind === "worker" &&
            workerConfigSchema.safeParse(row.config).data?.deviceId === deviceId
            ? [{ row, library: presetLibrary(a) }]
            : [];
        });
    /**
     * The machine's install is the library's hub's slicer (ADR-0022), so its catalog source;
     * `picked`: by an admin, not the default.
     */
    const hubSlicerOn = (deviceId: string, library: string) => {
      const source = catalogSource(db, adapters, library);
      return source && "deviceId" in source && source.deviceId === deviceId ? source : null;
    };
    const isHubSlicer = (deviceId: string, library: string) => !!hubSlicerOn(deviceId, library);

    // ponytail: unpaginated, a hub has a handful of devices. Without hub.manage, only the caller's.
    app.get("/devices", { schema: { response: { 200: z.array(deviceSchema) } } }, async (req) =>
      db
        .select({
          id: devices.id,
          name: devices.name,
          userId: devices.userId,
          userName: users.displayName,
          os: devices.os,
          connectorVersion: devices.connectorVersion,
          install: devices.install,
          hubUrl: devices.hubUrl,
          updateFailed: devices.updateFailed,
          sync: devices.syncState,
          slicers: devices.slicers,
          sliceWorker: devices.sliceWorker,
          useAsWorker: devices.useAsWorker,
          reachPrinters: devices.reachPrinters,
          reachSpoolLibraries: devices.reachSpoolLibraries,
          receiveCatalog: devices.receiveCatalog,
          shareCatalog: devices.shareCatalog,
          presets: devices.presetLibraries,
          receiveProjects: devices.receiveProjects,
          shareProjects: devices.shareProjects,
          sharedFolders: devices.sharedFolders,
          lastSeenAt: devices.lastSeenAt,
          createdAt: devices.createdAt,
        })
        .from(devices)
        .innerJoin(users, eq(users.id, devices.userId))
        .where(
          !req.user || req.user.rights.admin || req.user.rights.permissions["hub.manage"]
            ? undefined
            : eq(devices.userId, req.user.id),
        )
        .orderBy(asc(devices.name))
        .all()
        .map((d) => {
          const outdated = !!d.connectorVersion && d.connectorVersion !== VERSION;
          const libs = new Set([
            ...deviceLibraries(adapters, d.slicers),
            ...Object.keys(d.presets),
            ...workerRows(d.id).map((w) => w.library),
          ]);
          return {
            ...d,
            libraries: Object.fromEntries(
              [...libs].map((lib) => [lib, { hubSlicer: isHubSlicer(d.id, lib) }]),
            ),
            online: channel.online(d.id),
            port: channel.port(d.id),
            outdated,
            updateFailed: outdated ? d.updateFailed : null,
            picks: picksOf(db, d.id),
          };
        }),
    );

    // Update now: the connector downloads the hub's version at once, even one that rolled back.
    app.post(
      "/devices/:id/update",
      { schema: { params, response: { 204: z.null(), ...errors } } },
      async (req, reply) => {
        const row = db.select().from(devices).where(eq(devices.id, req.params.id)).get();
        if (!row) throw new HttpError(404, "not_found", "Device not found");
        if (!channel.online(req.params.id))
          throw new HttpError(409, "device_offline", "The device is offline");
        channel.publish(req.params.id, { type: "connector.update" });
        return reply.status(204).send(null);
      },
    );

    // The machine page's connector settings: live requests (409 offline, 504 no answer), never
    // queued for a reconnect. ENOTSUP: a connector older than this request (`deviceError`).
    const settingsErrors = { ...errors, 502: apiErrorSchema, 504: apiErrorSchema };

    app.get(
      "/devices/:id/settings",
      { schema: { params, response: { 200: connectorSettingsSchema, ...settingsErrors } } },
      async (req) => {
        machineGuard(db, req.user, req.params.id);
        return channel.ask(
          req.params.id,
          (requestId) => ({ type: "connector.settings.get", requestId }),
          connectorSettingsSchema,
          { error: deviceError },
        );
      },
    );

    app.put(
      "/devices/:id/settings",
      {
        schema: {
          params,
          body: connectorSettingsPatchSchema,
          response: { 200: connectorSettingsResultSchema, ...settingsErrors },
        },
      },
      async (req) => {
        const { port, autostart } = req.body;
        machineGuard(db, req.user, req.params.id);
        if (port !== undefined || autostart !== undefined)
          machineGuard(db, req.user, req.params.id, "connection");
        return channel.ask(
          req.params.id,
          (requestId) => ({ type: "connector.settings.set", requestId, ...req.body }),
          connectorSettingsResultSchema,
          { error: deviceError },
        );
      },
    );

    // The machine page's System section: the last report it sent while online (`PUT /device/system`).
    app.get(
      "/devices/:id/system",
      { schema: { params, response: { 200: deviceSystemSchema, ...errors } } },
      async (req) => {
        machineGuard(db, req.user, req.params.id);
        return channel.system(req.params.id);
      },
    );

    // Restart and Stop: answered first, then the connector exits (Stop: until login or by hand).
    for (const action of ["restart", "stop"] as const)
      app.post(
        `/devices/:id/${action}`,
        { schema: { params, response: { 204: z.null(), ...settingsErrors } } },
        async (req, reply) => {
          machineGuard(db, req.user, req.params.id, "connection");
          await channel.ask(
            req.params.id,
            (requestId) => ({ type: `connector.${action}`, requestId }),
            z.null(),
            { error: deviceError },
          );
          return reply.status(204).send(null);
        },
      );

    // A missing sync folder's held deletes (6.3.0 Step 2): the same choice as on the connector's own
    // page, so a machine with no screen can answer it. Live: the device must be online.
    app.post(
      "/devices/:id/sync/held",
      {
        schema: {
          params,
          body: deviceHeldActionSchema,
          response: { 204: z.null(), ...settingsErrors },
        },
      },
      async (req, reply) => {
        const { rootId, action } = req.body;
        machineGuard(db, req.user, req.params.id, "projects");
        await channel.ask(
          req.params.id,
          (requestId) => ({ type: "sync.held", requestId, rootId, action }),
          z.null(),
          { error: deviceError },
        );
        req.log.info({ deviceId: req.params.id, rootId }, `held deletes: ${action}`);
        return reply.status(204).send(null);
      },
    );

    /**
     * The enabled sources that go through a machine and need one of these switches (a printer:
     * Reach printers, a spool library: Reach spool libraries).
     */
    const sourcesOn = (deviceId: string, switches: ("reachPrinters" | "reachSpoolLibraries")[]) =>
      db
        .select({
          id: integrations.id,
          adapterId: integrations.adapterId,
          config: integrations.config,
          enabled: integrations.enabled,
        })
        .from(integrations)
        .where(eq(integrations.deviceId, deviceId))
        .all()
        .filter((i) => {
          const a = adapters.find((x) => x.id === i.adapterId);
          return !!a && bridgeable(a) && switches.includes(reachSwitch(a));
        });
    const sourcesPaused = (
      deviceId: string,
      switches: ("reachPrinters" | "reachSpoolLibraries")[],
    ) => sourcesOn(deviceId, switches).filter((i) => i.enabled);

    // Receive on or off makes the connector sync again from scratch (`roots.changed`).
    // Share goes to it first while it's online (ENOTSUP: too old, nothing saved); offline, it
    // reads it when it connects (`X-Share-Projects`).
    app.patch(
      "/devices/:id",
      {
        schema: {
          params,
          body: deviceUpdateSchema,
          response: { 204: z.null(), ...settingsErrors },
        },
      },
      async (req, reply) => {
        const {
          name,
          receiveProjects,
          shareProjects,
          useAsWorker,
          receiveCatalog,
          shareCatalog,
          reachPrinters,
          reachSpoolLibraries,
        } = req.body;
        const row = machineGuard(db, req.user, req.params.id);
        if (
          name !== undefined ||
          useAsWorker !== undefined ||
          reachPrinters !== undefined ||
          reachSpoolLibraries !== undefined
        )
          machineGuard(db, req.user, row.id, "manage");
        if (receiveProjects !== undefined || shareProjects !== undefined)
          machineGuard(db, req.user, row.id, "projects");
        if (receiveCatalog !== undefined || shareCatalog !== undefined)
          machineGuard(db, req.user, row.id, "catalog");
        if (useAsWorker && !deviceCanSlice(row.os))
          throw new HttpError(
            409,
            "slicing_unsupported",
            "This machine can't slice: Bambu Studio and OrcaSlicer have no build for Linux on ARM",
          );
        // First, so a removal that fails (a sync running) leaves the switch on.
        if (useAsWorker === false) await dropWorkers(row.id);
        if (
          shareProjects !== undefined &&
          shareProjects !== row.shareProjects &&
          channel.online(row.id)
        )
          await channel.ask(
            row.id,
            (requestId) => ({ type: "projects.share", requestId, on: shareProjects }),
            z.null(),
            { error: deviceError },
          );
        // A Reach switch off pauses what goes through the machine; the sources keep it, so a hub on a
        // VPS never starts reaching a LAN address by itself when the switch comes back on.
        const off = [
          reachPrinters === false && row.reachPrinters && "reachPrinters",
          reachSpoolLibraries === false && row.reachSpoolLibraries && "reachSpoolLibraries",
        ].filter((k): k is "reachPrinters" | "reachSpoolLibraries" => !!k);
        const paused = off.length ? sourcesPaused(row.id, off) : [];
        if (Object.keys(req.body).length)
          db.update(devices).set(req.body).where(eq(devices.id, row.id)).run();
        if (paused.length) {
          db.update(integrations)
            .set({ enabled: false, updatedAt: new Date().toISOString() })
            .where(
              inArray(
                integrations.id,
                paused.map((p) => p.id),
              ),
            )
            .run();
        }
        // Any Reach switch changed: the connector learns the kinds it may reach (`X-Reach`).
        if (
          (reachPrinters !== undefined && reachPrinters !== row.reachPrinters) ||
          (reachSpoolLibraries !== undefined && reachSpoolLibraries !== row.reachSpoolLibraries)
        )
          sourcesChanged(row.id);
        if (name !== undefined && name !== row.name)
          channel.publish(row.id, { type: "device.renamed", name });
        if (receiveProjects !== undefined && receiveProjects !== row.receiveProjects)
          channel.publish(row.id, { type: "roots.changed" });
        // Slicers catalog off: its slicers' lines that way go off too, as from Catalog → Sources.
        const stopReceive = receiveCatalog === false && row.receiveCatalog;
        const stopShare = shareCatalog === false && row.shareCatalog;
        if (stopReceive || stopShare) {
          for (const [library, old] of Object.entries(row.presetLibraries)) {
            // Fresh each time: it saves every library from the row it's given.
            const now = db.select().from(devices).where(eq(devices.id, row.id)).get() ?? row;
            await setPresetLibrary(db, channel, now, library, {
              ...old,
              system: stopReceive ? { ...old.system, receive: false } : old.system,
              user: {
                ...old.user,
                ...(stopReceive && { receive: false }),
                ...(stopShare && { share: false }),
              },
            });
          }
          if (stopReceive) void catalogs.tell().catch(() => {});
        }
        return reply.status(204).send(null);
      },
    );

    /**
     * A machine's shared folders (ADR-0021), from Projects settings → Sources: its user with
     * machine.projects and projects write, or hub.manage. Each change is saved, queued for the
     * connector (`folders.set`) and logged with its actor; the answer is the new list.
     */
    const foldersSchema = {
      params,
      response: { 200: z.array(sharedFolderSchema), ...errors, 400: apiErrorSchema },
    };
    const foldersOf = (req: FastifyRequest, id: string) => {
      const row = machineGuard(db, req.user, id, "projects");
      if (!row.sharedFolders)
        throw new HttpError(
          409,
          "device_outdated",
          "Its connector hasn't sent its shared folders yet: update it",
        );
      return { row, list: row.sharedFolders };
    };
    const saveFolders = (
      req: FastifyRequest,
      deviceId: string,
      list: SharedFolder[],
      message: string,
      path: string,
    ) => {
      db.update(devices).set({ sharedFolders: list }).where(eq(devices.id, deviceId)).run();
      channel.publish(deviceId, { type: "folders.set", folders: list });
      req.log.info({ deviceId, path }, message);
      return list;
    };
    const listed = (list: SharedFolder[], path: string) => {
      if (!list.some((f) => f.path === path))
        throw new HttpError(404, "not_found", "Not a shared folder of this machine");
    };

    // A folder inside a shared one is shared already; folders inside a new one become part of it.
    app.post(
      "/devices/:id/folders",
      { schema: { ...foldersSchema, body: sharedFolderPathSchema } },
      async (req) => {
        const { row, list } = foldersOf(req, req.params.id);
        const { path } = req.body;
        if (!win32.isAbsolute(path) && !posix.isAbsolute(path))
          throw new HttpError(400, "validation_error", "Path must be absolute");
        if (list.some((f) => devicePathIn(f.path, path)))
          throw new HttpError(409, "folder_covered", "This folder is shared already");
        const next = [...list.filter((f) => !devicePathIn(path, f.path)), { path, paused: false }];
        return saveFolders(req, row.id, next, "shared folder added", path);
      },
    );
    app.patch(
      "/devices/:id/folders",
      { schema: { ...foldersSchema, body: sharedFolderSchema } },
      async (req) => {
        const { row, list } = foldersOf(req, req.params.id);
        const { path, paused } = req.body;
        listed(list, path);
        const next = list.map((f) => (f.path === path ? { path, paused } : f));
        return saveFolders(
          req,
          row.id,
          next,
          paused ? "shared folder paused" : "shared folder resumed",
          path,
        );
      },
    );
    // Its project folders stay, "unshared", until it's shared again.
    app.delete(
      "/devices/:id/folders",
      { schema: { ...foldersSchema, body: sharedFolderPathSchema } },
      async (req) => {
        const { row, list } = foldersOf(req, req.params.id);
        const { path } = req.body;
        listed(list, path);
        const next = list.filter((f) => f.path !== path);
        return saveFolders(req, row.id, next, "shared folder removed", path);
      },
    );

    /** The folder is on the device now (it lists it); offline or no answer stays an error. */
    const folderThere = (deviceId: string, path: string) =>
      channel
        .ask(deviceId, (requestId) => ({ type: "fs.list", requestId, path }), fsListResponseSchema)
        .then(
          () => true,
          (e) => {
            if (e instanceof HttpError && e.statusCode < 500 && e.code !== "device_offline")
              return false;
            throw e;
          },
        );

    // Which shared folders the machine has (6.3.0 Step 7d): a new computer may keep them elsewhere.
    app.get(
      "/devices/:id/folders/check",
      {
        schema: {
          params,
          response: { 200: z.array(sharedFolderCheckSchema), ...settingsErrors },
        },
      },
      async (req) => {
        const row = machineGuard(db, req.user, req.params.id);
        const list = row.sharedFolders ?? [];
        const found = await Promise.all(list.map((f) => folderThere(row.id, f.path)));
        return list.map((f, i) => ({ ...f, found: found[i] ?? false }));
      },
    );

    // Change path: the folder is at `to` on this machine now. Its roots move with it, and their
    // projects match again by their place inside (6.3.0 Step 7d).
    app.post(
      "/devices/:id/folders/move",
      {
        schema: {
          ...foldersSchema,
          body: sharedFolderMoveSchema,
          response: { ...foldersSchema.response, ...settingsErrors },
        },
      },
      async (req) => {
        const { row, list } = foldersOf(req, req.params.id);
        const { from, to } = req.body;
        listed(list, from);
        if (!win32.isAbsolute(to) && !posix.isAbsolute(to))
          throw new HttpError(400, "validation_error", "Path must be absolute");
        const others = list.filter((f) => f.path !== from);
        if (others.some((f) => devicePathIn(f.path, to) || devicePathIn(to, f.path)))
          throw new HttpError(409, "folder_covered", "Another shared folder holds this one");
        if (!(await folderThere(row.id, to)))
          throw new HttpError(400, "invalid_folder", "Folder not found");
        const next = list.map((f) => (f.path === from ? { ...f, path: to } : f));
        const moved = db.transaction((tx) => {
          const inside = tx
            .select({ id: roots.id, path: roots.path })
            .from(roots)
            .where(eq(roots.location, row.id))
            .all()
            .filter((r) => devicePathIn(from, r.path));
          for (const r of inside)
            tx.update(roots)
              .set({ path: devicePathMoved(from, to, r.path) })
              .where(eq(roots.id, r.id))
              .run();
          return inside.length;
        });
        const saved = saveFolders(req, row.id, next, `shared folder moved from ${from}`, to);
        // After `folders.set`: it checks its roots against the new list.
        channel.publish(row.id, { type: "roots.changed" });
        req.log.info({ deviceId: row.id, roots: moved }, "roots moved with their shared folder");
        return saved;
      },
    );

    // A machine's switches for one slicer library (ADR-0022), set on Catalog settings → Sources.
    app.patch(
      "/devices/:id/slicers/:library",
      {
        schema: {
          params: params.extend({ library: z.string().max(100) }),
          body: deviceLibraryUpdateSchema,
          response: { 204: z.null(), ...settingsErrors },
        },
      },
      async (req, reply) => {
        const { library } = req.params;
        const { system, user } = req.body;
        const row = machineGuard(db, req.user, req.params.id);
        if (!adapters.some((a) => (a.desktop || a.library) && presetLibrary(a) === library))
          throw new HttpError(404, "not_found", "No such slicer");
        if (system || user) machineGuard(db, req.user, row.id, "catalog");
        // The hub's slicer's own folder is the catalog: it receives none.
        if (system?.receive && hubSlicerOn(row.id, library))
          throw new HttpError(409, "hub_slicer", "It is this slicer's hub's slicer");
        if (!system && !user) return reply.status(204).send(null);
        const old = row.presetLibraries[library] ?? emptyPresetLibrary();
        // A connector that can't write the catalog says so first, and nothing is saved.
        if (system?.receive && !old.system.receive) await catalogs.confirmInstall(row.id);
        await setPresetLibrary(db, channel, row, library, {
          ...old,
          system: { ...old.system, ...system },
          user: { ...old.user, ...user },
        });
        if (system) void catalogs.tell().catch(() => {});
        return reply.status(204).send(null);
      },
    );

    /**
     * A machine's picks (ADR-0021), from Projects settings → Sources: hub.manage or projects manage,
     * on a machine the caller can see. Each change makes the connector sync again from scratch
     * (`roots.changed`): files a pick no longer covers leave the machine, never the hub. The answer
     * is the machine's picks.
     */
    const picksSchema = {
      response: { 200: z.array(pickSchema), ...errors, 400: apiErrorSchema },
    };
    const pickParams = params.extend({ pickId: z.uuid() });
    const pickGuard = (req: FastifyRequest, deviceId: string) => {
      const row = machineGuard(db, req.user, deviceId);
      const rights = req.user?.rights;
      if (
        rights &&
        !rights.admin &&
        !rights.permissions["hub.manage"] &&
        !hasLevel(rights.permissions, "projects", "manage")
      )
        throw new HttpError(403, "forbidden", "Not allowed for your role");
      return row;
    };
    const pickOf = (deviceId: string, pickId: string) => {
      const pick = db
        .select()
        .from(devicePicks)
        .where(and(eq(devicePicks.id, pickId), eq(devicePicks.deviceId, deviceId)))
        .get();
      if (!pick) throw new HttpError(404, "not_found", "Not a pick of this machine");
      return pick;
    };
    const savedPick = (req: FastifyRequest, deviceId: string, message: string, path: string) => {
      channel.publish(deviceId, { type: "roots.changed" });
      req.log.info({ deviceId, path }, message);
      return picksOf(db, deviceId);
    };

    app.post(
      "/devices/:id/picks",
      { schema: { ...picksSchema, params, body: pickCreateSchema } },
      async (req) => {
        const row = pickGuard(req, req.params.id);
        const { rootId, path, level } = req.body;
        const root = db.select().from(roots).where(eq(roots.id, rootId)).get();
        if (root?.location !== ROOT_HUB)
          throw new HttpError(404, "not_found", "Not a project folder on the hub");
        const taken = db
          .select({ id: devicePicks.id })
          .from(devicePicks)
          .where(
            and(
              eq(devicePicks.deviceId, row.id),
              eq(devicePicks.rootId, rootId),
              eq(devicePicks.path, path),
            ),
          )
          .get();
        if (taken) throw new HttpError(409, "pick_exists", "This machine has this pick already");
        ensurePick(db, row.id, rootId, path, level);
        return savedPick(req, row.id, "pick added", `${root.name}/${path}`);
      },
    );
    app.patch(
      "/devices/:id/picks/:pickId",
      { schema: { ...picksSchema, params: pickParams, body: pickUpdateSchema } },
      async (req) => {
        const row = pickGuard(req, req.params.id);
        const pick = pickOf(row.id, req.params.pickId);
        const { paused, level } = req.body;
        if (paused !== undefined || level)
          db.update(devicePicks).set({ paused, level }).where(eq(devicePicks.id, pick.id)).run();
        const message =
          paused === undefined ? `pick at ${level}` : paused ? "pick paused" : "pick resumed";
        return savedPick(req, row.id, message, pick.path);
      },
    );
    app.delete(
      "/devices/:id/picks/:pickId",
      { schema: { ...picksSchema, params: pickParams } },
      async (req) => {
        const row = pickGuard(req, req.params.id);
        const pick = pickOf(row.id, req.params.pickId);
        db.delete(devicePicks).where(eq(devicePicks.id, pick.id)).run();
        return savedPick(req, row.id, "pick removed", pick.path);
      },
    );

    // Revoke: the token stops working at once, and its open stream ends.
    app.delete(
      "/devices/:id",
      { schema: { params, response: { 204: z.null(), ...errors } } },
      async (req, reply) => {
        const gone = db.delete(devices).where(eq(devices.id, req.params.id)).run().changes;
        if (!gone) throw new HttpError(404, "not_found", "Device not found");
        channel.end(req.params.id);
        req.log.info({ deviceId: req.params.id }, "device revoked");
        return reply.status(204).send(null);
      },
    );

    app.addHook("preClose", async () => channel.end());

    /**
     * Hub → device commands (ADR-0014), device tokens only. `Last-Event-ID` acks (deletes) the
     * device's events up to it; the rest are replayed, then live ones follow. A `: hb` comment every
     * 15 s keeps the device online and proxies from closing a quiet stream.
     */
    app.get("/events", async (req, reply) => {
      const deviceId = req.deviceId;
      if (!deviceId) throw new HttpError(403, "forbidden", "Only a paired device can open this");
      let system: unknown;
      try {
        system = JSON.parse(String(req.headers["x-connector-system"]));
      } catch {}
      const info = connectorInfoSchema.safeParse({
        connectorVersion: req.headers["x-connector-version"],
        os: req.headers["x-connector-os"],
        // An unknown kind (a newer connector) is left out, not the version with it.
        install: connectorInstallSchema.safeParse(req.headers["x-connector-install"]).data,
        system,
      });
      // The connector tried to update to the hub's version before opening this: a failure says why
      // it didn't, none clears the last one.
      let failed: unknown = null;
      try {
        failed = JSON.parse(String(req.headers["x-connector-update"] ?? "null"));
      } catch {}
      const update = connectorUpdateFailureSchema.safeParse(failed);
      // The address it reached the hub at (6.3.0 Step 7b): shown on its machine page.
      const used = hubAddressSchema.safeParse(req.headers["x-connector-hub"]).data;
      const seen = info.success ? info.data.connectorVersion : undefined;
      const known = db
        .select({ outdated: devices.outdatedSince })
        .from(devices)
        .where(eq(devices.id, deviceId))
        .get()?.outdated;
      // The first time on another version than this hub's. Kept over reconnects and hub restarts:
      // the alert's grace period counts from it, and the connector is asked to update only once.
      const firstOutdated = !!seen && seen !== VERSION && known?.hubVersion !== VERSION;
      const now = new Date().toISOString();
      db.update(devices)
        .set({
          ...(info.success && info.data),
          updateFailed: update.success ? update.data : null,
          ...(used && { hubUrl: used }),
          ...(seen === VERSION && { outdatedSince: null }),
          ...(firstOutdated && { outdatedSince: { hubVersion: VERSION, since: now } }),
          lastSeenAt: now,
        })
        .where(eq(devices.id, deviceId))
        .run();
      onConnect();
      const cursor = Number(req.headers["last-event-id"]);
      const mine = eq(hubEvents.deviceId, deviceId);

      const switches = db
        .select({
          worker: devices.sliceWorker,
          presets: devices.presetLibraries,
          share: devices.shareProjects,
        })
        .from(devices)
        .where(eq(devices.id, deviceId))
        .get();
      const presets = presetSwitches(switches?.presets ?? {});
      const any = (k: "send" | "install") => Object.values(presets).some((s) => s[k]);
      const owner = db
        .select({ name: users.displayName })
        .from(devices)
        .innerJoin(users, eq(users.id, devices.userId))
        .where(eq(devices.id, deviceId))
        .get();
      const { libraries: sources, dirs } = await catalogs.connected(deviceId);
      const moveTo = addressFor(used);
      const installs = await catalogs.connectedInstall(deviceId);
      reply.hijack();
      const res = reply.raw;
      res.writeHead(200, {
        "content-type": "text/event-stream",
        // The user this device acts as, for the connector's status page (percent-encoded: headers are latin-1).
        ...(owner && { "x-device-user": encodeURIComponent(owner.name) }),
        "cache-control": "no-cache",
        "x-accel-buffering": "no",
        // On every connect, so a connector that missed `device.worker` (an older one) knows it.
        "x-slice-worker": switches?.worker ? "1" : "0",
        // Per slicer library (ADR-0020). A connector before 5.4.0 Step 21's reads only the two
        // below, any library on; the device routes keep it to the libraries that are.
        "x-preset-libraries": JSON.stringify(presets),
        "x-share-presets": any("send") ? "1" : "0",
        "x-install-presets": any("install") ? "1" : "0",
        // The libraries it is the catalog source of (ADR-0020), with the hub copy's fingerprint.
        "x-catalog-sources": JSON.stringify(sources),
        // Where a managed install keeps that `system/` (5.5.0 Step 11c).
        "x-catalog-dirs": JSON.stringify(dirs ?? {}),
        // The libraries it receives the catalog of (ADR-0021), with the hub copy's fingerprint.
        "x-catalog-install": JSON.stringify(installs),
        // Share to the hub (ADR-0021); a connector before 5.5.0 shares its folders anyway.
        "x-share-projects": switches?.share === false ? "0" : "1",
        // Where to reach the hub from now on (6.3.0 Step 7b): it tries that first next time.
        ...(moveTo && { "x-hub-address": moveTo }),
        // Once the hub ends a stream (revoke, shutdown) the socket goes too, instead of idling in
        // keep-alive, which held up the server's close.
        connection: "close",
      });
      res.write(": open\n\n");
      // Synchronous from here to the registration (better-sqlite3), so no event falls in between.
      if (Number.isSafeInteger(cursor) && cursor > 0) {
        db.delete(hubEvents)
          .where(and(mine, lte(hubEvents.seq, cursor)))
          .run();
        // A database restored from a backup (or a hub moved with one) can be behind the device's
        // cursor: its next events would come with ids the connector takes as seen. Move past it.
        db.run(
          sql`UPDATE sqlite_sequence SET seq = ${cursor} WHERE name = 'hub_events' AND seq < ${cursor}`,
        );
        db.run(
          sql`INSERT INTO sqlite_sequence (name, seq) SELECT 'hub_events', ${cursor} WHERE NOT EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = 'hub_events')`,
        );
      }
      for (const e of db.select().from(hubEvents).where(mine).orderBy(asc(hubEvents.seq)).all())
        res.write(channel.frame(e.seq, e.data as HubEvent));

      const port = z.coerce
        .number()
        .int()
        .min(1)
        .max(65535)
        .safeParse(req.headers["x-connector-port"]);
      const detach = channel.attach(deviceId, {
        write: (f: string) => res.write(f),
        end: () => res.end(),
        port: port.success ? port.data : null,
        sourceAdapters: String(req.headers["x-source-adapters"] ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 50),
      });
      // Not after a rollback: this event retries even a version that failed to start.
      if (firstOutdated && behindHub(seen) && !(update.data?.reason === "rollback"))
        channel.publish(deviceId, { type: "connector.update" });
      let userName = owner?.name;
      const beat = setInterval(() => {
        const live = db
          .select({ disabled: users.disabled, name: users.displayName })
          .from(devices)
          .innerJoin(users, eq(users.id, devices.userId))
          .where(eq(devices.id, deviceId))
          .get();
        if (!live || live.disabled || !readPreferences(db).hubEnabled) return res.end();
        db.update(devices)
          .set({ lastSeenAt: new Date().toISOString() })
          .where(eq(devices.id, deviceId))
          .run();
        // Here, not in every route that can rename a user or change a device's.
        if (live.name !== userName) {
          userName = live.name;
          res.write(channel.frame(null, { type: "device.user", name: live.name }));
        }
        res.write(": hb\n\n");
      }, HUB_HEARTBEAT_MS);
      res.on("close", () => {
        clearInterval(beat);
        detach();
      });
    });

    const dropExpired = () =>
      db.delete(pairingCodes).where(lte(pairingCodes.expiresAt, new Date().toISOString())).run();
    /**
     * A code for `userId`: to pair a new device, or with `deviceId` to change that device's user, or
     * with `replaces` too to pair a new computer in its place.
     */
    const makeCode = (
      userId: string,
      deviceId: string | null = null,
      kind: PairingCodeKind = "desktop",
      replaces = false,
    ) => {
      const user = db.select().from(users).where(eq(users.id, userId)).get();
      if (!user) throw new HttpError(404, "not_found", "User not found");
      if (user.disabled) throw new HttpError(409, "user_disabled", "The user is disabled");
      dropExpired();
      const code = newCode();
      const expiresAt = new Date(Date.now() + CODE_TTL_MS[kind]).toISOString();
      const { id } = db
        .insert(pairingCodes)
        .values({ codeHash: codeHash(code), userId: user.id, deviceId, kind, replaces, expiresAt })
        .returning({ id: pairingCodes.id })
        .get();
      return { id, code, kind, expiresAt };
    };

    app.post(
      "/pairing-codes",
      {
        schema: {
          body: pairingCodeCreateSchema,
          response: { 201: pairingCodeSchema, ...errors },
        },
      },
      async (req, reply) => {
        const made = makeCode(req.body.userId, null, req.body.kind);
        req.log.info({ codeId: made.id, kind: made.kind }, "pairing code created");
        return reply.status(201).send(made);
      },
    );

    // The unused pairing codes, newest first: a 24-hour one outlives the admin's visit (ADR-0024).
    // A code to change a device's user isn't listed; only its device's latest one works anyway.
    app.get(
      "/pairing-codes",
      { schema: { response: { 200: z.array(pendingPairingCodeSchema) } } },
      async () => {
        dropExpired();
        return db
          .select({
            id: pairingCodes.id,
            userId: pairingCodes.userId,
            userName: users.displayName,
            kind: pairingCodes.kind,
            createdAt: pairingCodes.createdAt,
            expiresAt: pairingCodes.expiresAt,
          })
          .from(pairingCodes)
          .innerJoin(users, eq(users.id, pairingCodes.userId))
          .where(isNull(pairingCodes.deviceId))
          .orderBy(desc(pairingCodes.createdAt))
          .all();
      },
    );

    // Withdraw: the code no longer pairs anything.
    app.delete(
      "/pairing-codes/:id",
      { schema: { params, response: { 204: z.null(), ...errors } } },
      async (req, reply) => {
        const gone = db
          .delete(pairingCodes)
          .where(and(eq(pairingCodes.id, req.params.id), isNull(pairingCodes.deviceId)))
          .run().changes;
        if (!gone) throw new HttpError(404, "not_found", "No such unused pairing code");
        req.log.info({ codeId: req.params.id }, "pairing code withdrawn");
        return reply.status(204).send(null);
      },
    );

    /** A device's codes that change its user (not one that replaces it). */
    const userCodesOf = (deviceId: string) =>
      and(eq(pairingCodes.deviceId, deviceId), eq(pairingCodes.replaces, false));

    // Replace with a new computer (6.3.0 Step 7d): the computer that pairs with this code takes the
    // device over, with its user, settings and links. Its latest code is the only one that works.
    app.post(
      "/devices/:id/replace-code",
      {
        schema: {
          params,
          body: replaceCodeCreateSchema,
          response: { 201: pairingCodeSchema, ...errors },
        },
      },
      async (req, reply) => {
        const device = db.select().from(devices).where(eq(devices.id, req.params.id)).get();
        if (!device) throw new HttpError(404, "not_found", "Device not found");
        db.delete(pairingCodes)
          .where(and(eq(pairingCodes.deviceId, device.id), eq(pairingCodes.replaces, true)))
          .run();
        const made = makeCode(device.userId, device.id, req.body.kind, true);
        req.log.info({ deviceId: device.id, kind: made.kind }, "device replace code created");
        return reply.status(201).send(made);
      },
    );

    // The connector's page has no login, so its user only changes with a code from here. Its latest
    // code is the only one that works.
    app.post(
      "/devices/:id/user-code",
      {
        schema: {
          params,
          body: pairingCodeCreateSchema,
          response: { 201: pairingCodeSchema, ...errors },
        },
      },
      async (req, reply) => {
        const { userId } = req.body;
        const device = db.select().from(devices).where(eq(devices.id, req.params.id)).get();
        if (!device) throw new HttpError(404, "not_found", "Device not found");
        if (device.userId === userId)
          throw new HttpError(409, "same_user", "The device already acts as this user");
        db.delete(pairingCodes).where(userCodesOf(device.id)).run();
        const made = makeCode(userId, device.id);
        req.log.info({ deviceId: device.id, userId }, "device user code created");
        return reply.status(201).send(made);
      },
    );

    // Same lock as logins: 5 wrong codes per IP (per device for a user change) lock it for 15 minutes.
    const limiter = loginLimiter();

    /**
     * The user a device's code changes it to, or null: wrong, used, expired or another device's (none
     * of which uses it up), or a user whose token the hub would refuse, which would end the pairing.
     */
    const codeTarget = (q: Pick<Db, "select">, code: string, deviceId: string) => {
      const found = q
        .select({ code: pairingCodes, user: users, role: roles })
        .from(pairingCodes)
        .innerJoin(users, eq(users.id, pairingCodes.userId))
        .innerJoin(roles, eq(roles.id, users.roleId))
        .where(eq(pairingCodes.codeHash, codeHash(code)))
        .get();
      const usable =
        found?.code.deviceId === deviceId &&
        !found.code.replaces &&
        Date.parse(found.code.expiresAt) > Date.now() &&
        isEnabled(found);
      return usable ? found.user : null;
    };
    /** Runs a device's code attempt under the lock; a null answer is a wrong code. */
    const attempt = <T>(req: FastifyRequest, run: (deviceId: string) => T | null) => {
      const { deviceId } = req;
      if (!deviceId) throw new HttpError(403, "forbidden", "Only a paired device can call this");
      const key = `device:${deviceId}`;
      if (limiter.locked(key))
        throw new HttpError(429, "too_many_attempts", "Too many wrong codes, try again later");
      const answer = run(deviceId);
      if (answer === null) {
        limiter.fail(key);
        throw new HttpError(400, "invalid_code", "The code is wrong, used or expired");
      }
      limiter.clear(key);
      return answer;
    };
    const inFoldersOf = (deviceId: string) =>
      inArray(
        projects.rootId,
        db.select({ id: roots.id }).from(roots).where(eq(roots.location, deviceId)),
      );
    /**
     * The device acts as `userId` from now on; with `move`, the projects in its folders go to that
     * user too. Its identity, token, roots and settings stay. Returns how many projects moved.
     */
    const setDeviceUser = (
      tx: Pick<Db, "update">,
      deviceId: string,
      userId: string,
      choice: "move" | "stay",
    ) => {
      tx.update(devices).set({ userId }).where(eq(devices.id, deviceId)).run();
      return choice === "move"
        ? tx.update(projects).set({ ownerId: userId }).where(inFoldersOf(deviceId)).run().changes
        : 0;
    };
    /** What it syncs from the hub roots goes by its user's rights; its pages show the new name. */
    const userChanged = (deviceId: string, name: string) => {
      channel.publish(deviceId, { type: "roots.changed" });
      channel.tell(deviceId, { type: "device.user", name });
    };
    const codeErrors = { 400: apiErrorSchema, 403: apiErrorSchema, 429: apiErrorSchema };

    // What the connector's page asks before it confirms: who, and how many projects it's about.
    app.post(
      "/device/user/check",
      {
        schema: {
          body: deviceUserCheckSchema,
          response: { 200: deviceUserPreviewSchema, ...codeErrors },
        },
      },
      async (req) =>
        attempt(req, (deviceId) => {
          const user = codeTarget(db, req.body.code, deviceId);
          if (!user) return null;
          const found = db.select({ n: count() }).from(projects).where(inFoldersOf(deviceId)).get();
          return {
            userName: user.displayName,
            currentUserName: req.user?.displayName ?? "",
            projects: found?.n ?? 0,
          };
        }),
    );

    // Everything else about the device stays: its identity, token, roots and settings. Hub-root
    // projects aren't in its folders, so they never move.
    app.post(
      "/device/user",
      {
        schema: {
          body: deviceUserChangeSchema,
          response: { 200: deviceUserResultSchema, ...codeErrors },
        },
      },
      async (req) => {
        const { code, projects: choice } = req.body;
        return attempt(req, (deviceId) => {
          const result = db.transaction((tx) => {
            const user = codeTarget(tx, code, deviceId);
            if (!user) return null;
            tx.delete(pairingCodes)
              .where(eq(pairingCodes.codeHash, codeHash(code)))
              .run();
            return { user, moved: setDeviceUser(tx, deviceId, user.id, choice) };
          });
          if (!result) return null;
          const { user, moved } = result;
          userChanged(deviceId, user.displayName);
          req.log.info(
            { deviceId, fromUserId: req.user?.id, toUserId: user.id, projects: choice, moved },
            "device user changed",
          );
          return { userName: user.displayName, moved };
        });
      },
    );

    // A headless connector's user, changed by an admin with no code (ADR-0024): the code proves
    // someone is at the machine, which a machine with no screen can't. Desktops keep the code.
    app.post(
      "/devices/:id/user",
      {
        schema: {
          params,
          body: deviceUserSetSchema,
          response: { 200: deviceUserResultSchema, ...errors },
        },
      },
      async (req) => {
        const { userId, projects: choice } = req.body;
        const device = db.select().from(devices).where(eq(devices.id, req.params.id)).get();
        if (!device) throw new HttpError(404, "not_found", "Device not found");
        if (!isHeadless(device.install))
          throw new HttpError(
            409,
            "device_has_screen",
            "This connector has a screen: change its user with a code on it",
          );
        if (device.userId === userId)
          throw new HttpError(409, "same_user", "The device already acts as this user");
        const found = db
          .select({ user: users, role: roles })
          .from(users)
          .innerJoin(roles, eq(roles.id, users.roleId))
          .where(eq(users.id, userId))
          .get();
        if (!found) throw new HttpError(404, "not_found", "User not found");
        // Its token would be refused, which would end the pairing.
        if (!isEnabled(found)) throw new HttpError(409, "user_disabled", "The user is disabled");
        const moved = db.transaction((tx) => {
          // A code made for it earlier would change it again.
          tx.delete(pairingCodes).where(userCodesOf(device.id)).run();
          return setDeviceUser(tx, device.id, userId, choice);
        });
        userChanged(device.id, found.user.displayName);
        req.log.info(
          {
            deviceId: device.id,
            fromUserId: device.userId,
            toUserId: userId,
            projects: choice,
            moved,
          },
          "device user changed",
        );
        return { userName: found.user.displayName, moved };
      },
    );

    /**
     * A new computer takes the device over (6.3.0 Step 7d): a new token, and what the old machine
     * reported goes. Its name, user, switches, folders, picks, roots and integrations stay. A
     * managed slicer isn't on the new machine: its version stays, to install again on its first
     * connect (`pendingSetup`). Events queued for the old machine go with it.
     */
    const takeOver = (
      tx: Pick<Db, "select" | "update" | "delete">,
      deviceId: string,
      device: Omit<z.infer<typeof pairSchema>, "code" | "name">,
      token: string,
    ) => {
      const owner = tx
        .select({ disabled: users.disabled })
        .from(devices)
        .innerJoin(users, eq(users.id, devices.userId))
        .where(eq(devices.id, deviceId))
        .get();
      if (!owner || owner.disabled) return null;
      for (const { row } of workerRows(deviceId))
        if (workerConfigSchema.safeParse(row.config).data?.source === "managed")
          tx.update(integrations)
            .set({ slicerPath: null })
            .where(eq(integrations.id, row.id))
            .run();
      tx.delete(hubEvents).where(eq(hubEvents.deviceId, deviceId)).run();
      const taken = tx
        .update(devices)
        .set({
          tokenHash: tokenHash(token),
          os: device.os ?? null,
          connectorVersion: device.connectorVersion ?? null,
          install: device.install ?? null,
          system: null,
          hubUrl: null,
          updateFailed: null,
          outdatedSince: null,
          syncState: null,
          slicers: [],
          presetInstall: null,
          catalogInstall: null,
          presetAccounts: {},
          pendingSetup: true,
          lastSeenAt: null,
        })
        .where(eq(devices.id, deviceId))
        .returning({ id: devices.id, name: devices.name })
        .get();
      return taken ? { ...taken, replaced: true } : null;
    };

    app.post(
      "/pair",
      {
        schema: {
          body: pairSchema,
          response: { 201: pairResultSchema, 401: apiErrorSchema, 429: apiErrorSchema },
        },
      },
      async (req, reply) => {
        const key = req.ip;
        if (limiter.locked(key))
          throw new HttpError(429, "too_many_attempts", "Too many wrong codes, try again later");
        const { code, ...device } = req.body;
        const token = randomBytes(32).toString("base64url");
        const hash = codeHash(code);
        const receive = readPreferences(db).hubDefaultSyncMode;
        const row = db.transaction((tx) => {
          const found = tx.select().from(pairingCodes).where(eq(pairingCodes.codeHash, hash)).get();
          // A code to change a device's user never pairs a new one, and isn't used up trying.
          if (!found || (found.deviceId && !found.replaces)) return null;
          tx.delete(pairingCodes).where(eq(pairingCodes.id, found.id)).run();
          if (Date.parse(found.expiresAt) <= Date.now()) return null;
          if (found.deviceId) return takeOver(tx, found.deviceId, device, token);
          const user = tx.select().from(users).where(eq(users.id, found.userId)).get();
          if (!user || user.disabled) return null;
          return {
            ...tx
              .insert(devices)
              .values({ ...device, userId: user.id, tokenHash: tokenHash(token) })
              .returning({ id: devices.id, name: devices.name })
              .get(),
            replaced: false,
          };
        });
        if (!row) {
          limiter.fail(key);
          throw new HttpError(401, "invalid_code", "The pairing code is wrong, used or expired");
        }
        limiter.clear(key);
        if (row.replaced) {
          // The old computer's token is gone: its stream ends, its next call is refused.
          channel.end(row.id);
          req.log.info({ deviceId: row.id }, "device replaced by a new computer");
          return reply.status(201).send({ token, deviceId: row.id, name: row.name });
        }
        // New machines receive every hub project folder, or nothing until picked (ADR-0021).
        if (receive === "all")
          for (const r of db
            .select({ id: roots.id })
            .from(roots)
            .where(eq(roots.location, ROOT_HUB))
            .all())
            ensurePick(db, row.id, r.id, "", "edit");
        req.log.info({ deviceId: row.id }, "device paired");
        return reply.status(201).send({ token, deviceId: row.id, name: row.name });
      },
    );
  };
