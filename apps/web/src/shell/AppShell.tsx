import { REPO_URL, SITE_URL } from "@3d-maker-suite/core";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import {
  CircleUser,
  Download,
  Ellipsis,
  History,
  LoaderCircle,
  Power,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "../components/Button.tsx";
import { IconButton } from "../components/IconButton.tsx";
import { Menu } from "../components/Menu.tsx";
import { Notice } from "../components/Notice.tsx";
import { unreadCount, useAlertAction, useAlerts } from "../lib/alerts.ts";
import { FORBIDDEN_EVENT } from "../lib/api.ts";
import { useCan, useMe, useMyRole, useSignOut } from "../lib/auth.ts";
import { brandMark, useApplyBranding, useAppName, useBrandingUrl } from "../lib/branding.ts";
import { cx, textLink } from "../lib/cx.ts";
import { setDateTimePrefs } from "../lib/format.ts";
import { useIntegrations } from "../lib/integrations.ts";
import { usePreferences } from "../lib/preferences.ts";
import { useServerState, useSetServerState } from "../lib/serverState.ts";
import { useDockerRollback, useUpdates, useVersion } from "../lib/updates.ts";
import {
  ALL_ITEMS,
  moduleOn,
  NAV_GROUPS,
  type NavItem,
  SETTINGS_ITEM,
  SETTINGS_SUB_PAGES,
} from "./nav.ts";
import { RouteGuard } from "./RouteGuard.tsx";
import { ThemeToggle } from "./ThemeToggle.tsx";

const linkClass =
  "relative flex items-center gap-3 rounded-md px-2.5 h-9 text-muted hover:bg-surface-2 hover:text-fg " +
  "data-[status=active]:bg-accent-soft data-[status=active]:text-accent data-[status=active]:font-medium";

/** Unread-alert count on the Alerts nav item. */
function Badge({ to }: { to: string }) {
  const { t } = useTranslation();
  const count = unreadCount(useAlerts().data);
  if (to !== "/alerts" || !count) return null;
  return (
    <span
      role="status"
      aria-label={t("nav:unreadAlerts", { count })}
      className="ml-auto min-w-5 rounded-full bg-bad px-1.5 text-center text-xs font-medium text-bad-fg max-lg:absolute max-lg:right-0.5 max-lg:top-0.5 max-lg:ml-0 max-lg:min-w-4 max-lg:px-1"
    >
      {count}
    </span>
  );
}

/** The items this account may see: Catalog needs `catalog` read; a switched-off module is gone. */
export function useShown(items: NavItem[]) {
  const catalog = useCan("catalog", "read");
  const values = usePreferences().data?.values;
  return items.filter(
    (i) => (!i.needsRead || catalog) && (!i.needsPref || moduleOn(values, i.needsPref)),
  );
}

function SideLink({ item }: { item: NavItem }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  // A sub-page of a Settings tab keeps its own address (`/integrations/new`) but is still Settings.
  const underItem = useRouterState({
    select: (s) =>
      item === SETTINGS_ITEM
        ? SETTINGS_SUB_PAGES.test(s.location.pathname)
        : !!item.alsoActive?.test(s.location.pathname),
  });
  return (
    <Link
      to={item.to}
      activeOptions={{ exact: item.to === "/" }}
      data-status={underItem ? "active" : undefined}
      className={linkClass}
      title={t(item.label)}
    >
      <Icon className="size-4.5 shrink-0" aria-hidden />
      <span className="hidden lg:inline">{t(item.label)}</span>
      <Badge to={item.to} />
    </Link>
  );
}

/** Sidebar brand from `md` up; `mobile` is the header above the content, below `md`. */
function Brand({ mobile = false }: { mobile?: boolean }) {
  const name = useAppName();
  const logo = useBrandingUrl("logo");
  const showName = usePreferences().data?.values.brandShowName ?? true;
  const mark = brandMark({ logo, showName });
  const wrap = cx(
    "flex w-full min-w-0 items-center gap-2.5 font-semibold",
    !showName && "justify-center",
    mobile && "mb-4 md:hidden",
  );
  if (mark === "logo") {
    return (
      <Link to="/" aria-label={name} className={wrap}>
        <img src={logo} alt={name} className="h-auto max-h-16 w-full object-contain" />
      </Link>
    );
  }
  if (mark === "wordmark") {
    // The horizontal logo replaces icon + name; the narrow sidebar keeps the icon.
    return (
      <Link to="/" aria-label={name} className={wrap}>
        <span
          role="img"
          aria-label={name}
          className={cx("brand-logo max-h-16 w-full", !mobile && "hidden lg:block")}
        />
        {!mobile && (
          <span role="img" aria-label={name} className="brand-icon size-8 shrink-0 lg:hidden" />
        )}
      </Link>
    );
  }
  return (
    <Link to="/" aria-label={name} className={wrap}>
      {mark === "logo+name" ? (
        <img src={logo} alt={name} className="size-8 shrink-0 rounded-md object-contain" />
      ) : (
        <span role="img" aria-label={name} className="brand-icon size-8 shrink-0" />
      )}
      <span className={cx("truncate", !mobile && "hidden lg:inline")}>{name}</span>
    </Link>
  );
}

/** A new release, while its alert is open and not snoozed; dismissing hides it (ADR-0009).
 * The shell only has `common` and `nav` loaded, so its strings live in `common`. */
function UpdateBanner() {
  const { t } = useTranslation();
  const act = useAlertAction();
  const a = useAlerts().data?.find(
    (x) =>
      x.kind === "update_available" && !(x.snoozedUntil && Date.parse(x.snoozedUntil) > Date.now()),
  );
  if (!a) return null;
  return (
    <div
      role="status"
      className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-accent/40 bg-accent-soft px-4 py-2.5"
    >
      <Sparkles className="size-4 shrink-0 text-accent" aria-hidden />
      <span className="min-w-0 flex-1 font-medium">
        {t("common:updateBanner.available", { version: a.context.version })}
      </span>
      <Link to="/settings" hash="updates" className={textLink}>
        {t("common:updateBanner.see")}
      </Link>
      <IconButton
        label={t("common:updateBanner.dismiss")}
        onClick={() => act.mutate({ id: a.id, action: "dismiss" })}
      >
        <X className="size-4" aria-hidden />
      </IconButton>
    </div>
  );
}

/** Docker: a rollback staged for an older image, while another version runs (ADR-0009). Admins only. */
function RollbackBanner() {
  const { t } = useTranslation();
  const r = useUpdates().data?.rollback;
  const { cancel } = useDockerRollback();
  if (!r) return null;
  return (
    <Notice tone="warn" role="status" className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <History className="size-4 shrink-0 text-warn" aria-hidden />
      <span className="min-w-0 flex-1 font-medium">
        {t("common:rollbackBanner.waiting", { version: r.version, tag: r.tag })}
      </span>
      <Link to="/settings" hash="updates" className={textLink}>
        {t("common:rollbackBanner.see")}
      </Link>
      <Button busy={cancel.isPending} onClick={() => cancel.mutate()}>
        {t("common:rollbackBanner.cancel")}
      </Button>
    </Notice>
  );
}

/**
 * The role isn't enough: the server said no (403), or the route guard sent the person from a form
 * they can't save to its item (6.2.0 Step 3f). The event carries the message's i18n key.
 */
function ForbiddenBanner() {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => setMessage((e as CustomEvent<string>).detail ?? "common:forbidden");
    window.addEventListener(FORBIDDEN_EVENT, on);
    return () => window.removeEventListener(FORBIDDEN_EVENT, on);
  }, []);
  if (!message) return null;
  return (
    <Notice tone="bad" role="alert" className="mb-5 flex items-center gap-x-4">
      <ShieldAlert className="size-4 shrink-0 text-bad" aria-hidden />
      <span className="min-w-0 flex-1 font-medium">{t(message)}</span>
      <IconButton label={t("common:updateBanner.dismiss")} onClick={() => setMessage(null)}>
        <X className="size-4" aria-hidden />
      </IconButton>
    </Notice>
  );
}

