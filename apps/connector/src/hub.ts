import { Readable } from "node:stream";
import {
  type ConnectorInstall,
  type ConnectorSettings,
  type ConnectorSettingsPatch,
  type ConnectorSettingsResult,
  type ConnectorUpdateFailure,
  catalogDirsSchema,
  catalogSourcesSchema,
  type DeviceUserChange,
  deviceMeSchema,
  deviceUserPreviewSchema,
  deviceUserResultSchema,
  HUB_HEARTBEAT_MS,
  type HubEvent,
  hubEventSchema,
  type IntegrationAdapter,
  pairResultSchema,
  presetSwitchesSchema,
} from "@3d-maker-suite/core";
import { systemInfo } from "@3d-maker-suite/host";
import { z } from "zod";
import { createCatalogSend } from "./catalog.ts";
import { createCatalogInstall } from "./catalogInstall.ts";
import { announced, answered, linkOf, normalizeHubUrl } from "./hubUrls.ts";
import { createPresetInstall } from "./presetInstall.ts";
import { createPresetShare, openPresetState } from "./presets.ts";
import { createRootSync, type Request } from "./roots.ts";
import { createSlicers } from "./slicers.ts";
import { createSourceBridge } from "./sources.ts";
import type { Store } from "./state.ts";
import { createHubSync } from "./sync.ts";
import { createSystemReport } from "./system.ts";

export type LinkStatus = "unpaired" | "connecting" | "online" | "offline" | "hubOff" | "revoked";
export type PairErrorCode = "badUrl" | "unreachable" | "invalidCode" | "tooManyAttempts" | "hubOff";
export class PairError extends Error {
  readonly code: PairErrorCode;
  constructor(code: PairErrorCode) {
    super(code);
    this.code = code;
  }
}
/**
 * Why a new hub address wasn't taken (6.3.0 Step 7b). `unknownDevice`: a hub answers there, but
 * not one that knows this device (not the same hub, nor one restored from its backup).
 */
export type HubAddressErrorCode = "badUrl" | "unreachable" | "hubOff" | "unknownDevice";
export class HubAddressError extends Error {
  readonly code: HubAddressErrorCode;
  constructor(code: HubAddressErrorCode) {
    super(code);
    this.code = code;
  }
}

/**
 * Asks the hub to remove this device (6.3.0 Step 7c). True when it is gone from the hub: 204, a
 * 401 (the hub already forgot it) or a 404 (the hub is off, so nothing lists it). False when the
 * hub couldn't be reached or there is no token. The token and state stay: the caller forgets them.
 */
export async function removeFromHub(store: Pick<Store, "get" | "token">) {
  const token = store.token();
  if (!token) return false;
  const res = await fetch(`${store.get().hubUrl}/api/hub/device/me`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
  return !!res && (res.ok || res.status === 401 || res.status === 404);
}

/** Three missed heartbeats: the stream is dead even if the socket isn't. */
const WATCHDOG_MS = 3 * HUB_HEARTBEAT_MS;
const MAX_DELAY_MS = 30_000;
/** A hub with the hub switch off: no need to knock every few seconds. */
const HUB_OFF_DELAY_MS = 60_000;

type SseEvent = { id?: string; event?: string; data: string };

/** Feeds text from an SSE body; calls `onEvent` per complete event. Comments (`: hb`) are skipped. */
export function sseParser(onEvent: (e: SseEvent) => void) {
  let buf = "";
  return (text: string) => {
    buf += text;
    for (let i = buf.indexOf("\n\n"); i >= 0; i = buf.indexOf("\n\n")) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const e: SseEvent = { data: "" };
      const data: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith(":")) continue;
        const at = line.indexOf(":");
        const field = at < 0 ? line : line.slice(0, at);
        const value = at < 0 ? "" : line.slice(at + 1).replace(/^ /, "");
        if (field === "data") data.push(value);
        else if (field === "id" || field === "event") e[field] = value;
      }
      if (data.length) onEvent({ ...e, data: data.join("\n") });
    }
  };
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done) => {
    const t = setTimeout(done, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        done();
      },
      { once: true },
    );
  });
const message = (e: unknown) =>
  e instanceof Error ? ((e.cause as Error | undefined)?.message ?? e.message) : String(e);

