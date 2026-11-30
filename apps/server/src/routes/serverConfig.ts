import {
  apiErrorSchema,
  autostartSchema,
  autostartStateSchema,
  type InstallType,
  serverConfigPatchSchema,
  serverConfigResponseSchema,
  testAddressResponseSchema,
  testAddressSchema,
  type UninstallInfo,
  uninstallInfoSchema,
  uninstallSchema,
} from "@3d-maker-suite/core";
import type { Db } from "@3d-maker-suite/db";
import {
  type Autostart,
  detectedIps,
  startUninstall,
  type UninstallChoices,
  uninstallCommand,
} from "@3d-maker-suite/host";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import {
  type Config,
  DEFAULT_HOST,
  DEFAULT_PORT,
  linkBase,
  publicUrlOf,
  readSavedConfig,
  writeSavedConfig,
} from "../config.ts";
import { HttpError } from "../errors.ts";
import { savedPublicUrl, savePublicUrl } from "../lib/publicUrl.ts";
import { testAddress } from "../lib/testAddress.ts";
import { installType } from "../updates/updates.ts";
import { STARTED_AT } from "./health.ts";

/** What Uninstall… does on this install (6.3.0 Step 8f). */
export function uninstallKind(
  docker: boolean,
  removable: boolean,
  install: InstallType = installType(),
): UninstallInfo["kind"] {
  if (docker) return "docker";
  if (removable) return "self";
  // An installed app from before 6.3.0: no install.sh copy, or a launcher without APP_HOME_DIR.
  return install === "bundle" ? "installer" : "source";
}

/** The installer's own removal (`install.sh --uninstall`, `unins000.exe`), replaceable in tests. */
export type Removal = {
  removable: () => boolean;
  start: (choices: UninstallChoices) => Promise<boolean>;
};
const removal: Removal = {
  removable: () => !!uninstallCommand(process.env.APP_HOME_DIR, {}),
  start: (choices) => startUninstall(process.env.APP_HOME_DIR, choices),
};

export const serverConfigRoutes =
  (
    db: Db,
    config: Config,
    restart?: () => void,
    stop?: () => void,
    autostart?: Autostart,
    /** Saved: the connectors may have to move to a new address (6.3.0 Step 7b). */
    onSaved: () => void = () => {},
    { removable, start }: Removal = removal,
  ): FastifyPluginAsyncZod =>
  async (app) => {
    const view = () => {
      const saved = savedPublicUrl(db);
      const publicUrl = publicUrlOf(config, saved);
      const { host, port } = readSavedConfig(config.dataDir);
      return {
        effective: {
          host: config.host,
          port: config.port,
          hostSource: config.hostSource,
          portSource: config.portSource,
          publicUrl,
          publicUrlSource: config.publicUrlEnv
            ? ("env" as const)
            : publicUrl
              ? ("file" as const)
              : ("default" as const),
        },
        saved: { host, port, publicUrl: saved },
        defaults: { host: DEFAULT_HOST, port: DEFAULT_PORT },
        passwordSet: !!config.password,
        detected: config.docker ? [] : detectedIps(),
        docker: config.docker,
        link: linkBase(config, detectedIps(), saved),
      };
    };

    app.get("/", { schema: { response: { 200: serverConfigResponseSchema } } }, async () => view());

    // Host and port go to `config.json` (this machine's) and apply on restart; the public address to
    // the database (a backup carries it), with a copy in `config.json` for older versions, and applies at once. The password rule still holds then:
    // a non-loopback host without APP_PASSWORD only answers requests addressed to localhost/that host.
    app.patch(
      "/",
      { schema: { body: serverConfigPatchSchema, response: { 200: serverConfigResponseSchema } } },
      async (req) => {
        const { publicUrl, ...net } = req.body;
        if (publicUrl !== undefined) savePublicUrl(db, config.dataDir, publicUrl);
        const next = readSavedConfig(config.dataDir); // keeps the Public address's copy
        for (const [key, value] of Object.entries(net)) {
          if (value === null) delete next[key as "host" | "port"];
          else Object.assign(next, { [key]: value });
        }
        if (Object.keys(net).length) writeSavedConfig(config.dataDir, next);
        onSaved();
        return view();
      },
    );

    // The server calls the address itself, so it also answers for one only reachable from here.
    app.post(
      "/test-address",
      { schema: { body: testAddressSchema, response: { 200: testAddressResponseSchema } } },
      async (req) => ({ result: await testAddress(req.body.url, STARTED_AT) }),
    );

    // Writes are only there when the launch command is known (APP_LAUNCH_CMD); GET always answers.
    app.get("/autostart", { schema: { response: { 200: autostartStateSchema } } }, async () =>
      autostart
        ? { enabled: await autostart.get(), supported: true }
        : { enabled: false, supported: false },
    );
    if (autostart) {
      app.put(
        "/autostart",
        { schema: { body: autostartSchema, response: { 200: autostartStateSchema } } },
        async (req) => {
          await autostart.set(req.body.enabled);
          return { enabled: await autostart.get(), supported: true };
        },
      );
    }

    // Replies first, then main.ts frees the port and starts a fresh copy of the process.
    if (restart)
      app.post("/restart", async (_req, reply) => {
        reply.raw.once("finish", () => setTimeout(restart, 50));
        return reply.status(202).send({ ok: true });
      });

    // Exit code 0 ends the launcher too; this is the only way to quit when it runs without a window.
    if (stop)
      app.post("/stop", async (_req, reply) => {
        reply.raw.once("finish", () => setTimeout(stop, 50));
        return reply.status(202).send({ ok: true });
      });

    // Uninstall… (6.3.0 Step 8f). Admin only (lib/auth.ts): it can delete all the data.
    app.get("/uninstall", { schema: { response: { 200: uninstallInfoSchema } } }, async () => ({
      kind: uninstallKind(config.docker, removable()),
      dataDir: config.dataDir,
    }));
    // The removal runs detached and waits for this process (install.sh --wait-pid; the Windows
    // uninstaller stops it): the answer goes out, then the app stops with exit 0, which ends the launcher.
    if (stop)
      app.post(
        "/uninstall",
        {
          schema: {
            body: uninstallSchema,
            response: { 202: z.object({ ok: z.literal(true) }), 409: apiErrorSchema },
          },
        },
        async (req, reply) => {
          if (!removable() || !(await start({ deleteData: req.body.deleteData })))
            throw new HttpError(409, "not_removable", "This install can't remove itself");
          reply.raw.once("finish", () => setTimeout(stop, 50));
          return reply.status(202).send({ ok: true });
        },
      );
  };
