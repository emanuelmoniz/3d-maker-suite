import { WIKI_ROUTES, type WikiTarget } from "@3d-maker-suite/core";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useSearch } from "@tanstack/react-router";
import { type FormEvent, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { HelpLink } from "../../components/HelpLink.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { ApiError, api, uploadWithProgress } from "../../lib/api.ts";
import { safeNext, useLogin, useSetup } from "../../lib/auth.ts";
import { brandMark, useAccentIcon, useFavicon, usePublicBranding } from "../../lib/branding.ts";
import { textLink } from "../../lib/cx.ts";
import { formatDateTime, formatMegabytes } from "../../lib/format.ts";
import { useSetServerState } from "../../lib/serverState.ts";
import { health } from "../../lib/updates.ts";
import { BackupError } from "../settings/BackupSection.tsx";
import { waitForRestart } from "../settings/ServerSection.tsx";

// Keys written out in full so `pnpm i18n:check` can see them.
const LOGIN_ERRORS: Record<string, string> = {
  invalid_credentials: "users:login.errors.invalid_credentials",
  too_many_attempts: "users:login.errors.too_many_attempts",
  user_disabled: "users:login.errors.user_disabled",
};
const SETUP_ERRORS: Record<string, string> = {
  setup_token: "users:setup.errors.setup_token",
  setup_done: "users:setup.errors.setup_done",
};

/**
 * The sidebar's mark (same `brandMark` rule), read from the public branding since there is no
 * session yet. Until it answers, or if it fails, icon + default name: no flash of the wrong logo.
 */
function AuthBrand() {
  const { t } = useTranslation();
  const data = usePublicBranding().data;
  const name = data?.appName || t("common:appName");
  const logo = data?.logo == null ? undefined : `/api/branding/logo?v=${data.logo}`;
  const mark = brandMark({ logo, showName: data?.showName ?? true });
  const img = "max-h-37.5 max-w-full object-contain";
  return (
    <div className="mb-5 flex flex-wrap items-center justify-center gap-2.5 text-center font-semibold">
      {mark === "wordmark" ? (
        <span role="img" aria-label={name} className="brand-logo max-h-16 w-full" />
      ) : mark === "logo" ? (
        <img src={logo} alt={name} className="h-auto max-h-16 w-full object-contain" />
      ) : (
        <>
          {logo ? (
            <img src={logo} alt="" className={img} />
          ) : (
            <span aria-hidden className="brand-icon size-8" />
          )}
          <span className="min-w-0 wrap-anywhere">{name}</span>
        </>
      )}
    </div>
  );
}

/** Centered card without the app shell: nothing behind a login may load. */
function AuthCard({
  title,
  hint,
  help,
  children,
}: {
  title: string;
  hint?: string;
  /** These screens have no page header, so the card carries the Help icon. */
  help: WikiTarget;
  children: ReactNode;
}) {
  // The sign-in page has no session, so an uploaded favicon isn't readable there; the
  // default one follows the accent kept in the browser.
  useFavicon(useAccentIcon());
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <div className="relative w-full max-w-sm rounded-lg border border-border bg-surface p-5 sm:p-6">
        <div className="absolute inset-e-2 top-2">
          <HelpLink {...help} />
        </div>
        <AuthBrand />
        <h1 className="text-xl font-semibold tracking-tight">
          {title} {hint && <HintIcon text={hint} />}
        </h1>
        <div className="mt-5">{children}</div>
      </div>
    </main>
  );
}

const field = (f: FormData, k: string) => String(f.get(k) ?? "");