type Options = {
  store: Store;
  version: string;
  os: string;
  /** How it is installed (ADR-0024), sent on pairing and with every connect; none from source. */
  install?: ConnectorInstall;
  /** The status page's port, sent so the hub's project page can find it (`/api/whoami`). */
  port?: number;
  /**
   * Called with the hub's version before each connect; the updater may exit from here. `force`:
   * the hub asked for Update now.
   */
  onHubVersion?: (version: string, force: boolean) => Promise<void>;
  /** Why the update to the hub's version failed, sent when the stream opens. */
  updateFailure?: () => ConnectorUpdateFailure | undefined;
  /** Where the hub roots are synced to, and the data folder for its state file; none = no sync. */
  sync?: { dataDir: string; syncDir: string };
  /** Where slicers' config folders are (tests); the real ones by default. */
  presetConfigDir?: Parameters<typeof createPresetShare>[0]["configDir"];
  /** The process list and the queue's timing (tests); the real ones by default. */
  presetHooks?: Pick<Parameters<typeof createPresetInstall>[0], "processes" | "pollMs">;
  /** How slicers are found and run (tests); the real ones by default. */
  slicers?: Pick<Parameters<typeof createSlicers>[0], "find" | "smoke" | "install" | "runSlice">;
  /**
   * The machine page: its settings, read and saved; `restart` ends the process for the launcher,
   * `stop` ends it for good (until login or started by hand).
   */
  settings?: {
    get: () => ConnectorSettings;
    set: (patch: ConnectorSettingsPatch) => Promise<ConnectorSettingsResult>;
    restart: () => void;
    stop: () => void;
  };
  /**
   * The printers and spool library it reaches for the hub (ADR-0015, LAN reach): the adapters it
   * runs and the data folder for `sources.json`; none = it reaches none. `pollMs`: the read pace.
   */
  sources?: {
    dataDir: string;
    adapters: IntegrationAdapter[];
    pollMs?: { busy: number; idle: number };
  };
  log?: (line: string) => void;
};

/**
 * The connector's link to its hub (ADR-0014): pairing, then `GET /api/hub/events` held open,
 * reconnected from the cursor after 1 s, doubling up to 30 s. 401 = revoked: the token goes.
 * While online, its device roots are synced and watched (roots.ts), and so are the hub roots (sync.ts).
 */
