import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { migrateDb, newerDatabase, openDb } from "@3d-maker-suite/db";
import { createAutostart, findSlicers } from "@3d-maker-suite/host";
import fastifyStatic from "@fastify/static";
import { buildApp } from "./app.ts";
import { applyPendingRestore } from "./backup/backup.ts";
import { loadConfig } from "./config.ts";
import { repointWorkers } from "./integrations/managedSlicer.ts";
import { adapters } from "./integrations/registry.ts";
import { isLoopback } from "./lib/access.ts";
import { accountsOn, hasUsers } from "./lib/auth.ts";
import { registerGuide } from "./lib/guide.ts";
import { NORMAL } from "./lib/logSink.ts";
import { syncPublicUrl } from "./lib/publicUrl.ts";
import {
  backupBeforeMigrations,
  NEWER_DATA,
  newerDataMessage,
  VERSION,
} from "./updates/updates.ts";

/** Exit code that asks the launcher for a restart (RESTART in scripts/update.mjs). */
const RESTART = 75;

const config = loadConfig();
mkdirSync(config.dataDir, { recursive: true });
const restored = applyPendingRestore(config.dataDir, VERSION); // before the database opens
const dbFile = join(config.dataDir, "app.sqlite");
// A newer version's database (6.3.0 Step 8c): the launchers show this line and don't start it again.
if (newerDatabase(dbFile)) {
  console.error(newerDataMessage(config.dataDir));
  process.exit(NEWER_DATA);
}
// Set by the installed launcher and by `pnpm start`; without it the toggle is hidden.
const autostart = process.env.APP_LAUNCH_CMD
  ? createAutostart(process.env.APP_LAUNCH_CMD)
  : undefined;

const db = openDb(dbFile, false);
await backupBeforeMigrations(db, config.dataDir); // a new version backs up before it migrates
migrateDb(db);
syncPublicUrl(db, config.dataDir); // the row and config.json's copy agree (6.3.0 Step 8j)
const adapterList = adapters({ mock: config.mockIntegration });
repointWorkers(db, config.dataDir, adapterList); // after a restore or a move (6.3.0 Step 8i)
// ADR-0012: a new one each boot while no users exist; console only, never the logs table.
const setupToken = hasUsers(db) ? undefined : randomBytes(18).toString("base64url");

const app = await buildApp(db, true, config.dataDir, {
  adapters: adapterList,
  syncSchedule: "* * * * *",
  alertsSchedule: "0 8 * * *",
  backupSchedule: "0 3 * * *",
  logRetentionSchedule: "0 * * * *",
  quoteExpirySchedule: "0 * * * *",
  updateCheckSchedule: "0 9 * * *",
  watchProjects: true,
  findSlicers,
  reinstallSlicers: true,
  printerStatus: true,
  spoolPush: true,
  access: { host: config.host, password: config.password, allowedHosts: config.allowedHosts },
  trustProxy: config.trustProxy,
  setupToken,
  serverConfig: config,
  autostart,
  restored,
  // Under `pnpm start` the launcher (scripts/start.mjs) starts it again, applying a pending update.
  // ponytail: without it, respawns itself detached; a supervisor (pm2, systemd) would make this unnecessary.
  stop: () => app.close().then(() => process.exit(0)),
  // Docker (6.3.0 Step 8d): a non-zero code, so `unless-stopped`, `always` and `on-failure` all bring
  // it back; a child would die with the container's first process.
  restart: () =>
    app.close().then(() => {
      if (process.env.APP_LAUNCHER || config.docker) process.exit(RESTART);
      spawn(process.execPath, [...process.execArgv, ...process.argv.slice(1)], {
        detached: true,
        stdio: "ignore",
      }).unref();
      process.exit(0);
    }),
});
const webDist = fileURLToPath(new URL("../../web/dist", import.meta.url));
await app.register(fastifyStatic, { root: webDist });
await registerGuide(app, join(webDist, "guide")); // the guide that ships with this version
if (accountsOn(db) && config.password)
  app.log.warn(
    "APP_PASSWORD is ignored now that users exist: sign in with your account and remove it from the environment.",
  );
else if (!isLoopback(config.host) && !config.password)
  app.log.warn(
    `Listening on ${config.host} without APP_PASSWORD: only requests addressed to localhost or ${config.host} are accepted. Set APP_PASSWORD to use the app from other devices.`,
  );
if (config.allowedHosts.length)
  app.log.info(`Also accepting requests addressed to: ${config.allowedHosts.join(", ")}`);
if (config.trustProxy !== undefined)
  app.log.info(`Client IPs from X-Forwarded-For, trusting: ${config.trustProxy}`);
// A hook can only be added before listening.
app.addHook("onClose", () => app.log.info({ ...NORMAL }, "server stopping"));
await app.listen({ host: config.host, port: config.port });
app.log.info(
  {
    version: VERSION,
    host: config.host,
    port: config.port,
    dataDir: config.dataDir,
    install: process.env.APP_INSTALL ?? "local",
  },
  `Server ${VERSION} started on ${config.host}:${config.port}`,
);
if (setupToken)
  console.log(
    `No users yet. To create the first admin from another device, use this setup token: ${setupToken}`,
  );
// Rewrites an existing entry with today's command: 4.1.0 wrote it without --background.
if (await autostart?.get())
  autostart?.set(true).catch((e) => app.log.warn(`Start at login not updated: ${e.message}`));