export function LoginPage() {
  const { t } = useTranslation();
  const next = safeNext(useSearch({ strict: false }).next);
  const login = useLogin(next);
  const code = login.error instanceof ApiError ? login.error.code : undefined;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    login.mutate({ email: field(f, "email"), password: field(f, "password") });
  };
  return (
    <AuthCard title={t("users:login.title")} help={WIKI_ROUTES["/login"]}>
      <form onSubmit={submit} className="grid gap-4">
        <FormField label={t("users:fields.email")}>
          {(p) => (
            <input
              {...p}
              name="email"
              type="email"
              autoComplete="username"
              required
              className={inputClass}
            />
          )}
        </FormField>
        <FormField label={t("users:fields.password")}>
          {(p) => (
            <input
              {...p}
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={inputClass}
            />
          )}
        </FormField>
        {login.isError && (
          <p role="alert" className="text-bad">
            {t(LOGIN_ERRORS[code ?? ""] ?? "users:login.errors.generic")}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={login.isPending || login.isSuccess}>
          {t("users:login.submit")}
        </Button>
      </form>
    </AuthCard>
  );
}

/** First run: creates the admin. Open to anyone only while no account exists (the server checks). */
/**
 * Where the app sends a page whose calls are refused for its address (6.3.0 Step 1b): what to do,
 * since the server answers the API with `forbidden_host` only.
 */
export function BlockedPage() {
  const { t } = useTranslation();
  return (
    <AuthCard
      title={t("users:blocked.title")}
      hint={t("users:blocked.hint", { host: window.location.host })}
      help={WIKI_ROUTES["/blocked"]}
    >
      <ul className="grid list-disc gap-2 ps-5">
        <li>{t("users:blocked.local")}</li>
        <li>{t("users:blocked.proxy")}</li>
        <li>{t("users:blocked.devices")}</li>
      </ul>
    </AuthCard>
  );
}

export function SetupPage() {
  const { t } = useTranslation();
  const setup = useSetup();
  const [mismatch, setMismatch] = useState(false);
  // Shared by both ways in; asked for once the server says this device isn't the server itself.
  const [token, setToken] = useState("");
  const [needsToken, setNeedsToken] = useState(false);
  const code = setup.error instanceof ApiError ? setup.error.code : undefined;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const bad = field(f, "password") !== field(f, "confirm");
    setMismatch(bad);
    if (bad) return;
    setup.mutate({
      displayName: field(f, "displayName"),
      email: field(f, "email"),
      password: field(f, "password"),
      token: token || undefined,
    });
  };
  return (
    <AuthCard
      title={t("users:setup.title")}
      hint={t("users:setup.hint")}
      help={WIKI_ROUTES["/setup"]}
    >
      {(needsToken || code === "setup_token") && (
        <div className="mb-4">
          <FormField label={t("users:setup.token")} hint={t("users:setup.tokenHint")}>
            {(p) => (
              <input
                {...p}
                defaultValue={token}
                // On leaving the field, so the backups aren't asked for at each key.
                onBlur={(e) => setToken(e.target.value.trim())}
                className={inputClass}
              />
            )}
          </FormField>
        </div>
      )}
      <form onSubmit={submit} className="grid gap-4">
        <FormField label={t("users:fields.displayName")}>
          {(p) => (
            <input
              {...p}
              name="displayName"
              autoComplete="name"
              required
              maxLength={100}
              className={inputClass}
            />
          )}
        </FormField>
        <FormField label={t("users:fields.email")}>
          {(p) => (
            <input
              {...p}
              name="email"
              type="email"
              autoComplete="username"
              required
              className={inputClass}
            />
          )}
        </FormField>
        <FormField label={t("users:fields.newPassword")} hint={t("users:fields.passwordHint")}>
          {(p) => (
            <input
              {...p}
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={256}
              className={inputClass}
            />
          )}
        </FormField>
        <FormField
          label={t("users:fields.confirmPassword")}
          error={mismatch ? t("users:fields.mismatch") : undefined}
        >
          {(p) => (
            <input
              {...p}
              name="confirm"
              type="password"
              autoComplete="new-password"
              required
              className={inputClass}
            />
          )}
        </FormField>
        {setup.isError && (
          <p role="alert" className="text-bad">
            {t(SETUP_ERRORS[code ?? ""] ?? "users:setup.errors.generic")}
          </p>
        )}
        {code === "setup_done" && (
          <Link to="/login" className={textLink}>
            {t("users:setup.toLogin")}
          </Link>
        )}
        <Button type="submit" variant="primary" disabled={setup.isPending || setup.isSuccess}>
          {t("users:setup.submit")}
        </Button>
      </form>
      <SetupRestore token={token} onNeedsToken={() => setNeedsToken(true)} />
    </AuthCard>
  );
}