export function createLink({
  store,
  version,
  os,
  install,
  port,
  onHubVersion,
  updateFailure,
  sync: syncAt,
  presetConfigDir,
  presetHooks,
  slicers: slicerHooks,
  settings,
  sources: sourcesAt,
  log = () => {},
}: Options) {
  let status: LinkStatus = store.token() ? "connecting" : "unpaired";
  let error: string | undefined;
  /** Reached the stream since the last retry. */
  let online = false;
  let running: AbortController | undefined;
  /** Update now came in: the next connect updates even to a version that rolled back. */
  let forceUpdate = false;

  /** The hub's device API (`/api/hub/device/...`) with this device's token. */
  const request: Request = (path, init = {}) =>
    fetch(`${store.get().hubUrl}/api/hub/device${path}`, {
      method: init.method ?? "GET",
      headers: {
        authorization: `Bearer ${store.token()}`,
        ...(init.body !== undefined && { "content-type": "application/json" }),
        ...(init.file && { "content-type": "application/octet-stream" }),
        ...(init.file?.sha256 && {
          "x-file-sha256": init.file.sha256,
          "x-file-mtime": String(init.file.mtimeMs),
        }),
      },
      body: init.file
        ? (Readable.toWeb(init.file.stream) as ReadableStream)
        : init.body === undefined
          ? undefined
          : JSON.stringify(init.body),
      // A large file over a slow link takes its time; a stalled one ends some time.
      signal: AbortSignal.timeout(init.file || init.long ? 30 * 60_000 : 60_000),
      // A stream body needs it (undici); the DOM's RequestInit type doesn't know it.
      duplex: "half",
    } as RequestInit);
  const roots = createRootSync({ request, log, store, dataDir: syncAt?.dataDir });
  const system = createSystemReport({
    request,
    paths: () => [
      ...(syncAt ? [syncAt.dataDir, syncAt.syncDir] : []),
      ...(store.get().sharedFolders ?? []).filter((f) => !f.paused).map((f) => f.path),
    ],
  });
  const sync =
    syncAt &&
    createHubSync({
      request,
      ...syncAt,
      identity: () => linkOf(store.get()),
      log,
    });
  const slicers = createSlicers({ request, store, log, dataDir: syncAt?.dataDir, ...slicerHooks });
  const presetState = syncAt && openPresetState(syncAt.dataDir, () => linkOf(store.get()));
  const presets =
    presetState &&
    createPresetShare({
      request,
      store,
      state: presetState,
      slicers: slicers.described,
      log,
      configDir: presetConfigDir,
    });
  const presetInstall =
    syncAt &&
    presetState &&
    createPresetInstall({
      request,
      store,
      state: presetState,
      slicers: slicers.described,
      dataDir: syncAt.dataDir,
      log,
      configDir: presetConfigDir,
      beforeWrite: () => presets?.flush() ?? Promise.resolve(),
      ...presetHooks,
    });
  const catalog =
    syncAt &&
    createCatalogSend({
      request,
      slicers: slicers.described,
      dataDir: syncAt.dataDir,
      log,
      configDir: presetConfigDir,
    });
  const catalogInstall =
    syncAt &&
    createCatalogInstall({
      request,
      slicers: slicers.described,
      dataDir: syncAt.dataDir,
      log,
      configDir: presetConfigDir,
      ...presetHooks,
    });
  const reply = (requestId: string, body: unknown) =>
    request(`/replies/${requestId}`, { method: "POST", body }).catch(() => {});
  // Starts watching what it was given last time, before the hub answers or without it.
  const sources = sourcesAt && createSourceBridge({ request, log, ...sourcesAt });
  /** A request about a code to change this device's user, with the same errors as pairing. */
  const askWithCode = async <T extends z.ZodType>(path: string, body: unknown, result: T) => {
    const res = await request(path, { method: "POST", body }).catch(() => {
      throw new PairError("unreachable");
    });
    if (res.status === 400) throw new PairError("invalidCode");
    if (res.status === 429) throw new PairError("tooManyAttempts");
    if (res.status === 404) throw new PairError("hubOff");
    const answer = result.safeParse(await res.json().catch(() => null));
    if (!res.ok || !answer.success) throw new PairError("unreachable");
    return answer.data as z.infer<T>;
  };
  /** The machine page's requests; ENOTSUP when this connector has no settings to give (tests). */
  const editSettings = async (
    event: Extract<
      HubEvent,
      {
        type:
          | "connector.settings.get"
          | "connector.settings.set"
          | "connector.restart"
          | "connector.stop";
      }
    >,
  ) => {
    const { requestId } = event;
    if (!settings) return void (await reply(requestId, { ok: false, code: "ENOTSUP" }));
    try {
      if (event.type === "connector.settings.get")
        await reply(requestId, { ok: true, result: settings.get() });
      else if (event.type === "connector.settings.set") {
        const result = await settings.set({ port: event.port, autostart: event.autostart });
        await reply(requestId, { ok: true, result });
      } else {
        // Answered first: the hub's request must not time out on a process that is gone.
        await reply(requestId, { ok: true, result: null });
        if (event.type === "connector.stop") settings.stop();
        else settings.restart();
      }
    } catch (e) {
      log(`settings: ${message(e)}`);
      await reply(requestId, { ok: false, code: "EIO" });
    }
  };
  const toRoots = (event: HubEvent) => {
    roots.handle(event);
    sync?.handle(event);
  };

  const handle = ({ id, data }: SseEvent) => {
    let json: unknown;
    try {
      json = JSON.parse(data);
    } catch {
      return log(`event ${id ?? "request"}: not JSON`);
    }
    const event = hubEventSchema.safeParse(json);
    // A type this version doesn't know is skipped: the connector follows the hub's version.
    // A request has no id: it's live only, never stored or replayed. One it can't carry out is
    // answered at once, so the hub doesn't wait for it.
    if (id === undefined) {
      if (event.success && event.data.type === "device.user") {
        userName = event.data.name;
        return;
      }
      if (event.success && event.data.type === "hub.address") return heard(event.data.url);
      if (
        event.success &&
        (event.data.type === "connector.settings.get" ||
          event.data.type === "connector.settings.set" ||
          event.data.type === "connector.restart" ||
          event.data.type === "connector.stop")
      )
        return void editSettings(event.data);
      if (event.success && event.data.type === "projects.share") {
        store.set({ shareProjects: event.data.on });
        void reply(event.data.requestId, { ok: true, result: null });
        roots.handle({ type: "roots.changed" });
        return;
      }
      if (event.success && event.data.type === "slicer.check")
        return void slicers.check(event.data);
      if (event.success && event.data.type === "slicer.install")
        return void slicers.install(event.data);
      if (event.success && event.data.type === "slicer.remove")
        return void slicers.remove(event.data);
      if (event.success && event.data.type === "slice")
        return void slicers.slice(event.data, (sha) => sync?.copyOf(sha) ?? Promise.resolve(null));
      // The choice its own page offers for a missing sync folder, made on the hub (6.3.0 Step 2).
      if (event.success && event.data.type === "sync.held") {
        const { requestId, rootId, action } = event.data;
        if (!sync) return void reply(requestId, { ok: false, code: "ENOTSUP" });
        void (action === "confirm" ? sync.confirm(rootId) : sync.restore(rootId));
        log(`sync: held deletes in ${rootId}: ${action}, from the hub`);
        return void reply(requestId, { ok: true, result: null });
      }
      if (event.success && event.data.type === "presets.set") {
        store.set({ presetLibraries: event.data.libraries });
        void reply(event.data.requestId, { ok: true, result: null });
        void presets?.start();
        void presetInstall?.start();
        return;
      }
      if (event.success && event.data.type === "catalog.sources") {
        void reply(event.data.requestId, { ok: true, result: null });
        void catalog?.set(event.data.libraries, event.data.dirs);
        return;
      }
      if (event.success && event.data.type === "catalog.install") {
        void reply(event.data.requestId, { ok: true, result: null });
        void catalogInstall?.set(event.data.libraries);
        return;
      }
      if (event.success && event.data.type === "sources.changed") return void sources?.load();
      if (event.success && event.data.type === "sources.read") {
        const { requestId } = event.data;
        if (!sources) return void reply(requestId, { ok: false, code: "ENOTSUP" });
        return void sources.read(event.data, (body) => reply(requestId, body));
      }
      if (event.success && event.data.type === "sources.test") {
        const { requestId } = event.data;
        if (!sources) return void reply(requestId, { ok: false, code: "ENOTSUP" });
        return void sources.test(event.data, (body) => reply(requestId, body));
      }
      if (event.success && event.data.type === "spools.write") {
        const { requestId } = event.data;
        if (!sources) return void reply(requestId, { ok: false, code: "ENOTSUP" });
        return void sources.write(event.data, (body) => reply(requestId, body));
      }
      if (event.success) return toRoots(event.data);
      const requestId = (json as { requestId?: unknown })?.requestId;
      if (typeof requestId === "string" && /^[0-9a-f-]{36}$/i.test(requestId))
        void request(`/replies/${requestId}`, {
          method: "POST",
          body: { ok: false, code: "ENOTSUP" },
        }).catch(() => {});
      return;
    }
    const seq = Number(id);
    if (!Number.isSafeInteger(seq) || seq <= (store.get().cursor ?? 0)) return; // seen already
    if (event.success && event.data.type === "device.renamed")
      store.set({ deviceName: event.data.name, cursor: seq });
    else if (event.success && event.data.type === "device.worker")
      store.set({ sliceWorker: event.data.on, cursor: seq });
    else if (event.success && event.data.type === "folders.set")
      store.set({ sharedFolders: event.data.folders, cursor: seq });
    else store.set({ cursor: seq });
    if (!event.success) return;
    // Reconnecting runs the update first, and reports how it went when the stream opens again.
    if (event.data.type === "connector.update") {
      forceUpdate = true;
      return start();
    }
    toRoots(event.data);
  };

  /** One connection: the health check, then the stream until it ends. Returns the next status. */
  async function once(hub: string, token: string, signal: AbortSignal): Promise<LinkStatus> {
    const health = await fetch(`${hub}/api/health`, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    });
    if (!health.ok) throw new Error(`HTTP ${health.status}`);
    const { version: hubVersion } = z.object({ version: z.string() }).parse(await health.json());
    const force = forceUpdate;
    forceUpdate = false;
    await onHubVersion?.(hubVersion, force);
    const failure = updateFailure?.();

    const quiet = new AbortController();
    let watchdog = setTimeout(() => quiet.abort(new Error("no heartbeat")), WATCHDOG_MS);
    try {
      const res = await fetch(`${hub}/api/hub/events`, {
        signal: AbortSignal.any([signal, quiet.signal]),
        headers: {
          authorization: `Bearer ${token}`,
          accept: "text/event-stream",
          "x-connector-version": version,
          "x-connector-os": os,
          // The address it reached the hub at, for its machine page (6.3.0 Step 7b).
          "x-connector-hub": hub,
          ...(install && { "x-connector-install": install }),
          "x-connector-system": JSON.stringify(systemInfo()),
          ...(port && { "x-connector-port": String(port) }),
          ...(sources && { "x-source-adapters": sources.adapterIds().join(",") }),
          ...(failure && { "x-connector-update": JSON.stringify(failure) }),
          ...(store.get().cursor && { "last-event-id": String(store.get().cursor) }),
        },
      });
      if (res.status === 401) return "revoked";
      if (res.status === 404) return "hubOff";
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      if (signal.aborted) return "offline";
      let libraries: unknown;
      let catalogSources: unknown;
      let dirs: unknown;
      let installs: unknown;
      try {
        libraries = JSON.parse(res.headers.get("x-preset-libraries") ?? "{}");
        catalogSources = JSON.parse(res.headers.get("x-catalog-sources") ?? "{}");
        dirs = JSON.parse(res.headers.get("x-catalog-dirs") ?? "{}");
        installs = JSON.parse(res.headers.get("x-catalog-install") ?? "{}");
      } catch {}
      store.set({
        sliceWorker: res.headers.get("x-slice-worker") === "1",
        presetLibraries: z.record(z.string(), presetSwitchesSchema).catch({}).parse(libraries),
        // A hub before 5.5.0 doesn't say: it shares.
        shareProjects: res.headers.get("x-share-projects") !== "0",
      });
      const moveTo = res.headers.get("x-hub-address");
      if (moveTo) heard(moveTo);
      const owner = res.headers.get("x-device-user");
      userName = owner ? decodeURIComponent(owner) : undefined;
      status = "online";
      online = true;
      error = undefined;
      log(`online at ${hub}`);
      void roots.start(true);
      void sync?.start();
      void system.start();
      // Its slicers first: they say which folders to watch.
      void slicers.refresh().then(() => {
        if (signal.aborted || quiet.signal.aborted) return;
        void presets?.start();
        void presetInstall?.start();
        void catalog?.set(
          catalogSourcesSchema.catch({}).parse(catalogSources),
          catalogDirsSchema.catch({}).parse(dirs),
        );
        void catalogInstall?.set(catalogSourcesSchema.catch({}).parse(installs));
      });
      void slicers.prune();
      void sources?.load();
      void loadBranding(hub, token, signal);
      const parse = sseParser(handle);
      const text = new TextDecoder();
      for await (const chunk of res.body) {
        clearTimeout(watchdog);
        watchdog = setTimeout(() => quiet.abort(new Error("no heartbeat")), WATCHDOG_MS);
        parse(text.decode(chunk, { stream: true }));
      }
      return "offline";
    } finally {
      clearTimeout(watchdog);
      roots.stop();
      system.stop();
      sync?.stop();
      presets?.stop();
      presetInstall?.stop();
      catalog?.stop();
      catalogInstall?.stop();
    }
  }

  /** The hub user this device acts as: told on every connect, and when it changes (`device.user`). */
  let userName: string | undefined;
  /** The hub's name, show-name switch, logo and favicon (settings any paired device may read), for the status page. */
  type Image = { type: string; data: Buffer };
  let branding: { name?: string; showName?: boolean; logo?: Image; favicon?: Image } = {};
  async function loadBranding(hub: string, token: string, signal: AbortSignal) {
    const get = (path: string) =>
      fetch(`${hub}/api/${path}`, {
        headers: { authorization: `Bearer ${token}` },
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
      });
    // Only the image types the hub accepts, so the status page never serves anything else.
    const image = async (kind: "logo" | "favicon"): Promise<Image | undefined> => {
      const res = await get(`branding/${kind}`);
      const type = res.headers.get("content-type") ?? "";
      return res.ok && /^image\/(png|jpeg|webp)$/.test(type)
        ? { type, data: Buffer.from(await res.arrayBuffer()) }
        : undefined;
    };
    try {
      const prefs = await get("preferences");
      const values = prefs.ok
        ? ((await prefs.json()) as { values?: { appName?: string; brandShowName?: boolean } })
            .values
        : undefined;
      branding = {
        name: values?.appName || undefined,
        showName: values?.brandShowName !== false,
        logo: await image("logo"),
        favicon: await image("favicon"),
      };
    } catch {} // keeps what it had; the page falls back to the connector name
  }

  /** Announced addresses that led to a hub that doesn't know this device: not tried again this run. */
  const refused = new Set<string>();
  /** An address the hub announced (`hub.address`, `X-Hub-Address`): tried first from the next connect. */
  const heard = (url: string) => {
    const patch = announced(store.get(), url, refused);
    if (!patch) return;
    store.set(patch);
    log(`the hub announced a new address: ${patch.nextHubUrls[0]}`);
  };

  /**
   * Whether `hub` is this device's hub: it answers `/api/health`, and `/api/hub/device/me` knows the
   * token as this device. Nothing is changed.
   */
  async function check(
    hub: string,
    token: string,
    signal?: AbortSignal,
  ): Promise<"ok" | Exclude<HubAddressErrorCode, "badUrl">> {
    const within = () =>
      signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000);
    try {
      const health = await fetch(`${hub}/api/health`, { signal: within() });
      const body = (await health.json().catch(() => null)) as { status?: unknown } | null;
      if (!health.ok || body?.status !== "ok") return "unreachable";
      const me = await fetch(`${hub}/api/hub/device/me`, {
        headers: { authorization: `Bearer ${token}` },
        signal: within(),
      });
      if (me.status === 401) return "unknownDevice";
      if (me.status === 404) return "hubOff";
      const answer = deviceMeSchema.safeParse(await me.json().catch(() => null));
      if (!me.ok || !answer.success) return "unreachable";
      return answer.data.id === store.get().deviceId ? "ok" : "unknownDevice";
    } catch {
      return "unreachable";
    }
  }

  /**
   * The announced addresses, newest first, before the one in use: the first that is this device's
   * hub becomes the one in use, and the older ones go. One that leads to another hub is dropped,
   * never the pairing (hubUrls.ts).
   */
  async function tryAnnounced(token: string, signal: AbortSignal) {
    for (const hub of store.get().nextHubUrls ?? []) {
      const result = await check(hub, token, signal);
      if (signal.aborted) return;
      if (result === "ok") {
        const patch = answered(store.get(), hub);
        if (patch) store.set(patch);
        return log(`the hub answered at ${hub}: using it from now on`);
      }
      if (result === "unknownDevice") {
        refused.add(hub);
        store.set({ nextHubUrls: (store.get().nextHubUrls ?? []).filter((u) => u !== hub) });
        log(`${hub} is not this device's hub; dropped it`);
      }
    }
  }

  async function run(signal: AbortSignal) {
    for (let delay = 1000; !signal.aborted; delay = Math.min(delay * 2, MAX_DELAY_MS)) {
      const token = store.token();
      if (!token || !store.get().hubUrl) {
        status = "unpaired";
        return;
      }
      if (store.get().nextHubUrls?.length) await tryAnnounced(token, signal);
      if (signal.aborted) return;
      const hub = store.get().hubUrl as string;
      let next: LinkStatus = "offline";
      let failure: string | undefined;
      try {
        next = await once(hub, token, signal);
      } catch (e) {
        failure = message(e);
      }
      // Stopped or restarted meanwhile: a newer run owns the state now.
      if (signal.aborted) return;
      status = next;
      error = failure;
      log(`${status}${error ? `: ${error}` : ""}`);
      if (status === "revoked") {
        branding = {};
        sources?.forget();
        return store.forget();
      }
      // It was online this round: a drop starts the backoff over.
      if (online) delay = 1000;
      online = false;
      await sleep(status === "hubOff" ? HUB_OFF_DELAY_MS : delay, signal);
    }
  }

  const start = () => {
    running?.abort();
    running = new AbortController();
    void run(running.signal);
  };

  return {
    start,
    close: () => {
      running?.abort();
      roots.stop();
      system.stop();
      sync?.stop();
      presets?.stop();
      presetInstall?.stop();
      catalog?.stop();
      catalogInstall?.stop();
      sources?.stop();
    },
    state: () => ({ status, error }),
    branding: () => branding,
    userName: () => userName,
    /**
     * Unpair from this side: the hub is told to remove this device (6.3.0 Step 7c), then the token
     * and state go and the stream closes. Resolves `false` when the hub couldn't be reached (or
     * `tellHub` is off, for a hub that moved or doesn't know the device): the unpair still happens,
     * and the hub lists the device offline until an admin revokes it.
     */
    async unpair({ tellHub = true }: { tellHub?: boolean } = {}) {
      const told = tellHub && (await removeFromHub(store));
      running?.abort();
      roots.stop();
      system.stop();
      sync?.stop();
      presets?.stop();
      presetInstall?.stop();
      catalog?.stop();
      catalogInstall?.stop();
      sources?.forget();
      store.forget();
      branding = {};
      userName = undefined;
      status = "unpaired";
      error = undefined;
      online = false;
      log(told ? "unpaired, removed from the hub" : "unpaired");
      return told;
    },
    roots,
    sync,
    slicers,
    sources,
    /** Who a code would change this device's user to; the code stays unused. */
    checkUser: (code: string) => askWithCode("/user/check", { code }, deviceUserPreviewSchema),

    /** Changes this device's user with a code from the hub; its token and everything else stay. */
    async changeUser(code: string, projects: DeviceUserChange["projects"]) {
      const result = await askWithCode("/user", { code, projects }, deviceUserResultSchema);
      userName = result.userName;
      log(`now acts as ${result.userName}`);
      return result;
    },

    /** Exchanges a pairing code for a device token, then connects. */
    async pair(hubUrl: string, code: string, name: string) {
      const hub = normalizeHubUrl(hubUrl);
      if (!hub) throw new PairError("badUrl");
      const res = await fetch(`${hub}/api/hub/pair`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, name, os, connectorVersion: version, install }),
        signal: AbortSignal.timeout(15_000),
      }).catch(() => {
        throw new PairError("unreachable");
      });
      if (res.status === 401 || res.status === 400) throw new PairError("invalidCode");
      if (res.status === 429) throw new PairError("tooManyAttempts");
      if (res.status === 404) throw new PairError("hubOff");
      const result = pairResultSchema.safeParse(await res.json().catch(() => null));
      if (!res.ok || !result.success) throw new PairError("unreachable");
      const { token, deviceId } = result.data;
      store.set({
        hubUrl: hub,
        nextHubUrls: [],
        link: `${hub}|${deviceId}`,
        deviceId,
        // A replace code keeps the hub's name (6.3.0 Step 7d).
        deviceName: result.data.name ?? name,
        cursor: 0,
        token,
      });
      log(`paired with ${hub}`);
      status = "connecting";
      error = undefined;
      start();
    },

    /**
     * Reach the hub at another address, keeping the pairing (6.3.0 Step 7b): the hub moved, or got
     * a new address, before this connector heard it. Only once a hub there knows this device's
     * token (the same hub, or one restored from its backup); then it reconnects there.
     */
    async changeHub(hubUrl: string) {
      const hub = normalizeHubUrl(hubUrl);
      if (!hub) throw new HubAddressError("badUrl");
      const token = store.token();
      if (!token) throw new HubAddressError("unknownDevice");
      const result = await check(hub, token);
      if (result !== "ok") throw new HubAddressError(result);
      refused.delete(hub);
      store.set({ ...answered(store.get(), hub), nextHubUrls: [] });
      log(`now reaches the hub at ${hub}`);
      status = "connecting";
      error = undefined;
      start();
    },
  };
}

export type Link = ReturnType<typeof createLink>;
