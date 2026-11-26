import { mkdirSync, readFileSync } from "node:fs";
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { hostname } from "node:os";
import type { DeviceSyncState, DeviceUserPreview } from "@3d-maker-suite/core";
import {
  openFolder,
  startUninstall,
  type UninstallChoices,
  uninstallCommand,
} from "@3d-maker-suite/host";
import {
  HubAddressError,
  type HubAddressErrorCode,
  type Link,
  type LinkStatus,
  PairError,
  type PairErrorCode,
} from "./hub.ts";
import { hubOrigins } from "./hubUrls.ts";
import { ICON_SVG } from "./icon.ts";
import { LOGO_SVG } from "./logo.ts";
import type { Store } from "./state.ts";
import { RESTART, type Updater } from "./update.ts";

type Messages = { [k: string]: string | Messages };
const en: Messages = JSON.parse(
  readFileSync(new URL("./locales/en/connector.json", import.meta.url), "utf8"),
);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const plurals = new Intl.PluralRules("en");

/**
 * A `connector:` key from locales/en as HTML, `{{name}}` filled in and escaped. A `count` picks the
 * plural form (`key_one`, `key_other`). Only EN ships.
 */
export function t(key: string, vars: Record<string, string | number> = {}) {
  let text: string | Messages | undefined = en;
  const path = key.replace(/^connector:/, "").split(".");
  if (typeof vars.count === "number") path.push(`${path.pop()}_${plurals.select(vars.count)}`);
  for (const k of path) text = typeof text === "object" ? text[k] : undefined;
  if (typeof text !== "string") return esc(key);
  return esc(text).replace(/\{\{(\w+)\}\}/g, (_, k: string) =>
    esc(typeof vars[k] === "number" ? vars[k].toLocaleString("en") : (vars[k] ?? "")),
  );
}

// Literal keys, so the i18n check sees them.
const STATES: Record<Exclude<LinkStatus, "unpaired" | "revoked">, string> = {
  connecting: "connector:status.states.connecting",
  online: "connector:status.states.online",
  offline: "connector:status.states.offline",
  hubOff: "connector:status.states.hubOff",
};
const SYNC_STATES: Record<DeviceSyncState["state"], string> = {
  idle: "connector:sync.states.idle",
  syncing: "connector:sync.states.syncing",
  paused: "connector:sync.states.paused",
  error: "connector:sync.states.error",
};
const PAIR_ERRORS: Record<PairErrorCode, string> = {
  badUrl: "connector:pair.errors.badUrl",
  unreachable: "connector:pair.errors.unreachable",
  invalidCode: "connector:pair.errors.invalidCode",
  tooManyAttempts: "connector:pair.errors.tooManyAttempts",
  hubOff: "connector:pair.errors.hubOff",
};
// A user change has no address to get wrong.
const USER_ERRORS: Record<PairErrorCode, string> = {
  badUrl: "connector:user.errors.unreachable",
  unreachable: "connector:user.errors.unreachable",
  invalidCode: "connector:user.errors.invalidCode",
  tooManyAttempts: "connector:user.errors.tooManyAttempts",
  hubOff: "connector:user.errors.hubOff",
};

const HUB_ERRORS: Record<HubAddressErrorCode, string> = {
  badUrl: "connector:hub.errors.badUrl",
  unreachable: "connector:hub.errors.unreachable",
  hubOff: "connector:hub.errors.hubOff",
  unknownDevice: "connector:hub.errors.unknownDevice",
};

/**
 * The page's own requests only. Host must be ours, so a DNS-rebinding site can't reach it; a POST
 * must come from this page (Origin), or any website could pair the connector with its own hub.
 */
export function allowed(method: string | undefined, headers: IncomingHttpHeaders, port: number) {
  const ours = [`127.0.0.1:${port}`, `localhost:${port}`];
  if (!ours.includes(headers.host ?? "")) return false;
  return method === "GET" || ours.some((h) => headers.origin === `http://${h}`);
}

const openDir = (dir: string) => void openFolder(dir).catch(() => {});

/** The slim local page (ADR-0021); `/` sends a paired connector to its machine page on the hub. */
const HOME = "/local";

async function readForm(req: IncomingMessage) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10_000) throw new Error("form too large");
  }
  return new URLSearchParams(body);
}

