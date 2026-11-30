import {
  autostartSchema,
  autostartStateSchema,
  serverConfigPatchSchema,
  serverConfigResponseSchema,
  testAddressResponseSchema,
  testAddressSchema,
} from "@3d-maker-suite/core";
import type { Db } from "@3d-maker-suite/db";
import { type Autostart, detectedIps } from "@3d-maker-suite/host";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import {
  type Config,
  DEFAULT_HOST,
  DEFAULT_PORT,
  linkBase,
  publicUrlOf,
  readSavedConfig,
  writeSavedConfig,
} from "../config.ts";
import { savedPublicUrl, savePublicUrl } from "../lib/publicUrl.ts";
import { testAddress } from "../lib/testAddress.ts";
import { STARTED_AT } from "./health.ts";

export const serverConfigRoutes =
  (
    db: Db,
    config: Config,
    restart?: () => void,
    stop?: () => void,
    autostart?: Autostart,
    /** Saved: the connectors may have to move to a new address (6.3.0 Step 7b). */
    onSaved: () => void = () => {},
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
    // the database (a backup carries it) and applies at once. The password rule still holds then:
    // a non-loopback host without APP_PASSWORD only answers requests addressed to localhost/that host.
    app.patch(
      "/",
      { schema: { body: serverConfigPatchSchema, response: { 200: serverConfigResponseSchema } } },
      async (req) => {
        const { publicUrl, ...net } = req.body;
        if (publicUrl !== undefined) savePublicUrl(db, publicUrl);
        const { host, port } = readSavedConfig(config.dataDir);
        const next = { host, port };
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
  };