// i18n keys are written out in full so `pnpm i18n:check` can see them.
const PHASES = {
  preparing: "common:serverOverlay.preparing",
  installing: "common:serverOverlay.installing",
  slow: "common:serverOverlay.slow",
} as const;

/**
 * Stop, restart, update or uninstall: the server is away, so the page is frosted over until it's back (the
 * waiting code reloads it). A modal <dialog> like the others, but Escape doesn't close it.
 * Staying mounted underneath keeps About's own messages for when the overlay closes.
 */
export function ServerOverlay() {
  const { t } = useTranslation();
  const s = useServerState();
  const set = useSetServerState();
  const ref = useRef<HTMLDialogElement>(null);
  const current = useRef(s);
  current.current = s;
  useEffect(() => {
    const d = ref.current;
    if (s && !d?.open) d?.showModal();
    if (!s && d?.open) d.close();
  }, [s]);
  const failed = s?.kind === "restarting" && s.timedOut;
  const slow = s?.kind === "updating" && s.phase === "slow";
  const waiting = !!s && s.kind !== "stopped" && s.kind !== "uninstalled" && !failed && !slow;
  const Icon = s?.kind === "updating" ? Download : Power;
  return (
    <dialog
      ref={ref}
      aria-labelledby="server-overlay-text"
      onCancel={(e) => e.preventDefault()}
      // Chrome closes on a repeated Escape without a cancel event: open it again.
      onClose={() => current.current && ref.current?.showModal()}
      className="m-0 h-dvh max-h-none w-full max-w-none place-items-center bg-bg/85 p-4 text-fg backdrop-blur-md backdrop:bg-transparent open:grid"
    >
      {s && (
        <div className="grid max-w-sm justify-items-center gap-5 text-center">
          <div className="relative grid size-20 place-items-center">
            {waiting && (
              <LoaderCircle
                aria-hidden
                strokeWidth={1}
                className="busy-spinner absolute inset-0 size-20 text-accent"
              />
            )}
            <span
              className={cx(
                "grid size-14 place-items-center rounded-full border bg-surface",
                failed
                  ? "border-bad/50 text-bad"
                  : waiting
                    ? "border-accent/40 text-accent"
                    : "border-border text-muted",
              )}
            >
              <Icon className="size-6" aria-hidden />
            </span>
          </div>
          <p
            id="server-overlay-text"
            role={failed ? "alert" : "status"}
            className="text-base font-medium text-balance"
          >
            {s.kind === "stopped" && t("common:serverOverlay.stopped")}
            {s.kind === "uninstalled" && t("common:serverOverlay.uninstalled")}
            {s.kind === "restarting" &&
              t(
                s.timedOut
                  ? s.docker
                    ? "common:serverOverlay.timeoutDocker"
                    : "common:serverOverlay.timeout"
                  : s.restore
                    ? "common:serverOverlay.restoring"
                    : "common:serverOverlay.restarting",
              )}
            {s.kind === "updating" && t(PHASES[s.phase])}
          </p>
          {failed && s.docker && (
            <code className="rounded-md bg-surface-2 px-2 py-1">docker compose up -d</code>
          )}
          {failed && (
            <a href={s.url} className={cx(textLink, "wrap-anywhere")}>
              {s.url}
            </a>
          )}
          {slow && <Button onClick={() => set(null)}>{t("common:actions.close")}</Button>}
        </div>
      )}
    </dialog>
  );
}

