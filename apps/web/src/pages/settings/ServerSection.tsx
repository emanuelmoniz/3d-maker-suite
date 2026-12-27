import {
  type AutostartState,
  REPO_URL,
  type ServerConfigPatch,
  type ServerConfigResponse,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { type useAsk, useSavePart } from "../../components/SaveBar.tsx";
import { Section } from "../../components/Section.tsx";
import { Switch } from "../../components/Switch.tsx";
import { SystemInfo, SystemUpdated } from "../../components/SystemInfo.tsx";
import { api } from "../../lib/api.ts";
import { useCan, useIsAdmin, useMe } from "../../lib/auth.ts";
import { textLink } from "../../lib/cx.ts";
import { useDraft } from "../../lib/draft.ts";
import { useServerSystem } from "../../lib/hub.ts";
import { usePrefsDraftContext } from "../../lib/preferences.ts";
import { useSetServerState } from "../../lib/serverState.ts";
import { health } from "../../lib/updates.ts";
import { PublicAddress } from "./PublicAddress.tsx";

const KEY = ["server-config"];
// i18n keys are written out in full so `pnpm i18n:check` can see them.
const SOURCES = {
  cli: "settings:server.sources.cli",
  env: "settings:server.sources.env",
  file: "settings:server.sources.file",
  default: "settings:server.sources.default",
} as const;
const LOOPBACK = ["localhost", "127.0.0.1", "::1", "[::1]"];

const useServerConfig = () =>
  useQuery({
    queryKey: KEY,
    queryFn: () => api<ServerConfigResponse>("GET", "/api/server-config"),
    enabled: useCan("settings.server"),
  });

/** Host and port the server uses after a restart: a flag or env var still wins, then saved, then default. */
function nextAddress({ effective, saved, defaults }: ServerConfigResponse) {
  const fixed = (src: string) => src === "cli" || src === "env";
  return {
    host: fixed(effective.hostSource) ? effective.host : (saved.host ?? defaults.host),
    port: fixed(effective.portSource) ? effective.port : (saved.port ?? defaults.port),
  };
}

/**
 * After a restart was asked for: the full-screen overlay until a new process answers at `url`,
 * then a reload (or the new address, or `done`). `before`: the old process's start time.
 */
export async function waitForRestart(
  setState: ReturnType<typeof useSetServerState>,
  opts: { url: string; before?: string; restore?: boolean; docker?: boolean; done?: () => void },
) {
  const { url, before, restore = false, docker } = opts;
  const state = { kind: "restarting", url, restore, docker } as const;
  setState({ ...state, timedOut: false });
  const here = url === `${location.origin}/`;
  // Back = a new process answers. Here its start time says so; the old process (still
  // closing) or a dev-proxy error doesn't count. Another address can't be read (no-cors),
  // so it has to be seen down first.
  const probe = here
    ? () => health().then((h) => (h ? h.startedAt : null))
    : () =>
        fetch(`${url}api/health`, { mode: "no-cors", cache: "no-store" }).then(
          () => "",
          () => null,
        );
  let down = false;
  // About a minute, then the overlay says where to look (in Docker: `docker compose up -d`).
  for (const end = Date.now() + 60_000; Date.now() < end; ) {
    await new Promise((r) => setTimeout(r, 500));
    const started = await probe();
    if (started === null) down = true;
    else if (down || (started && started !== before)) {
      if (opts.done) opts.done();
      else if (here) location.reload();
      else location.assign(url);
      return;
    }
  }
  setState({ ...state, timedOut: true });
}

/**
 * Restarts the server behind the full-screen overlay, then reloads (or goes to the new address).
 * `restore`: the overlay says a restore is being applied (6.3.0 Step 8d).
 */
export function useRestartServer() {
  const setState = useSetServerState();
  // Read the config again at click time: a port field just left may not have reached `data` yet.
  const restart = useMutation({
    mutationFn: async () => {
      const fresh = await api<ServerConfigResponse>("GET", "/api/server-config");
      const { host, port } = nextAddress(fresh);
      const bound = ["0.0.0.0", "::", "[::]"].includes(host);
      // Behind the Vite dev server (a different port than the API), come back to that same address.
      const url =
        location.port !== String(fresh.effective.port)
          ? `${location.origin}/`
          : `${location.protocol}//${bound ? location.hostname : host}:${port}/`;
      const before = (await health())?.startedAt;
      await api("POST", "/api/server-config/restart");
      return { url, before, docker: fresh.docker };
    },
  });
  const run = (restore = false) =>
    restart.mutate(undefined, {
      onSuccess: ({ url, before, docker }) =>
        waitForRestart(setState, { url, before, restore, docker }),
    });
  return { restart, run };
}

/** Restart and Stop, rendered in the page header. */
export function ServerActions() {
  const { t } = useTranslation();
  const { data } = useServerConfig();
  const { restart, run } = useRestartServer();
  const stop = useMutation({ mutationFn: () => api("POST", "/api/server-config/stop") });
  const [confirmStop, setConfirmStop] = useState(false);
  const setState = useSetServerState();
  if (!data) return null;

  return (
    <>
      <Button disabled={restart.isSuccess} busy={restart.isPending} onClick={() => run()}>
        {t("settings:server.restartButton")}
      </Button>
      <Button
        variant="danger"
        disabled={stop.isPending || stop.isSuccess}
        onClick={() => setConfirmStop(true)}
      >
        {t("settings:server.stopButton")}
      </Button>
      <ConfirmDialog
        open={confirmStop}
        destructive
        title={t("settings:server.stopTitle")}
        description={t("settings:server.stopBody")}
        confirmLabel={t("settings:server.stopButton")}
        onConfirm={() => {
          setConfirmStop(false);
          stop.mutate(undefined, { onSuccess: () => setState({ kind: "stopped" }) });
        }}
        onCancel={() => setConfirmStop(false)}
      />
    </>
  );
}

/** Start at login, rendered in the General section; saved with the page. */
export function StartAtLogin() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<boolean | null>(null);
  // Not supported = no launch command known (Docker, dev): the toggle stays hidden.
  const login = useQuery({
    queryKey: [...KEY, "autostart"],
    queryFn: () => api<AutostartState>("GET", "/api/server-config/autostart"),
    enabled: useCan("settings.server"),
  });
  const setLogin = useMutation({
    mutationFn: (enabled: boolean) =>
      api<AutostartState>("PUT", "/api/server-config/autostart", { enabled }),
    onSuccess: (res) => {
      qc.setQueryData([...KEY, "autostart"], res);
      setDraft(null);
    },
  });
  const saved = login.data?.enabled;
  useSavePart(draft !== null && draft !== saved, () => setLogin.mutateAsync(!!draft));
  if (!login.data?.supported) return null;
  return (
    <div>
      <Switch
        label={t("settings:server.startAtLogin")}
        hint={t("settings:server.startAtLoginHint")}
        checked={draft ?? login.data.enabled}
        onChange={(e) => setDraft(e.target.checked)}
      />
      {setLogin.isError && (
        <p role="alert" className="text-bad">
          {t("settings:saveError")}
        </p>
      )}
    </div>
  );
}