type SetupBackup = { name: string; size: number; createdAt: string };

/**
 * Restore a backup instead of creating the admin (6.3.0 Step 8e): one from `backups/` (a Docker
 * user drops it into the volume) or an upload, then restore and restart. The backup's accounts
 * sign in after it, so the page goes to sign-in.
 */
function SetupRestore({ token, onNeedsToken }: { token: string; onNeedsToken: () => void }) {
  const { t } = useTranslation();
  const setState = useSetServerState();
  const headers: Record<string, string> = token ? { "x-setup-token": token } : {};
  const list = useQuery({
    queryKey: ["setup-backups", token],
    queryFn: () =>
      api<SetupBackup[]>("GET", "/api/auth/setup/backups", undefined, headers).catch((e) => {
        if (e instanceof ApiError && e.code === "setup_token") onNeedsToken();
        throw e;
      }),
    retry: false,
  });
  const [restoring, setRestoring] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const upload = useMutation({
    mutationFn: (file: File) => {
      setProgress(0);
      const url = "/api/auth/setup/backups/upload";
      return uploadWithProgress("POST", url, file, "application/zip", setProgress, headers);
    },
    onSuccess: () => list.refetch(),
  });
  const restore = useMutation({
    mutationFn: async (name: string) => {
      const before = (await health())?.startedAt;
      const url = `/api/auth/setup/backups/${name}/restore`;
      const r = await api<{ docker: boolean }>("POST", url, { confirm: true }, headers);
      return { before, docker: r.docker };
    },
    onSuccess: ({ before, docker }) => {
      setRestoring(null);
      waitForRestart(setState, {
        url: `${location.origin}/`,
        before,
        restore: true,
        docker,
        done: () => location.assign("/login"),
      });
    },
    onError: () => setRestoring(null),
  });
  const code = list.error instanceof ApiError ? list.error.code : undefined;
  // An admin exists: the form above says so when sent.
  if (code === "setup_done") return null;
  const error = [upload, restore].find((m) => m.isError)?.error;

  return (
    <section
      aria-labelledby="setup-restore"
      className="mt-6 grid gap-3 border-t border-border pt-5"
    >
      <h2 id="setup-restore" className="font-semibold">
        {t("users:setup.restore.title")} <HintIcon text={t("users:setup.restore.hint")} />
      </h2>
      {code === "setup_token" ? (
        <p className="text-muted">{t("users:setup.restore.needsToken")}</p>
      ) : (
        <>
          {list.data?.length ? (
            <ul className="divide-y divide-border rounded-md border border-border">
              {list.data.map((b) => (
                <li key={b.name} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{formatDateTime(b.createdAt)}</div>
                    <div className="text-muted wrap-anywhere">
                      {b.name} · {formatMegabytes(b.size)}
                    </div>
                  </div>
                  <Button onClick={() => setRestoring(b.name)}>
                    {t("users:setup.restore.restore")}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            list.isSuccess && <p className="text-muted">{t("users:setup.restore.empty")}</p>
          )}
          <label className="inline-flex h-9 w-fit cursor-pointer items-center rounded-md border border-border bg-surface px-3 font-medium hover:bg-surface-2 focus-within:outline-2">
            {t("users:setup.restore.upload")}
            <input
              type="file"
              accept=".zip,application/zip"
              className="sr-only"
              disabled={upload.isPending}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload.mutate(f);
                e.target.value = "";
              }}
            />
          </label>
          {upload.isPending && (
            <progress
              className="h-2 w-full accent-accent"
              aria-label={t("users:setup.restore.uploading")}
              value={progress}
              max={1}
            />
          )}
        </>
      )}
      {error && <BackupError error={error} />}
      <ConfirmDialog
        open={restoring !== null}
        destructive
        busy={restore.isPending}
        title={t("settings:backup.confirmTitle")}
        description={t("settings:backup.confirmBody")}
        confirmLabel={t("settings:backup.restoreAndRestart")}
        onConfirm={() => restoring && restore.mutate(restoring)}
        onCancel={() => setRestoring(null)}
      />
    </section>
  );
}