const menuItem = "flex h-9 items-center rounded-md px-3 hover:bg-surface-2";

/** Name, account link and sign out; absent while no accounts exist. */
function UserMenu() {
  const { t } = useTranslation();
  const user = useMe();
  const role = useMyRole();
  const out = useSignOut();
  if (!user) return null;
  return (
    <Menu
      label={t("common:userMenu.label", { name: user.displayName })}
      /* design-ok: the sidebar user menu is a nav row, not a button */
      triggerClass="h-9 w-full gap-3 px-2.5 text-muted hover:text-fg"
      trigger={
        <>
          <CircleUser className="size-4.5 shrink-0" aria-hidden />
          <span className="hidden truncate lg:inline">{user.displayName}</span>
        </>
      }
    >
      <p className="px-3 py-1.5 text-muted wrap-anywhere">
        {user.email} · {role?.name}
      </p>
      <Link to="/account" className={menuItem}>
        {t("common:userMenu.account")}
      </Link>
      {/* design-ok: a row of the menu */}
      <button type="button" className={cx(menuItem, "text-left")} onClick={() => out.mutate()}>
        {t("common:userMenu.signOut")}
      </button>
    </Menu>
  );
}

/** The same, inside the mobile "More" sheet. */
function SheetUser({ onNavigate }: { onNavigate: () => void }) {
  const { t } = useTranslation();
  const user = useMe();
  const role = useMyRole();
  const out = useSignOut();
  if (!user) return null;
  return (
    <div className="mt-2 grid gap-0.5 border-t border-border pt-2">
      <p className="px-2.5 py-1.5 text-muted wrap-anywhere">
        {user.displayName} · {role?.name}
      </p>
      <Link to="/account" className={linkClass} onClick={onNavigate}>
        {t("common:userMenu.account")}
      </Link>
      {/* design-ok: a row of the menu */}
      <button type="button" className={cx(linkClass, "text-left")} onClick={() => out.mutate()}>
        {t("common:userMenu.signOut")}
      </button>
    </div>
  );
}