const CSS = `
:root { color-scheme: light dark; --bg: #f4f5f8; --fg: #1b1b1f; --muted: #5d5d66; --card: #fff;
  --line: #dcdce1; --accent: #2457d6; --on-accent: #fff; --ok: #19734a; --warn: #9a5b00; --bad: #b42318;
  --shadow: 0 1px 2px rgb(16 24 40 / .06), 0 1px 3px rgb(16 24 40 / .08); }
@media (prefers-color-scheme: dark) { :root { --bg: #101013; --fg: #ececf1; --muted: #a3a3ad;
  --card: #1a1a1f; --line: #2f2f37; --accent: #7aa2ff; --on-accent: #101013; --ok: #4cc38a; --warn: #f0b04a;
  --bad: #ff8a80; --shadow: none; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.5 system-ui, sans-serif; }
main { max-width: 36rem; margin: 0 auto; padding: 1.5rem 1rem 3rem; display: grid; gap: 1rem; }
header { display: flex; align-items: center; gap: .75rem; padding: .5rem 0 .25rem; }
header:has(.alone) { justify-content: center; }
.mark { height: 2.25rem; max-width: 8rem; object-fit: contain; flex: none; }
.mark.alone { max-width: 100%; flex: 0 1 auto; min-width: 0; }
.sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden;
  clip-path: inset(50%); white-space: nowrap; border: 0; }
h1 { font-size: 1.25rem; margin: 0; } h2 { font-size: 1.05rem; margin: 0 0 .5rem; } h3 { font-size: 1rem; margin: 1rem 0 .25rem; }
section { background: var(--card); border: 1px solid var(--line); border-radius: 1rem; padding: 1.25rem; box-shadow: var(--shadow); }
dl { display: grid; grid-template-columns: max-content 1fr; gap: .6rem 1.25rem; margin: 0 0 1rem; }
dt { color: var(--muted); } dd { margin: 0; overflow-wrap: anywhere; }
@media (max-width: 30rem) { dl { grid-template-columns: 1fr; gap: 0; } dd { margin-bottom: .6rem; } }
label { display: block; font-weight: 600; margin-top: 1rem; }
input { width: 100%; font: inherit; padding: .55rem .7rem; margin-top: .25rem; border: 1px solid var(--line);
  border-radius: .6rem; background: var(--bg); color: var(--fg); }
fieldset { border: 0; padding: 0; margin: 1rem 0 0; } legend { font-weight: 600; padding: 0; }
label.choice { font-weight: 400; margin-top: .25rem; } label.choice input { width: auto; margin: 0 .5rem 0 0; }
small, .muted { color: var(--muted); font-size: .875rem; }
button { font: inherit; font-weight: 600; padding: .5rem 1rem; border-radius: .6rem; border: 1px solid transparent;
  background: var(--accent); color: var(--on-accent); cursor: pointer; margin-top: 1rem; min-height: 2.5rem; }
button:hover { filter: brightness(1.08); }
button.secondary, button.danger { background: transparent; }
button.secondary { color: var(--fg); border-color: var(--line); }
button.danger { color: var(--bad); border-color: var(--bad); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
a { color: var(--accent); }
.pill { display: inline-block; padding: .05rem .65rem; border-radius: 999px; font-weight: 600; font-size: .875rem;
  border: 1px solid currentColor; }
.online { color: var(--ok); } .connecting, .hubOff { color: var(--warn); } .offline, .error { color: var(--bad); }
.row { display: flex; flex-wrap: wrap; gap: .75rem; align-items: center; }
.actions { display: flex; flex-wrap: wrap; gap: .75rem; align-items: center; margin-top: .5rem; }
.actions form, .row form { margin: 0; }
.divider { border-top: 1px solid var(--line); margin-top: 1.25rem; padding-top: .25rem; }
ul { padding-left: 1.25rem; } li.row { justify-content: space-between; }
`;

type Options = {
  link: Link;
  store: Store;
  updater: Pick<Updater, "state">;
  version: string;
  syncDir: string;
  open?: (dir: string) => void;
  /** Ends the connector; RESTART asks the launcher to start it again. */
  exit?: (code: number) => void;
  /** Whether this install can remove itself (6.3.0 Step 7c); not a source or Docker one. */
  removable?: () => boolean;
  /** Starts the removal (install.sh --uninstall, or the Windows uninstaller); false if it can't. */
  uninstall?: (choices: UninstallChoices) => Promise<boolean>;
};