/** The hub switch (ADR-0014): off by default, and only with user accounts (devices act as one). */
export function HubSwitch() {
  const { t } = useTranslation();
  const { values, set } = usePrefsDraftContext();
  const on = values?.hubEnabled;
  // An admin without a session is the no-accounts mode (ADR-0012), or the accounts switch is off.
  const noUsers = !useMe();
  if (on === undefined) return null;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Switch
          label={t("settings:hub.enabled")}
          hint={t("settings:hub.enabledHint")}
          checked={on}
          disabled={noUsers && !on}
          onChange={(e) => set({ hubEnabled: e.target.checked })}
        />
        <a
          href={`${REPO_URL}/releases/latest`}
          target="_blank"
          rel="noreferrer"
          className={textLink}
        >
          {t("settings:hub.releases")}
        </a>
      </div>
      {noUsers && (
        <p className="text-muted">
          {values?.accountsEnabled
            ? t("settings:hub.needsUsers")
            : t("settings:hub.needsAccountsOn")}
        </p>
      )}
    </div>
  );
}

/**
 * The AI switch (ADR-0031, Step 5d): off by default. Off hides the AI tab and every AI button and
 * sends nothing to a model server; on, the tab and the saved connections are back.
 */
export function AiSwitch() {
  const { t } = useTranslation();
  const { values, set } = usePrefsDraftContext();
  const on = values?.aiEnabled;
  if (on === undefined) return null;
  return (
    <Switch
      label={t("ai:enabled")}
      hint={t("ai:enabledHint")}
      checked={on}
      onChange={(e) => set({ aiEnabled: e.target.checked })}
    />
  );
}

