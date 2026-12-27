import { randomBytes, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { IntegrationAdapter, LogModule, PrinterStatus, SpoolLoad } from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { type Autostart, detectedIps, type findSlicers, loadKey } from "@3d-maker-suite/host";
// Types only: reply.sendFile below; main.ts registers the plugin when it serves the web build.
import type {} from "@fastify/static";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { Cron } from "croner";
import Fastify, {
  type FastifyError,
  type FastifyRequest,
  type FastifyServerOptions,
  LogController,
} from "fastify";
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from "fastify-type-provider-zod";
import { evaluateAlerts } from "./alerts/evaluate.ts";
import { runAutoBackup } from "./backup/backup.ts";
import { type Config, connectorAddress, linkBase } from "./config.ts";
import { HttpError } from "./errors.ts";
import { type AutoLoad, createAutoLoad } from "./integrations/autoLoad.ts";
import { createDeviceCatalog } from "./integrations/deviceCatalog.ts";
import { createFilamentCopies } from "./integrations/filamentCopy.ts";
import { createSlicerInstaller, linkLibraries } from "./integrations/managedSlicer.ts";
import { rebuildLibraries, recheckRemovals } from "./integrations/presetLibrary.ts";
import { createPrinterStatus, type PrinterStatusRunner } from "./integrations/printerStatus.ts";
import { createServerPresets } from "./integrations/serverPresets.ts";
import { createSlicerProgram } from "./integrations/slicerProgram.ts";
import { createSourceBridge } from "./integrations/sourceBridge.ts";
import { createSpoolPush, type SpoolPush } from "./integrations/spoolPush.ts";
import { createSyncer } from "./integrations/sync.ts";

declare module "fastify" {
  interface FastifyInstance {
    printerStatus: PrinterStatusRunner;
    spoolPush: SpoolPush;
    autoLoad: AutoLoad;
  }
}

import { prunePrevious, type RestoreInfo } from "./backup/backup.ts";
import { createWorkerSlicers } from "./integrations/workerSlicer.ts";
import { authGuard } from "./lib/auth.ts";
import { createHubChannel } from "./lib/hubChannel.ts";
import {
  CUSTOM_LEVELS,
  createLogSink,
  moduleOf,
  NORMAL,
  pruneIfRotating,
  success,
} from "./lib/logSink.ts";
import { readPreferences } from "./lib/preferences.ts";
import { savedPublicUrl } from "./lib/publicUrl.ts";
import { expireQuotes } from "./lib/quotes.ts";
import { requestAnswers, requestBodies, requestErrors, requestLine } from "./lib/requestLog.ts";
import { pruneSessions } from "./lib/session.ts";
import { pruneTemplateImages } from "./lib/templateImages.ts";
import { ensureBuiltInTemplates } from "./lib/templates.ts";
import { autoSlice, autoSliceSlicer } from "./projects/autoSlice.ts";
import { createDeviceFiles } from "./projects/deviceFiles.ts";
import { createHubFiles } from "./projects/hubFiles.ts";
import { createRescans } from "./projects/rescans.ts";
import { useDeviceFiles } from "./projects/rootFs.ts";
import { createProjectScanner } from "./projects/scanner.ts";
import { createSliceQueue, useSliceWorkers } from "./projects/sliceQueue.ts";
import { accessoriesRoutes } from "./routes/accessories.ts";
import { aiRoutes } from "./routes/ai.ts";
import { alertsRoutes } from "./routes/alerts.ts";
import { authRoutes } from "./routes/auth.ts";
import { backupsRoutes } from "./routes/backups.ts";
import { brandingRoutes } from "./routes/branding.ts";
import { BULK_ROW_HEADER, bulkRoutes } from "./routes/bulk.ts";
import {
  brandsRoutes,
  filamentBrandsRoutes,
  filamentColorsRoutes,
  filamentMaterialsRoutes,
  filamentNamesRoutes,
  machinePresetsRoutes,
  printerModelsRoutes,
  processPresetsRoutes,
} from "./routes/catalog.ts";
import { catalogSourcesRoutes } from "./routes/catalogSources.ts";
import { clientsRoutes } from "./routes/clients.ts";
import { costsRoutes } from "./routes/costs.ts";
import { emailsRoutes } from "./routes/emails.ts";
import { filamentRoutes } from "./routes/filament.ts";
import { filamentCodesRoutes } from "./routes/filamentCodes.ts";
import { filamentDatabaseRoutes } from "./routes/filamentDatabases.ts";
import { filamentScanRoutes } from "./routes/filamentScan.ts";
import { spoolBatchRoutes } from "./routes/filamentSpoolBatch.ts";
import { fsRoutes } from "./routes/fs.ts";
import { healthRoutes } from "./routes/health.ts";
import { hubRoutes } from "./routes/hub.ts";
import { hubDeviceRoutes } from "./routes/hubDevice.ts";
import { hubDeviceSourcesRoutes } from "./routes/hubDeviceSources.ts";
import { importRoutes } from "./routes/import.ts";
import { integrationsRoutes, removeWorkersOf } from "./routes/integrations.ts";
import { logsRoutes } from "./routes/logs.ts";
import { maintenanceRoutes } from "./routes/maintenance.ts";
import { orderSendRoutes } from "./routes/orderSends.ts";
import { ordersRoutes } from "./routes/orders.ts";
import { preferencesRoutes } from "./routes/preferences.ts";
import { presetFileRoutes } from "./routes/presetFile.ts";
import { presetsRoutes } from "./routes/presets.ts";
import { printerStatusRoutes } from "./routes/printerStatus.ts";
import { printersRoutes } from "./routes/printers.ts";
import { printsRoutes } from "./routes/prints.ts";
import { projectFilesRoutes } from "./routes/projectFiles.ts";
import { projectSlicingRoutes } from "./routes/projectSlicing.ts";
import { projectsRoutes } from "./routes/projects.ts";
import { publicationsRoutes } from "./routes/publications.ts";
import { quoteSendRoutes } from "./routes/quoteSends.ts";
import { rolesRoutes } from "./routes/roles.ts";
import { rootsRoutes } from "./routes/roots.ts";
import { type Removal, serverConfigRoutes } from "./routes/serverConfig.ts";
import { serverSystemRoutes } from "./routes/serverSystem.ts";
import { slicerZipRoutes } from "./routes/slicerZip.ts";
import { statsRoutes } from "./routes/stats.ts";
import { tagsRoutes } from "./routes/tags.ts";
import { templateImageRoutes } from "./routes/templateImages.ts";
import { documentTemplatesRoutes, emailTemplatesRoutes } from "./routes/templates.ts";
import { updatesRoutes } from "./routes/updates.ts";
import { usersRoutes } from "./routes/users.ts";
import { createUpdater } from "./updates/updates.ts";

// Before 5.5 presets were profiles (ADR-0021): old API paths, bulk kinds and import types still work.
/** No sync tick for this long = the process was suspended (the PC slept). */
const SLEEP_GAP_MS = 3 * 60_000;
/** After that, scheduled syncs wait this long for the network (Wi-Fi) to come back. */
const WAKE_GRACE_MS = 2 * 60_000;

const LEGACY_PRESET_SEGMENTS: Record<string, string> = {
  "machine-profiles": "machine-presets",
  "print-profiles": "process-presets",
  "filament-profiles": "filament-presets",
  machineProfiles: "machinePresets",
  printProfiles: "processPresets",
  filamentProfiles: "filamentPresets",
  userMachineProfiles: "userMachinePresets",
  userPrintProfiles: "userProcessPresets",
  userFilamentProfiles: "userFilamentPresets",
};
export function legacyPresetUrl(url: string) {
  const q = url.indexOf("?");
  const path = q < 0 ? url : url.slice(0, q);
  if (!path.startsWith("/api/") || !path.includes("rofiles")) return url;
  const segments = path
    .split("/")
    .map((s, i, all) =>
      s === "profiles" && all[i - 1] === "filament" ? "presets" : (LEGACY_PRESET_SEGMENTS[s] ?? s),
    );
  return segments.join("/") + (q < 0 ? "" : url.slice(q));
}

export async function buildApp(
  db: Db,
  logger: FastifyServerOptions["logger"] = false,
  dataDir = "",
  opts: {
    adapters?: IntegrationAdapter[];
    syncSchedule?: string;
    /** Cron for the alert check. Also turns on the check after every successful change. */
    alertsSchedule?: string;
    /** Cron for automatic backups (needs a data dir). */
    backupSchedule?: string;
    /** Cron for pruning the `logs` table; also prunes once at startup. */
    logRetentionSchedule?: string;
    /** Cron for the quote expiry job (6.5.0 Step 6c); also runs once at startup. */
    quoteExpirySchedule?: string;
    /** Watch the project folders and scan once at startup (off in tests). */
    watchProjects?: boolean;
    /** Read the printers' live status on its own (off in tests: `app.printerStatus.pollAll`). */
    printerStatus?: boolean;
    /** Write usage back to spool libraries after each change (off in tests: `app.spoolPush.run`). */
    spoolPush?: boolean;
    /** Bind address and optional password, checked while no users exist (off in tests). */
    access?: { host: string; password?: string; allowedHosts?: string[] };
    /** Fastify `trustProxy` (`APP_TRUST_PROXY`): `req.ip` is then the client behind the proxy. */
    trustProxy?: FastifyServerOptions["trustProxy"];
    /** One-time token that allows `POST /api/auth/setup` from another device (ADR-0012). */
    setupToken?: string;
    /** Network settings editable from Settings (needs a data dir). */
    serverConfig?: Config;
    /** What `applyPendingRestore` applied at this start (6.3.0 Step 8d). */
    restored?: RestoreInfo | null;
    /** Makes POST /api/server-config/restart available, and lets an update restart (off in tests). */
    restart?: () => void;
    /** Makes POST /api/server-config/stop available (there may be no console to close). */
    stop?: () => void;
    /** Makes GET/PUT /api/server-config/autostart available (needs the launch command). */
    autostart?: Autostart;
    /** Test seam for Uninstall… (6.3.0 Step 8f); defaults to the installer's own removal. */
    removal?: Removal;
    /** Cron for the update check; also checks a minute after start (ADR-0009). */
    updateCheckSchedule?: string;
    /** Test seam for the updater (install type, version, releases). */
    updater?: Parameters<typeof createUpdater>[3];
    /** Test seam for managed slicer installs (releases, download, smoke test, system). */
    slicerInstaller?: Parameters<typeof createSlicerInstaller>[4];
    /** Installs again, at start, a slicer from the app whose program is missing (off in tests). */
    reinstallSlicers?: boolean;
    /** Finds the slicers installed on this computer, to fill in Slicer program (off in tests). */
    findSlicers?: typeof findSlicers;
  } = {},
) {
  // The built-in templates are rows (6.5.0 Step 2): a new or migrated database gets the missing ones.
  ensureBuiltInTemplates(db);
  // Uploaded template images no template names any more (6.5.0 Step 10).
  pruneTemplateImages(db, dataDir);
  // Any logger also feeds the `logs` table (Settings -> Logs decides what is kept).
  const loggerOpts = logger === true ? {} : logger;
  const sink = loggerOpts && createLogSink(db, loggerOpts.stream ?? process.stdout);
  const app = Fastify({
    logger: sink && {
      // Never log credentials (secrets rule in CLAUDE.md, ADR-0005); this covers the table too.
      redact: [
        "req.headers.authorization",
        "req.headers.cookie",
        "*.secrets",
        "*.token",
        "*.password",
      ],
      ...loggerOpts,
      level: "debug",
      customLevels: CUSTOM_LEVELS,
      stream: sink,
    },
    trustProxy: opts.trustProxy ?? false,
    rewriteUrl: (req) => legacyPresetUrl(req.url ?? "/"),
    // Replaced by the one line per API call below.
    logController: new LogController({ disableRequestLogging: true }),
    childLoggerFactory: (log, bindings, o, raw) =>
      log.child({ ...bindings, module: moduleOf(raw.url ?? "") }, o),
  });
  if (sink) sink.configure(readPreferences(db));
  // What was done, to which record: said from the route and the answer (lib/requestLog.ts).
  const lineOf = (req: FastifyRequest, status: number, elapsed: number) =>
    requestLine({
      method: req.method,
      route: req.routeOptions?.url,
      url: req.url,
      params: req.params as Record<string, unknown> | undefined,
      status,
      ms: Math.round(elapsed),
      answer: requestAnswers.get(req),
      body: requestBodies.get(req),
      query: req.query,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
      error: requestErrors.get(req),
    });
  app.addHook("preValidation", async (req) => {
    if (req.body !== undefined) requestBodies.set(req, req.body);
  });
  // Keeps a JSON object answer for the request's log line (its name, id and error code).
  app.addHook("onSend", async (req, reply, payload) => {
    if (
      typeof payload === "string" &&
      payload.length < 1_000_000 &&
      payload.startsWith("{") &&
      String(reply.getHeader("content-type") ?? "").includes("json")
    ) {
      try {
        const answer: unknown = JSON.parse(payload);
        if (answer && typeof answer === "object") requestAnswers.set(req, answer as never);
      } catch {
        // Not JSON after all: the line goes without it.
      }
    }
    return payload;
  });
  app.addHook("onResponse", async (req, reply) => {
    // The Logs page polls itself; static files and the SPA shell aren't worth a line.
    if (!req.url.startsWith("/api/") || req.url.startsWith("/api/logs")) return;
    if (reply.statusCode >= 500) return; // the error handler logged it
    const { level, msg, tier, fields } = lineOf(req, reply.statusCode, reply.elapsedTime);
    req.log[level]({ ...fields, ...(tier && { tier }) }, msg);
  });
  app.addHook("onRequest", authGuard(db, opts.access));
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(swagger, {
    openapi: { info: { title: "3D Maker Suite API", version: "0.0.0" } },
    transform: jsonSchemaTransform,
  });
  await app.register(swaggerUi, { routePrefix: "/api/docs" });

  // Every error leaves as { error: { code, message, details? } }.
  app.setErrorHandler((err: FastifyError, req, reply) => {
    // The request's log line (onResponse) says why it failed from what is put here.
    if (hasZodFastifySchemaValidationErrors(err)) {
      requestErrors.set(req, {
        code: "validation_error",
        message: "Invalid request",
        fields: { issues: err.validation },
      });
      return reply.status(400).send({
        error: { code: "validation_error", message: "Invalid request", details: err.validation },
      });
    }
    if (err instanceof HttpError) {
      const { code, message, details } = err;
      requestErrors.set(req, { code, message });
      return reply.status(err.statusCode).send({ error: { code, message, details } });
    }
    // A file the database points at isn't there (moved by hand, deleted): the row is still fine.
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      requestErrors.set(req, { code: "not_found", message: "File not found" });
      return reply.status(404).send({ error: { code: "not_found", message: "File not found" } });
    }
    const status = isResponseSerializationError(err) ? 500 : (err.statusCode ?? 500);
    requestErrors.set(
      req,
      status >= 500
        ? { code: "internal_error", message: err.message }
        : { code: err.code ?? "error", message: err.message },
    );
    if (status >= 500) {
      const { msg, fields } = lineOf(req, status, reply.elapsedTime);
      req.log.error({ err, ...fields }, msg);
    }
    reply.status(status).send({
      error: {
        code: status >= 500 ? "internal_error" : (err.code ?? "error"),
        message: status >= 500 ? "Internal server error" : err.message,
      },
    });
  });
  app.setNotFoundHandler((req, reply) =>
    // Client-side routes (reload / deep link) get the SPA shell; `sendFile` exists only when main.ts serves the web build.
    req.method === "GET" &&
    !req.url.startsWith("/api/") &&
    !req.url.startsWith("/guide/") && // a missing guide page is a 404, not the app
    reply.sendFile
      ? reply.sendFile("index.html")
      : reply.status(404).send({ error: { code: "not_found", message: "Route not found" } }),
  );

  // Without a data dir (tests) secrets use a throwaway in-memory key.
  const key = dataDir ? loadKey(dataDir) : randomBytes(32);
  await app.register(healthRoutes);
  // Links in notifications, read each time so a changed public address needs no restart.
  const link = () =>
    opts.serverConfig ? linkBase(opts.serverConfig, detectedIps(), savedPublicUrl(db)) : undefined;
  await app.register(
    authRoutes(
      db,
      key,
      !!opts.access?.password,
      opts.setupToken,
      link,
      dataDir,
      opts.restart,
      !!opts.serverConfig?.docker,
    ),
    { prefix: "/api/auth" },
  );
  await app.register(usersRoutes(db, key), { prefix: "/api/users" });
  await app.register(rolesRoutes(db), { prefix: "/api/roles" });
  const hub = createHubChannel(db);
  // Files pulled from device roots (ADR-0014); a temp folder of its own without a data dir (tests).
  const deviceFiles = createDeviceFiles(
    db,
    hub,
    dataDir
      ? join(dataDir, "cache", "device-files")
      : join(tmpdir(), `3d-maker-suite-device-files-${randomUUID()}`),
  );
  useDeviceFiles(db, deviceFiles);
  app.addHook("onClose", async () => deviceFiles.close());
  // A source device's `system/` (ADR-0020): the catalog check raises what changed at once.
  const deviceCatalog = createDeviceCatalog(db, opts.adapters ?? [], hub, dataDir, () => {
    void syncer
      .checkCatalogs()
      .then(evaluate)
      .catch((err) => logFor("integrations").error({ err }, "catalog check failed"));
    // Receivers hear of the new copy now, not on the next tick (ADR-0021).
    void deviceCatalog.tell().catch(() => {});
  });
  await app.register(
    hubRoutes(
      db,
      hub,
      () => void evaluate(),
      () => hubFiles.versionsUsage(),
      deviceCatalog,
      opts.adapters ?? [],
      // Called on a request, once `workers` and `installer` (set up below) exist.
      (deviceId) => removeWorkersOf(db, syncer, copies, installer, workers, deviceId),
      (deviceId) => sourceBridge.tell(deviceId),
      (used) =>
        opts.serverConfig
          ? connectorAddress(opts.serverConfig, used, savedPublicUrl(db))
          : undefined,
    ),
    { prefix: "/api/hub" },
  );
  await app.register(
    preferencesRoutes(db, dataDir, (v, patch) => {
      if (sink) sink.configure(v);
      // Folders cut off by the old size are sent again: forget their digests and wake the devices
      // (an offline one syncs when it connects).
      if (patch.deviceFolderMaxMb !== undefined) {
        db.update(schema.deviceRootFolders).set({ digest: "" }).run();
        for (const { id } of db.select({ id: schema.devices.id }).from(schema.devices).all())
          if (hub.online(id)) hub.publish(id, { type: "roots.changed" });
      }
      // The sync index is kept only while the hub is on: a scan builds it. So is the preset library.
      if (patch.hubEnabled) {
        scanner.start();
        linkLibraries(db, dataDir, syncer.adapters);
      }
      // A lower limit drops the older versions now.
      if (patch.hubVersionsKeep !== undefined)
        void hubFiles.pruneVersions(v.hubVersionsKeep).catch((err) => app.log.error({ err }));
    }),
    { prefix: "/api/preferences" },
  );
  await app.register(
    logsRoutes(db, () => {
      if (sink) sink.recount();
    }),
    { prefix: "/api/logs" },
  );
  if (opts.logRetentionSchedule) {
    const prune = () => {
      try {
        const removed = pruneIfRotating(db);
        if (sink) sink.recount();
        if (removed > 0) app.log.info({ ...NORMAL, removed }, "logs pruned");
        pruneSessions(db);
        if (dataDir) prunePrevious(dataDir); // pre-restore after 7 days (6.3.0 Step 8f)
      } catch (err) {
        app.log.error({ err }, "log pruning failed");
      }
    };
    const job = new Cron(opts.logRetentionSchedule, { protect: true }, prune);
    app.addHook("onReady", async () => prune());
    app.addHook("onClose", async () => job.stop());
  }
  if (opts.quoteExpirySchedule) {
    // Open and Sent quotes past Valid until become Expired (6.5.0 Step 6c).
    const expire = () => {
      try {
        const expired = expireQuotes(db);
        if (expired > 0) app.log.info({ ...NORMAL, expired }, "quotes expired");
      } catch (err) {
        app.log.error({ err }, "quote expiry failed");
      }
    };
    const job = new Cron(opts.quoteExpirySchedule, { protect: true }, expire);
    app.addHook("onReady", async () => expire());
    app.addHook("onClose", async () => job.stop());
  }
  // Background work has no URL, so it names its module here.
  const logFor = (module: LogModule) => app.log.child({ module });
  if (opts.serverConfig)
    await app.register(
      serverConfigRoutes(
        db,
        opts.serverConfig,
        opts.restart,
        opts.stop,
        opts.autostart,
        () => {
          // A new Public address, or a port for the next restart: the connectors online hear it
          // now, the others when they next connect (`X-Hub-Address`, 6.3.0 Step 7b).
          const config = opts.serverConfig;
          if (!config) return;
          const saved = savedPublicUrl(db);
          const rows = db
            .select({ id: schema.devices.id, used: schema.devices.hubUrl })
            .from(schema.devices)
            .all();
          for (const { id, used } of rows) {
            const url = connectorAddress(config, used ?? undefined, saved);
            if (url) hub.tell(id, { type: "hub.address", url });
          }
        },
        opts.removal,
      ),
      { prefix: "/api/server-config" },
    );
  await app.register(serverSystemRoutes(db, dataDir, opts.serverConfig?.docker ?? false), {
    prefix: "/api/server",
  });
  await app.register(fsRoutes(db, hub), { prefix: "/api/fs" });
  await app.register(brandingRoutes(db, dataDir), { prefix: "/api/branding" });
  await app.register(templateImageRoutes(dataDir), { prefix: "/api/template-images" });
  const adapters = opts.adapters ?? [];
  // The slot a printer reads, from `autoLoad` once it runs (below): a spool you load keeps it.
  let slotAt: AutoLoad["slotAt"] = () => undefined;
  await app.register(
    printersRoutes(db, dataDir, adapters, key, (id, slot) => slotAt(id, slot)),
    { prefix: "/api/printers" },
  );
  await app.register(accessoriesRoutes(db, dataDir), { prefix: "/api/accessories" });
  await app.register(clientsRoutes(db), { prefix: "/api/clients" });
  await app.register(ordersRoutes(db), { prefix: "/api/orders" });
  await app.register(brandsRoutes(db, dataDir, adapters), { prefix: "/api/brands" });
  await app.register(filamentBrandsRoutes(db, dataDir, adapters), {
    prefix: "/api/filament-brands",
  });
  await app.register(filamentMaterialsRoutes(db, dataDir, adapters), {
    prefix: "/api/filament-materials",
  });
  await app.register(filamentNamesRoutes(db, dataDir, adapters), {
    prefix: "/api/filament-names",
  });
  await app.register(filamentColorsRoutes(db, dataDir, adapters), {
    prefix: "/api/filament-colors",
  });
  await app.register(filamentCodesRoutes(db), { prefix: "/api/filament-codes" });
  await app.register(printerModelsRoutes(db, dataDir, adapters), {
    prefix: "/api/printer-models",
  });
  await app.register(machinePresetsRoutes(db, dataDir), { prefix: "/api/machine-presets" });
  await app.register(processPresetsRoutes(db, dataDir), { prefix: "/api/process-presets" });
  for (const [kind, prefix] of [
    ["machinePresets", "/api/machine-presets"],
    ["processPresets", "/api/process-presets"],
    ["filamentPresets", "/api/filament/presets"],
  ] as const)
    await app.register(presetFileRoutes(db, dataDir, adapters, kind), { prefix });
  await app.register(maintenanceRoutes(db), { prefix: "/api/maintenance" });
  const syncer = createSyncer(db, opts.adapters ?? [], key, logFor("integrations"), dataDir);
  // The newest copy of each filament database, beside the syncer (Step 22): the sync of Step 22c
  // and the scan's lookup of Step 23 use it too.
  const copies = createFilamentCopies(db, dataDir, syncer.adapters, syncer, logFor("integrations"));
  syncer.useCopies(copies);
  // Printers a connector reaches for the hub (ADR-0015, LAN reach).
  const sourceBridge = createSourceBridge(db, hub, key, syncer.adapters);
  syncer.useBridge(sourceBridge);
  await app.register(filamentRoutes(db), { prefix: "/api/filament" });
  // The scan's lookup (Step 23): the Catalog's codes, then a filament database copy's.
  await app.register(filamentScanRoutes(db, syncer, copies), { prefix: "/api/filament/scan" });
  // Several spools at once, all or nothing (Step 23b); under the `filament` rule's write.
  await app.register(spoolBatchRoutes(db, copies), { prefix: "/api/filament/spools" });
  // A hub's saved preset reaches the catalog at once (ADR-0019). A connector shares them one at a
  // time, so a batch is one check.
  let presetNudge: NodeJS.Timeout | undefined;
  const presetSaved = () => {
    presetNudge ??= setTimeout(() => {
      presetNudge = undefined;
      void syncer.checkUserPresets().then(evaluate);
    }, 1000);
  };
  app.addHook("onClose", async () => clearTimeout(presetNudge));
  await app.register(slicerZipRoutes(db, syncer, dataDir, presetSaved), {
    prefix: "/api/slicer-zip",
  });
  await app.register(presetsRoutes(db, dataDir, hub, syncer.adapters), { prefix: "/api/presets" });
  await app.register(catalogSourcesRoutes(db, syncer.adapters, hub), {
    prefix: "/api/catalog/sources",
  });
  await app.register(filamentDatabaseRoutes(db, syncer, copies), {
    prefix: "/api/catalog/filament-databases",
  });
  // The library folder is a cache of its table (ADR-0017).
  app.addHook("onReady", async () => {
    rebuildLibraries(db, dataDir);
    if (readPreferences(db).hubEnabled) linkLibraries(db, dataDir, syncer.adapters);
  });
  await app.register(printsRoutes(db), { prefix: "/api/prints" });
  // What each print took, written back to the spool library its spool came from (Spoolman).
  const spoolPush = createSpoolPush(
    db,
    syncer,
    syncer.adapters,
    logFor("integrations"),
    !!opts.spoolPush,
  );
  app.decorate("spoolPush", spoolPush);
  app.addHook("onReady", async () => spoolPush.kick());
  app.addHook("onClose", async () => spoolPush.close());
  // Any change that went through may have charged or given back filament (a print, a review, an
  // import, a sync now); the run finds out. A bulk request kicks once when it ends.
  app.addHook("onResponse", async (req, reply) => {
    if (req.method !== "GET" && reply.statusCode < 400 && !req.headers[BULK_ROW_HEADER])
      spoolPush.kick();
  });
  // What the printers are doing now; a print the tracker sees end is recorded (ADR-0015).
  const printerStatus = createPrinterStatus(
    db,
    {
      statusSource: syncer.statusSource,
      printsPolicy: syncer.printsPolicy,
      recordPrint: (...args) => {
        const written = syncer.recordPrint(...args);
        if (written) spoolPush.kick();
        return written;
      },
    },
    syncer.adapters,
    logFor("integrations"),
    !!opts.printerStatus,
    // `evaluate` is defined further down; it is only called once a source has been read.
    () => void evaluate(),
    { online: hub.online, tell: sourceBridge.tell, readNow: sourceBridge.readNow },
  );
  app.decorate("printerStatus", printerStatus);
  // A connector away: its printers are out of sight. Back: what is due runs, the history it
  // missed with it (the prints it held come on their own).
  hub.onOffline((deviceId) => printerStatus.deviceOffline(deviceId));
  hub.onOnline((deviceId) => {
    const assigned = sourceBridge.assigned(deviceId);
    for (const { integrationId } of assigned)
      void syncer
        .runDue(integrationId)
        .catch((err) => logFor("integrations").error({ err, integrationId }, "sync failed"));
    // A spool library behind it: the usage that waited goes now (Step 14b).
    if (assigned.length) spoolPush.kick();
  });
  await app.register(
    hubDeviceSourcesRoutes(db, sourceBridge, printerStatus, logFor("integrations")),
    { prefix: "/api/hub/device" },
  );
  // A spool a printer's host reports to (Moonraker to Spoolman) waits while it prints.
  printerStatus.subscribe((all) => spoolPush.watch(all));
  // The spools a printer reads in its slots are loaded with no click (Step 19b).
  // A slot read with no spool for a while raises its alert (6.5.0 Step 12d).
  const autoLoad = createAutoLoad(db, logFor("integrations"), () => void evaluate());
  slotAt = autoLoad.slotAt;
  app.decorate("autoLoad", autoLoad);
  app.addHook("onClose", async () => autoLoad.close());
  printerStatus.annotate(autoLoad.annotate);
  const reload = (all: PrinterStatus[]) => {
    if (autoLoad.watch(all)) printerStatus.changed();
  };
  printerStatus.subscribe(reload);
  // A spool added, archived or set by hand: the slots are worked out again, and pages hear of it.
  app.addHook("onResponse", async (req, reply) => {
    if (req.method === "GET" || reply.statusCode >= 400 || req.headers[BULK_ROW_HEADER]) return;
    if (req.routeOptions.url === "/api/printers/:id/slots") {
      const { id } = req.params as { id: string };
      const { slot, spoolId } = req.body as SpoolLoad;
      if (!spoolId) autoLoad.cleared(id, slot);
    }
    reload(printerStatus.all());
    printerStatus.changed();
  });
  if (opts.printerStatus) app.addHook("onReady", async () => printerStatus.start());
  app.addHook("onClose", async () => printerStatus.close());
  // Your read now: the slots you emptied are read again, and the matching runs even when the
  // printer says the same as its last read (the deduped notify would skip it).
  await app.register(
    printerStatusRoutes({
      ...printerStatus,
      readNow: async (printerId: string) => {
        const read = await printerStatus.readNow(printerId);
        autoLoad.release(printerId);
        reload(printerStatus.all());
        return read;
      },
    }),
    { prefix: "/api/printers/status" },
  );
  const projectsLog = logFor("projects");
  const sliceQueue = createSliceQueue(projectsLog);
  await app.register(costsRoutes(db, dataDir, syncer.adapters, sliceQueue), {
    prefix: "/api/costs",
  });
  await app.register(quoteSendRoutes(db, dataDir, key), { prefix: "/api/costs" });
  await app.register(orderSendRoutes(db, dataDir, key), { prefix: "/api/orders" });
  await app.register(documentTemplatesRoutes(db, dataDir), { prefix: "/api/document-templates" });
  await app.register(emailTemplatesRoutes(db, dataDir), { prefix: "/api/email-templates" });
  await app.register(emailsRoutes(db, dataDir, key), { prefix: "/api/emails" });
  await app.register(aiRoutes(db, key), { prefix: "/api/ai" });
  await app.register(statsRoutes(db), { prefix: "/api/stats" });
  // Devices pull the changes when told; one nudge for a burst of them.
  let nudge: NodeJS.Timeout | undefined;
  const hubFiles = createHubFiles(
    db,
    () => {
      nudge ??= setTimeout(() => {
        nudge = undefined;
        hub.nudge({ type: "sync.changed" });
      }, 1000);
    },
    dataDir,
  );
  app.addHook("onClose", async () => clearTimeout(nudge));
  const scanner = createProjectScanner(db, dataDir, projectsLog, {
    watch: opts.watchProjects,
    online: hub.online,
    index: async (root, rel) => {
      if (readPreferences(db).hubEnabled) await hubFiles.reindex(root, rel);
    },
    onScanned: (id, before) => autoSlice(db, syncer.adapters, sliceQueue, projectsLog, id, before),
  });
  await app.register(rootsRoutes(db, hub, scanner), { prefix: "/api/roots" });
  const rescans = createRescans(db, scanner, hub);
  const installer = createSlicerInstaller(db, dataDir, syncer.adapters, logFor("integrations"), {
    // A new version outdates its slices (ADR-0013); auto slicing redoes them.
    onInstalled: (id) => {
      void autoSliceSlicer(db, syncer.adapters, sliceQueue, projectsLog, id).catch((err) =>
        projectsLog.error({ err }, "auto slice after a slicer update failed"),
      );
      // Its system presets came with it (ADR-0019); the next tick raises any alert.
      void syncer
        .checkCatalogs()
        .catch((err) => logFor("integrations").error({ err }, "catalog check failed"));
    },
    ...opts.slicerInstaller,
  });
  // After a restore or a move: slicers stay out of a backup (6.3.0 Step 8b).
  if (opts.reinstallSlicers)
    app.addHook("onReady", async () => {
      void installer
        .reinstallMissing()
        .catch((err) => logFor("integrations").error({ err }, "slicer reinstall failed"));
    });
  const workers = createWorkerSlicers(db, syncer.adapters, hub, installer);
  workers.syncWorkers();
  useSliceWorkers(db, (id) => workers.runner(id));
  // A device is back: slices waiting for their worker try again.
  hub.onOnline(() => sliceQueue.wake());
  await app.register(
    hubDeviceRoutes(
      db,
      hub,
      scanner,
      deviceFiles,
      hubFiles,
      syncer.adapters,
      workers,
      deviceCatalog,
      dataDir,
      () => void evaluate(),
      presetSaved,
    ),
    {
      prefix: "/api/hub/device",
    },
  );
  await app.register(projectsRoutes(db, dataDir, scanner, hub, hubFiles, syncer.adapters), {
    prefix: "/api/projects",
  });
  await app.register(projectFilesRoutes(db, scanner, hubFiles), { prefix: "/api/projects" });
  await app.register(projectSlicingRoutes(db, syncer.adapters, sliceQueue), {
    prefix: "/api/projects",
  });
  app.addHook("onClose", () => {
    sliceQueue.close();
    return scanner.close();
  });
  if (opts.watchProjects) app.addHook("onReady", async () => scanner.boot());
  await app.register(tagsRoutes(db), { prefix: "/api/tags" });
  await app.register(publicationsRoutes(db), { prefix: "/api/publications" });
  await app.register(bulkRoutes, { prefix: "/api/bulk" });

  await app.register(backupsRoutes(db, dataDir, opts.restored), { prefix: "/api/backups" });
  await app.register(importRoutes(db, dataDir, syncer, scanner), { prefix: "/api/import" });
  if (opts.backupSchedule && dataDir) {
    const log = logFor("backups");
    const backup = new Cron(opts.backupSchedule, { protect: true }, () => {
      const startedAt = Date.now();
      log.info({ ...NORMAL }, "automatic backup started");
      runAutoBackup(db, dataDir)
        .then((file) =>
          success(
            log,
            { ms: Date.now() - startedAt, ...(file && { file }) },
            "automatic backup done",
          ),
        )
        .catch((err) => log.error({ err }, "backup failed"));
    });
    app.addHook("onClose", async () => backup.stop());
  }

  // This server's own install receives the hub's user presets (5.5.0 Step 11i).
  const serverPresets = createServerPresets(db, opts.adapters ?? [], dataDir, (line) =>
    logFor("integrations").info(line),
  );
  if (dataDir) serverPresets.start();
  app.addHook("onClose", async () => serverPresets.stop());
  // A slicer's program is found on this computer when it is added and at each start (6.2.0 Step 3g).
  const slicerProgram = createSlicerProgram(db, opts.adapters ?? [], opts.findSlicers);
  if (opts.findSlicers)
    app.addHook("onReady", async () =>
      slicerProgram
        .all()
        .catch((err) => logFor("integrations").error({ err }, "finding slicer programs failed")),
    );
  await app.register(
    integrationsRoutes(
      db,
      key,
      syncer,
      copies,
      installer,
      workers,
      deviceCatalog,
      serverPresets,
      sourceBridge,
      slicerProgram,
    ),
    {
      prefix: "/api/integrations",
    },
  );

  // Runs one at a time, so a condition can't be sent twice by overlapping checks.
  let queue = Promise.resolve();
  const alertsLog = logFor("alerts");
  const evaluate = () =>
    (queue = queue
      .then(() =>
        evaluateAlerts(
          db,
          key,
          alertsLog,
          link(),
          undefined,
          printerStatus.offline(),
          dataDir,
          autoLoad.unloaded(),
          sink ? sink.bytes() : 0,
        ),
      )
      .catch((err) => alertsLog.error({ err }, "alert check failed")));
  await app.register(alertsRoutes(db, key, evaluate, link, dataDir), { prefix: "/api/alerts" });
  if (opts.alertsSchedule) {
    // Presets an owner removed while in use go once they're free (ADR-0019), before the alerts.
    const daily = new Cron(opts.alertsSchedule, { protect: true }, () => {
      if (recheckRemovals(db, dataDir)) presetSaved();
      return evaluate();
    });
    app.addHook("onClose", async () => daily.stop());
    app.addHook("onReady", async () => void evaluate());
    // On-event checks: any change that went through can open or clear an alert. A bulk request
    // checks once when it ends, not once per row.
    app.addHook("onResponse", async (req, reply) => {
      if (
        req.method !== "GET" &&
        reply.statusCode < 400 &&
        !req.url.startsWith("/api/alerts") &&
        !req.headers[BULK_ROW_HEADER]
      )
        void evaluate();
    });
  }
  if (opts.syncSchedule) {
    // A PC that slept: the missed tick fires the moment it wakes, before its network is back, and
    // every vendor call fails ("could not sync"). A tick long after the last one waits a while.
    let lastTick = Date.now();
    let wokeAt = 0;
    const job = new Cron(opts.syncSchedule, { protect: true }, async () => {
      const now = Date.now();
      if (now - lastTick > SLEEP_GAP_MS) wokeAt = now;
      lastTick = now;
      if (now - wokeAt < WAKE_GRACE_MS) return;
      try {
        // Not awaited: a big share's walk mustn't hold up the syncs.
        void rescans().catch((err) => projectsLog.error({ err }, "project rescan failed"));
        await syncer.runAll();
        // Also what a failed write left for later.
        await spoolPush.run();
        // A source that moved: the new device starts sending, an old one stops.
        await deviceCatalog
          .tell()
          .catch((err) => logFor("integrations").error({ err }, "tell failed"));
        await syncer.checkCatalogs();
        await syncer.checkUserPresets();
        syncer.checkFreed();
        await evaluate();
      } finally {
        // A long tick isn't a sleep: the gap counts from its end.
        lastTick = Date.now();
      }
    });
    app.addHook("onClose", async () => job.stop());
  }

  const updater = createUpdater(db, dataDir, logFor("system"), opts.updater);
  await app.register(updatesRoutes(updater, opts.restart), { prefix: "/api/updates" });
  if (opts.updateCheckSchedule) {
    // A new release (of the app or an installed slicer) raises an alert; evaluate sends it.
    const check = () => Promise.all([updater.check(), installer.check()]).then(evaluate);
    const daily = new Cron(opts.updateCheckSchedule, { protect: true }, check);
    // Not at once: a server started for a moment (tests, a restart loop) never asks GitHub.
    const first = setTimeout(check, 60_000).unref();
    app.addHook("onClose", async () => {
      daily.stop();
      clearTimeout(first);
    });
  }
  return app;
}