/**
 * The connector's own page (ADR-0021), 127.0.0.1 only: the pair screen, or the slim local page for a
 * hub that can't be reached and for what only works here. Its settings are on the hub's machine page.
 */
export function createStatusPage({
  link,
  store,
  updater,
  version,
  syncDir,
  open = openDir,
  exit = (code) => process.exit(code),
  removable = () => !!uninstallCommand(process.env.APP_HOME_DIR, {}),
  uninstall = (choices) => startUninstall(process.env.APP_HOME_DIR, choices),
}: Options) {
  /** This machine's page on the hub; undefined until paired. */
  const machineUrl = () => {
    const { hubUrl, deviceId } = store.get();
    if (!hubUrl || !deviceId) return undefined;
    try {
      const base = hubUrl.endsWith("/") ? hubUrl : `${hubUrl}/`;
      return new URL(`hub/devices/${encodeURIComponent(deviceId)}`, base).href;
    } catch {
      return undefined;
    }
  };
  const hubHost = (url: string) => {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  };

  // Restart and stop the connector's own server; on the pair screen too, where nothing else is left to do.
  const controls = (unpair: boolean) => `<div class="actions divider">
<form method="post" action="/restart"><button type="submit" class="secondary">${t("connector:status.restart")}</button></form>
<form method="get" action="/stop"><button type="submit" class="danger">${t("connector:status.stop")}</button></form>
${unpair ? `<form method="get" action="/unpair"><button type="submit" class="danger">${t("connector:status.unpair")}</button></form>` : ""}
${removable() ? `<form method="get" action="/remove"><button type="submit" class="danger">${t("connector:status.remove")}</button></form>` : ""}
</div>`;

  const pairForm = (error?: PairErrorCode, form?: URLSearchParams) => {
    const state = store.get();
    const value = (k: string, fallback = "") => esc(form?.get(k) ?? fallback);
    return `<section aria-labelledby="pair">
<h2 id="pair">${t("connector:pair.title")}</h2>
${link.state().status === "revoked" ? `<p class="error" role="alert">${t("connector:pair.revoked")}</p>` : ""}
<p class="muted">${t("connector:pair.intro")}</p>
${error ? `<p class="error" role="alert">${t(PAIR_ERRORS[error])}</p>` : ""}
<form method="post" action="/pair">
<label for="hub">${t("connector:pair.hubUrl")}</label>
<input id="hub" name="hub" type="url" required aria-describedby="hub-hint" value="${value("hub", state.hubUrl)}">
<small id="hub-hint">${t("connector:pair.hubUrlHint")}</small>
<label for="code">${t("connector:pair.code")}</label>
<input id="code" name="code" required maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false">
<label for="name">${t("connector:pair.name")}</label>
<input id="name" name="name" required maxlength="100" value="${value("name", state.deviceName ?? hostname())}">
<button type="submit">${t("connector:pair.submit")}</button>
</form>
${controls(false)}
</section>`;
  };

  const statusView = (status: keyof typeof STATES, error?: string) => {
    const state = store.get();
    const update = updater.state();
    const roots = link.roots.state();
    const note = (html: string) => `<p class="muted" role="status">${html}</p>`;
    return `<section>
<dl>
<dt>${t("connector:status.hub")}</dt><dd><a href="${esc(state.hubUrl ?? "")}">${esc(state.hubUrl ?? "")}</a><br><a href="/hub">${t("connector:hub.change")}</a></dd>
<dt>${t("connector:status.device")}</dt><dd>${esc(state.deviceName ?? "")}</dd>
${link.userName() ? `<dt>${t("connector:status.user")}</dt><dd>${esc(link.userName() ?? "")}<br><a href="/user">${t("connector:user.change")}</a></dd>` : ""}
<dt>${t("connector:status.state")}</dt><dd><span class="pill ${status}">${t(STATES[status])}</span></dd>
<dt>${t("connector:status.version")}</dt><dd>${esc(version)}</dd>
<dt>${t("connector:status.syncFolder")}</dt><dd>${esc(syncDir)}</dd>
<dt>${t("connector:status.roots")}</dt><dd>${roots.watching}</dd>
</dl>
${error ? `<p class="error">${t("connector:status.lastError", { error })}</p>` : ""}
${roots.error ? `<p class="error">${t("connector:status.rootsError", { error: roots.error })}</p>` : ""}
${update.failed ? note(t("connector:status.updateFailed", { version: update.failed, current: version })) : ""}
${update.error ? note(t("connector:status.updateError", { error: update.error })) : ""}
${update.hubOlder ? note(t("connector:status.hubOlder")) : ""}
${update.pull ? note(t("connector:status.updateDocker", { version: update.pull })) : ""}
<div class="actions">
<form method="post" action="/open-folder"><button type="submit">${t("connector:status.openFolder")}</button></form>
${status === "online" ? `<a href="${esc(machineUrl() ?? "")}">${t("connector:status.openHub")}</a>` : ""}
</div>
${status === "offline" ? note(t("connector:status.hubUnreachable", { hub: hubHost(state.hubUrl ?? "") })) : ""}
${controls(true)}
<p class="muted">${t("connector:status.manage")}</p>
</section>
${syncView()}`;
  };

  // The hub roots' sync; held deletes ask here, nowhere else.
  const syncView = () => {
    const s = link.sync?.state();
    if (!s) return "";
    const held = s.held
      .map(
        (h) => `<div role="alert">
<p class="error">${t("connector:sync.held", { count: h.files, root: h.name })}</p>
<div class="row">
<form method="post" action="/sync/confirm"><input type="hidden" name="root" value="${esc(h.rootId)}"><button type="submit" class="danger">${t("connector:sync.confirm")}</button></form>
<form method="post" action="/sync/restore"><input type="hidden" name="root" value="${esc(h.rootId)}"><button type="submit">${t("connector:sync.restore")}</button></form>
</div>
</div>`,
      )
      .join("\n");
    return `<section aria-labelledby="sync">
<h2 id="sync">${t("connector:sync.title")}</h2>
<p class="muted">${t("connector:sync.intro")}</p>
<dl>
<dt>${t("connector:sync.state")}</dt><dd class="${s.state === "idle" ? "online" : s.state === "syncing" ? "connecting" : "error"}">${t(SYNC_STATES[s.state])}${s.pending ? ` · ${t("connector:sync.pending", { count: s.pending })}` : ""}</dd>
<dt>${t("connector:sync.files")}</dt><dd>${s.files.toLocaleString("en")}</dd>
</dl>
${s.error ? `<p class="error">${t("connector:sync.error", { error: s.error })}</p>` : ""}
${held}
</section>`;
  };

  // No login here, so the user only changes with a code from the hub. Its own page: the status view's refresh would wipe a code being typed.
  const userForm = (error?: PairErrorCode, form?: URLSearchParams) => {
    const stay = form?.get("projects") === "stay";
    return `<section aria-labelledby="change-user">
<h2 id="change-user">${t("connector:user.change")}</h2>
<p class="muted">${t("connector:user.intro")}</p>
${error ? `<p class="error" role="alert">${t(USER_ERRORS[error])}</p>` : ""}
<form method="post" action="/user">
<label for="code">${t("connector:user.code")}</label>
<input id="code" name="code" required maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false">
<fieldset>
<legend>${t("connector:user.projects")}</legend>
<label class="choice"><input type="radio" name="projects" value="move"${stay ? "" : " checked"}>${t("connector:user.move")}</label>
<label class="choice"><input type="radio" name="projects" value="stay" aria-describedby="stay-hint"${stay ? " checked" : ""}>${t("connector:user.stay")}</label>
<small id="stay-hint">${t("connector:user.stayHint")}</small>
</fieldset>
<div class="actions">
<button type="submit">${t("connector:user.continue")}</button>
<a href="${HOME}">${t("connector:user.cancel")}</a>
</div>
</form>
</section>`;
  };

  const userConfirm = (preview: DeviceUserPreview, code: string, projects: "move" | "stay") => {
    const { userName: name, currentUserName: from, projects: count } = preview;
    const what = !count
      ? t("connector:user.noProjects")
      : projects === "move"
        ? t("connector:user.willMove", { count, name })
        : t("connector:user.willStay", { count });
    return `<section aria-labelledby="confirm-user">
<h2 id="confirm-user">${t("connector:user.confirmTitle", { name })}</h2>
<p>${t("connector:user.from", { from, to: name })}</p>
<p>${what}</p>
<form method="post" action="/user/confirm">
<input type="hidden" name="code" value="${esc(code)}">
<input type="hidden" name="projects" value="${projects}">
<div class="actions">
<button type="submit">${t("connector:user.change")}</button>
<a href="${HOME}">${t("connector:user.cancel")}</a>
</div>
</form>
</section>`;
  };

  // The hub moved before this connector heard its new address (6.3.0 Step 7b). Its own page, like
  // Change user: the status view's refresh would wipe an address being typed.
  const hubForm = (error?: HubAddressErrorCode, typed?: string) => {
    const value = esc(typed ?? store.get().hubUrl ?? "");
    const unknown =
      error === "unknownDevice"
        ? `<form method="post" action="/hub/pair"><input type="hidden" name="hub" value="${value}"><button type="submit" class="secondary">${t("connector:hub.pairAgain")}</button></form>`
        : "";
    return `<section aria-labelledby="change-hub">
<h2 id="change-hub">${t("connector:hub.change")}</h2>
<p class="muted">${t("connector:hub.intro")}</p>
${error ? `<p class="error" role="alert">${t(HUB_ERRORS[error])}</p>` : ""}
${unknown}
<form method="post" action="/hub">
<label for="hub">${t("connector:pair.hubUrl")}</label>
<input id="hub" name="hub" type="url" required aria-describedby="hub-hint" value="${value}">
<small id="hub-hint">${t("connector:pair.hubUrlHint")}</small>
<div class="actions">
<button type="submit">${t("connector:hub.submit")}</button>
<a href="${HOME}">${t("connector:hub.cancel")}</a>
</div>
</form>
</section>`;
  };

  // Stop takes the device offline for the hub, so it asks first.
  const stopForm = `<section aria-labelledby="stop">
<h2 id="stop">${t("connector:stop.title")}</h2>
<p>${t("connector:stop.body")}</p>
<div class="row">
<form method="post" action="/stop"><button type="submit" class="danger">${t("connector:stop.confirm")}</button></form>
<a href="${HOME}">${t("connector:stop.cancel")}</a>
</div>
</section>`;
  /**
   * Why the sync folders can't be deleted yet (6.3.0 Step 7c): changes still waiting, or no way to
   * tell. Nothing waits for a hub when unpaired. Changes are counted as the sync reports them, which
   * is per change, not per file.
   */
  const syncBlock = () => {
    if (!store.token()) return undefined;
    const s = link.sync?.state();
    const waiting = (s?.pending ?? 0) + (s?.held.reduce((n, h) => n + h.files, 0) ?? 0);
    if (waiting) return t("connector:remove.syncWaiting", { count: waiting });
    if (s?.state === "error") return t("connector:remove.syncError");
    if (link.state().status !== "online") return t("connector:remove.syncUnknown");
    return undefined;
  };

  const removeForm = () => {
    const blocked = syncBlock();
    return `<section aria-labelledby="remove">
<h2 id="remove">${t("connector:remove.title")}</h2>
<p>${t("connector:remove.body")}</p>
<form method="post" action="/remove">
<label class="choice"><input type="checkbox" name="data" value="1" aria-describedby="data-hint">${t("connector:remove.data")}</label>
<small id="data-hint">${t("connector:remove.dataHint")}</small>
<label class="choice"><input type="checkbox" name="sync" value="1" aria-describedby="sync-hint"${blocked ? " disabled" : ""}>${t("connector:remove.sync")}</label>
<small id="sync-hint">${blocked ?? t("connector:remove.syncHint", { folder: syncDir })}</small>
<div class="actions">
<button type="submit" class="danger">${t("connector:remove.confirm")}</button>
<a href="${HOME}">${t("connector:remove.cancel")}</a>
</div>
</form>
</section>`;
  };
  // Unpair tells the hub to drop this device and clears the token and state here. Offline, it only does the second.
  const unpairForm = `<section aria-labelledby="unpair">
<h2 id="unpair">${t("connector:unpair.title")}</h2>
<p>${t("connector:unpair.body")}</p>
<div class="row">
<form method="post" action="/unpair"><button type="submit" class="danger">${t("connector:unpair.confirm")}</button></form>
<a href="${HOME}">${t("connector:unpair.cancel")}</a>
</div>
</section>`;
  const note = (html: string) => `<section><p role="status">${html}</p></section>`;

  /**
   * The header mark, the same four cases as the hub's sidebar (`brandMark` in the web app, keep them
   * in step). With the name hidden the `<h1>` stays for screen readers and the tab, visually hidden.
   */
  const header = (title: string) => {
    // Nothing loaded (unpaired, hub unreachable) is icon + the connector's own name, as before.
    const { showName = true, logo } = link.branding();
    const src = logo
      ? `/branding/logo?v=${logo.data.length}`
      : showName
        ? "/icon.svg"
        : "/logo.svg";
    if (showName) return `<header><img class="mark" src="${src}" alt=""><h1>${title}</h1></header>`;
    return `<header><img class="mark alone" src="${src}" alt=""><h1 class="sr-only">${title}</h1></header>`;
  };

  const page = (body: string, refresh: boolean) => {
    const { name, favicon } = link.branding();
    const title = name ? t("connector:appNameOf", { name }) : t("connector:appName");
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${refresh ? `<meta http-equiv="refresh" content="5; url=${HOME}">` : ""}
${favicon ? `<link rel="icon" href="/branding/favicon?v=${favicon.data.length}">` : `<link rel="icon" href="/icon.svg">`}
<title>${title}</title>
<style>${CSS}</style>
</head>
<body><main>
${header(title)}
${body}
</main></body>
</html>`;
  };

  const render = (error?: PairErrorCode, form?: URLSearchParams) => {
    const { status: s, error: e } = link.state();
    // Refreshes only the status view, so it never wipes what someone is typing.
    return s === "unpaired" || s === "revoked"
      ? page(pairForm(error, form), false)
      : page(statusView(s, e), true);
  };

  /**
   * Where the icon and the launcher land (they open `/`): paired and the hub online, this machine's
   * page there; paired otherwise, the local page; else the pair screen. The launcher opens it as
   * soon as /api/health answers, so a stream still connecting gets a few seconds first.
   */
  const entry = async () => {
    let { status } = link.state();
    for (let i = 0; status === "connecting" && i < 30; i++) {
      await new Promise((r) => setTimeout(r, 100));
      ({ status } = link.state());
    }
    if (status === "unpaired" || status === "revoked") return undefined;
    return (status === "online" && machineUrl()) || HOME;
  };

  /**
   * The device id, the only answer another origin may read (ADR-0014): the hub's project page asks
   * which device it runs beside. CORS only for the hub this connector is paired with; it changes
   * nothing, and the hub still checks the device is the user's.
   */
  const answerWhoami = (req: IncomingMessage, res: ServerResponse) => {
    const { deviceId } = store.get();
    // The address in use, and the ones the hub announced (it may be opened at its new one already).
    const origin = req.headers.origin;
    const hub = origin && hubOrigins(store.get()).includes(origin) ? origin : undefined;
    const headers: Record<string, string> = { vary: "origin", "cache-control": "no-store" };
    if (hub)
      Object.assign(headers, {
        "access-control-allow-origin": hub,
        "access-control-allow-methods": "GET",
        "access-control-allow-private-network": "true",
      });
    if (req.method === "OPTIONS") return res.writeHead(204, headers).end();
    if (!deviceId || !store.token()) return res.writeHead(404, headers).end();
    res.writeHead(200, { ...headers, "content-type": "application/json" });
    res.end(JSON.stringify({ id: deviceId }));
  };

  return createServer(async (req, res) => {
    const send = (code: number, type: string, body: string) =>
      res.writeHead(code, { "content-type": type, "cache-control": "no-store" }).end(body);
    const html = "text/html; charset=utf-8";
    const back = (location = HOME) => res.writeHead(303, { location }).end();
    const path = new URL(req.url ?? "/", "http://x").pathname;
    // whoami's preflight is a read like its GET: any Origin may ask, the Host must still be ours.
    const whoami = path === "/api/whoami" && (req.method === "GET" || req.method === "OPTIONS");
    if (!allowed(whoami ? "GET" : req.method, req.headers, req.socket.localPort ?? 0))
      return send(403, "text/plain", "Forbidden");
    try {
      if (whoami) return answerWhoami(req, res);
      if (req.method === "GET" && path === "/api/health")
        return send(200, "application/json", JSON.stringify({ status: "ok", version }));
      if (req.method === "GET" && (path === "/branding/logo" || path === "/branding/favicon")) {
        const logo = link.branding()[path === "/branding/logo" ? "logo" : "favicon"];
        if (!logo) return send(404, "text/plain", "Not found");
        return res
          .writeHead(200, { "content-type": logo.type, "x-content-type-options": "nosniff" })
          .end(logo.data);
      }
      if (req.method === "GET" && path === "/icon.svg") return send(200, "image/svg+xml", ICON_SVG);
      if (req.method === "GET" && path === "/logo.svg") return send(200, "image/svg+xml", LOGO_SVG);
      if (req.method === "GET" && path === "/") {
        const to = await entry();
        return to ? back(to) : send(200, html, render());
      }
      if (req.method === "GET" && path === HOME) return send(200, html, render());
      if (req.method === "POST" && path === "/pair") {
        const form = await readForm(req);
        const name = form.get("name")?.trim() || hostname();
        try {
          await link.pair(form.get("hub") ?? "", form.get("code") ?? "", name);
        } catch (e) {
          if (e instanceof PairError) return send(400, html, render(e.code, form));
          throw e;
        }
        // To the entry: a fresh pair lands on the hub.
        return back("/");
      }
      if (req.method === "GET" && path === "/stop") return send(200, html, page(stopForm, false));
      if (req.method === "GET" && path === "/unpair")
        return send(200, html, page(unpairForm, false));
      if (req.method === "POST" && path === "/unpair") {
        const told = await link.unpair();
        return send(
          200,
          html,
          page(note(t(told ? "connector:unpair.done" : "connector:unpair.notTold")), true),
        );
      }
      if (path === "/remove") {
        if (!removable())
          return send(404, html, page(note(t("connector:remove.unavailable")), false));
        if (req.method === "GET") return send(200, html, page(removeForm(), false));
        if (req.method === "POST") {
          const form = await readForm(req);
          // The sync box counts only if nothing is waiting; the page greys it, this is the check.
          const choices = {
            deleteData: form.get("data") === "1",
            deleteSync: form.get("sync") === "1" && !syncBlock(),
          };
          const told = await link.unpair();
          if (!(await uninstall(choices)))
            return send(409, html, page(note(t("connector:remove.unavailable")), false));
          // The answer goes out first; the script waits for this process to end.
          res.on("finish", () => exit(0));
          const text = t("connector:remove.done");
          return send(
            200,
            html,
            page(note(told ? text : `${text} ${t("connector:remove.notTold")}`), false),
          );
        }
      }
      if (path === "/hub" || path === "/hub/pair") {
        if (!store.token()) return back();
        if (req.method === "GET" && path === "/hub") return send(200, html, page(hubForm(), false));
        if (req.method === "POST") {
          const typed = (await readForm(req)).get("hub") ?? "";
          // The hub there doesn't know this device: pair with it, its address already filled in.
          if (path === "/hub/pair") {
            await link.unpair({ tellHub: false });
            store.set({ hubUrl: typed.trim() });
            return back();
          }
          try {
            await link.changeHub(typed);
          } catch (e) {
            if (e instanceof HubAddressError)
              return send(400, html, page(hubForm(e.code, typed), false));
            throw e;
          }
          return back();
        }
      }
      if (path === "/user" || path === "/user/confirm") {
        if (!store.token()) return back();
        if (req.method === "GET" && path === "/user")
          return send(200, html, page(userForm(), false));
        if (req.method === "POST") {
          const form = await readForm(req);
          const code = form.get("code") ?? "";
          const projects = form.get("projects") === "stay" ? "stay" : "move";
          try {
            if (path === "/user")
              return send(
                200,
                html,
                page(userConfirm(await link.checkUser(code), code, projects), false),
              );
            const { userName } = await link.changeUser(code, projects);
            return send(200, html, page(note(t("connector:user.done", { name: userName })), true));
          } catch (e) {
            if (e instanceof PairError) return send(400, html, page(userForm(e.code, form), false));
            throw e;
          }
        }
      }
      // The answer goes out first, then the process ends.
      if (req.method === "POST" && (path === "/restart" || path === "/stop")) {
        const restart = path === "/restart";
        res.on("finish", () => exit(restart ? RESTART : 0));
        return send(
          200,
          html,
          restart
            ? page(note(t("connector:restarting")), true)
            : page(note(t("connector:stopped")), false),
        );
      }
      if (req.method === "POST" && (path === "/sync/confirm" || path === "/sync/restore")) {
        const root = (await readForm(req)).get("root") ?? "";
        const sync = link.sync;
        if (sync) void (path === "/sync/confirm" ? sync.confirm(root) : sync.restore(root));
        return back();
      }
      if (req.method === "POST" && path === "/open-folder") {
        mkdirSync(syncDir, { recursive: true });
        open(syncDir);
        return back();
      }
      send(404, "text/plain", "Not found");
    } catch {
      send(500, "text/plain", "Error");
    }
  });
}