/**
 * The Accounting switch (ADR-0025), Admin role only. Off, whoever manages costs keeps a link to the
 * currency, energy price and wear, which every print's cost uses.
 */
export function AccountingSwitch() {
  const { t } = useTranslation();
  const { values, set } = usePrefsDraftContext();
  const on = values?.accountingEnabled;
  const admin = useIsAdmin();
  const costs = useCan("costs", "manage");
  if (on === undefined || (!admin && (on || !costs))) return null;
  return (
    <div>
      {admin && (
        <Switch
          label={t("settings:accounting.enabled")}
          hint={t("settings:accounting.enabledHint")}
          checked={on}
          onChange={(e) => set({ accountingEnabled: e.target.checked })}
        />
      )}
      {!on && costs && (
        <Link to="/quotes/settings" className={textLink}>
          {t("settings:accounting.costSettings")}
        </Link>
      )}
    </div>
  );
}

/**
 * The Publishing switch (ADR-0032, Step 8), Admin role only. Off by default: off hides the module's
 * item and pages and keeps their data.
 */
export function PublishingSwitch() {
  const { t } = useTranslation();
  const { values, set } = usePrefsDraftContext();
  const on = values?.publishingEnabled;
  const admin = useIsAdmin();
  if (on === undefined || !admin) return null;
  return (
    <Switch
      label={t("settings:publishing.enabled")}
      hint={t("settings:publishing.enabledHint")}
      checked={on}
      onChange={(e) => set({ publishingEnabled: e.target.checked })}
    />
  );
}

/**
 * The user accounts switch, Admin role only. Shown once an account exists (signed in) or while off.
 * Saving a change reloads (the page does): off has no session, on sends everyone to the login.
 * Off asks first, on Save (`confirm`).
 */
export function AccountsSwitch({ confirm }: { confirm: ReturnType<typeof useAsk> }) {
  const { t } = useTranslation();
  const { values, saved, set } = usePrefsDraftContext();
  const signedIn = !!useMe();
  const admin = useIsAdmin();
  const config = useServerConfig().data;
  if (!values || !saved || !admin || (!signedIn && saved.accountsEnabled)) return null;
  const on = values.accountsEnabled;
  const localOnly = !!config && !LOOPBACK.includes(config.effective.host) && !config.passwordSet;
  return (
    <div>
      <Switch
        label={t("settings:general.accounts")}
        hint={t("settings:general.accountsHint")}
        checked={on}
        disabled={on && values.hubEnabled}
        onChange={(e) => set({ accountsEnabled: e.target.checked })}
      />
      {on && values.hubEnabled && (
        <p className="text-muted">{t("settings:general.accountsHubOn")}</p>
      )}
      <ConfirmDialog
        open={confirm.open}
        destructive
        title={t("settings:general.accountsOffTitle")}
        description={
          localOnly
            ? `${t("settings:general.accountsOffBody")}\n\n${t("settings:general.accountsOffLocal")}`
            : t("settings:general.accountsOffBody")
        }
        confirmLabel={t("settings:general.accountsOff")}
        onConfirm={confirm.onConfirm}
        onCancel={confirm.onCancel}
      />
    </div>
  );
}