function Sidebar() {
  const { t } = useTranslation();
  const shown = useShown(ALL_ITEMS);
  return (
    <aside className="sticky top-0 hidden h-dvh w-14 shrink-0 flex-col border-r border-border bg-surface md:flex lg:w-56">
      <div className="flex h-14 items-center px-3 lg:px-4">
        <Brand />
      </div>
      <nav aria-label={t("common:a11y.mainNav")} className="flex-1 overflow-y-auto px-2 pb-3">
        {NAV_GROUPS.map((g) => {
          const items = g.items.filter((i) => shown.includes(i));
          if (!items.length) return null;
          return (
            <div key={g.label} className="mt-3 first:mt-0">
              <p className="hidden px-2.5 pb-1 text-xs text-muted lg:block">{t(g.label)}</p>
              <div className="flex flex-col gap-0.5">
                {items.map((i) => (
                  <SideLink key={i.to} item={i} />
                ))}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="flex flex-col gap-0.5 border-t border-border p-2">
        <SideLink item={SETTINGS_ITEM} />
        <UserMenu />
        <ThemeToggle className="mt-1.5 flex-col lg:flex-row" />
      </div>
    </aside>
  );
}

/** Year, version and links at the foot of every page; the links open in a new tab. */
export function Footer() {
  const { t } = useTranslation();
  const version = useVersion();
  // The credit shows only while the Open Filament Database integration exists and is enabled.
  const ofdOn = (useIntegrations().data ?? []).some((i) => i.adapterId === "ofd" && i.enabled);

  return (
    <footer className="mt-10 border-t border-border pt-4 text-center text-sm text-muted">
      <Trans
        t={t}
        i18nKey="common:footer.line"
        values={{
          year: new Date().getFullYear(),
          version: version ?? "",
          stage: version?.includes("-") ? t("common:footer.preRelease") : t("common:footer.stable"),
        }}
        components={{
          site: (
            <a href={SITE_URL} target="_blank" rel="noreferrer" className={textLink}>
              {t("common:footer.site")}
            </a>
          ),
          github: (
            <a href={REPO_URL} target="_blank" rel="noreferrer" className={textLink}>
              {t("common:footer.github")}
            </a>
          ),
        }}
      />
      {ofdOn && (
        <>
          {" "}
          <Trans
            t={t}
            i18nKey="common:footer.ofd"
            components={{
              ofd: (
                <a
                  href="https://openfilamentdatabase.org"
                  target="_blank"
                  rel="noreferrer"
                  className={textLink}
                >
                  {t("common:footer.ofdName")}
                </a>
              ),
            }}
          />
        </>
      )}
    </footer>
  );
}

function BottomNav() {
  const { t } = useTranslation();
  const sheet = useRef<HTMLDialogElement>(null);
  const shown = useShown(ALL_ITEMS);
  const primary = shown.filter((i) => i.primary);
  const more = shown.filter((i) => !i.primary);
  const tab =
    "flex flex-1 flex-col items-center justify-center gap-0.5 text-xs text-muted data-[status=active]:text-accent";
  return (
    <>
      <nav
        aria-label={t("common:a11y.mainNav")}
        className="fixed inset-x-0 bottom-0 z-10 flex h-14 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {primary.map((i) => (
          <Link key={i.to} to={i.to} activeOptions={{ exact: i.to === "/" }} className={tab}>
            <i.icon className="size-5" aria-hidden />
            {t(i.label)}
          </Link>
        ))}
        {/* design-ok: the tab that opens the More sheet */}
        <button type="button" className={tab} onClick={() => sheet.current?.showModal()}>
          <Ellipsis className="size-5" aria-hidden />
          {t("common:actions.more")}
        </button>
      </nav>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: backdrop click is a pointer shortcut; Escape closes natively */}
      <dialog
        ref={sheet}
        onClick={(e) => e.target === sheet.current && sheet.current?.close()}
        className="m-0 mt-auto w-full max-w-none rounded-t-lg border border-border bg-surface p-3 text-fg backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-0.5">
          {more.map((i) => (
            <Link
              key={i.to}
              to={i.to}
              activeOptions={{ exact: i.to === "/" }}
              className={linkClass}
              onClick={() => sheet.current?.close()}
            >
              <i.icon className="size-4.5" aria-hidden />
              {t(i.label)}
              <Badge to={i.to} />
            </Link>
          ))}
        </div>
        <SheetUser onNavigate={() => sheet.current?.close()} />
        <ThemeToggle className="mt-3" />
      </dialog>
    </>
  );
}

export function AppShell() {
  const { t } = useTranslation();
  useApplyBranding();
  const prefs = usePreferences().data?.values;
  if (prefs) setDateTimePrefs(prefs);
  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-fg"
      >
        {t("common:a11y.skipToContent")}
      </a>
      <Sidebar />
      <main
        id="main"
        key={`${prefs?.dateFormat}${prefs?.timeFormat}`}
        className={cx("flex min-w-0 flex-1 flex-col px-4 pb-24 pt-5 md:px-8 md:pb-10 md:pt-8")}
      >
        <div className="mx-auto w-full max-w-7xl flex-1">
          <Brand mobile />
          <ForbiddenBanner />
          <RollbackBanner />
          <UpdateBanner />
          <RouteGuard>
            <Outlet />
          </RouteGuard>
        </div>
        <div className="mx-auto w-full max-w-7xl">
          <Footer />
        </div>
      </main>
      <BottomNav />
      <ServerOverlay />
    </div>
  );
}