/** Host, port and public address: a part of the page's Save. */
export function ServerSection() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data } = useServerConfig();
  const draft = useDraft<Required<ServerConfigPatch>>(
    data && {
      host: data.saved.host ?? null,
      port: data.saved.port ?? null,
      publicUrl: data.saved.publicUrl ?? null,
    },
  );
  const save = useMutation({
    mutationFn: (patch: ServerConfigPatch) =>
      api<ServerConfigResponse>("PATCH", "/api/server-config", patch),
    onSuccess: (res) => {
      qc.setQueryData(KEY, res);
      draft.reset();
    },
  });
  useSavePart(draft.dirty, () => save.mutateAsync(draft.changed));
  if (!data) return null;
  const { effective, saved } = data;
  const next = nextAddress(data);
  const pending = next.host !== effective.host || next.port !== effective.port;
  const nextHost = next.host;

  return (
    <div className="grid gap-4">
      <FormField
        label={t("settings:server.host")}
        hint={t("settings:server.current", {
          value: effective.host,
          source: t(SOURCES[effective.hostSource]),
        })}
      >
        {(p) => (
          <input
            {...p}
            className={inputClass}
            key={`host-${saved.host}`}
            defaultValue={saved.host ?? ""}
            placeholder={effective.host}
            onChange={(e) => draft.set({ host: e.target.value.trim() || null })}
          />
        )}
      </FormField>
      <FormField
        label={t("settings:server.port")}
        hint={t("settings:server.current", {
          value: effective.port,
          source: t(SOURCES[effective.portSource]),
        })}
      >
        {(p) => (
          <input
            {...p}
            className={inputClass}
            type="number"
            min={1}
            max={65535}
            step={1}
            key={`port-${saved.port}`}
            defaultValue={saved.port ?? ""}
            placeholder={String(effective.port)}
            onChange={(e) =>
              draft.set({ port: e.target.value === "" ? null : e.target.valueAsNumber })
            }
          />
        )}
      </FormField>
      <PublicAddress
        data={data}
        port={next.port}
        value={draft.values?.publicUrl ?? null}
        onChange={(publicUrl) => draft.set({ publicUrl })}
      />
      {!LOOPBACK.includes(nextHost) && !data.passwordSet && (
        <p role="alert" className="text-bad">
          {t("settings:server.passwordNeeded")}
        </p>
      )}
      {pending && (
        <p role="status" className="font-medium text-ok">
          {t("settings:server.restart")}
        </p>
      )}
      {save.isError && (
        <p role="alert" className="text-bad">
          {t("settings:saveError")}
        </p>
      )}
    </div>
  );
}

/**
 * the This server card on Settings: its CPU, memory, the disks of the data directory and project
 * folders, and its addresses, refreshed every 30 s while the page is open (Step 12 of 6.1.0).
 */
export function ThisServer() {
  const { t } = useTranslation();
  const q = useServerSystem(useCan("settings.server"));
  return (
    <Section
      title={t("settings:sections.thisServer")}
      action={q.data && <SystemUpdated at={q.data.at} />}
    >
      {q.isError ? (
        <p role="alert" className="text-bad">
          {t("settings:thisServer.loadError")}
        </p>
      ) : q.data ? (
        <SystemInfo
          system={q.data}
          addressNote={
            q.data.docker && !q.data.addresses.length ? t("settings:thisServer.docker") : undefined
          }
        />
      ) : (
        <p className="text-muted">{t("settings:thisServer.loading")}</p>
      )}
    </Section>
  );
}
