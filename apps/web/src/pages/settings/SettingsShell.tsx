import { useQuery } from "@tanstack/react-query";
import { type LinkProps, Navigate, Outlet, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { NestedPageHeader, PageHeader } from "../../components/PageHeader.tsx";
import { Tabs } from "../../components/Tabs.tsx";
import { api } from "../../lib/api.ts";
import { meQuery, useCan } from "../../lib/auth.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { useUsersShown } from "../../lib/users.ts";
import { RestoreBanner } from "./BackupSection.tsx";
import { ServerActions } from "./ServerSection.tsx";

/** Hours:minutes:seconds the server has been up, ticking each second from its reported start. */
function ServerUptime() {
  const { t } = useTranslation();
  const { data } = useQuery({
    queryKey: ["health"],
    queryFn: () => api<{ startedAt: string }>("GET", "/api/health"),
    refetchInterval: 30_000,
  });
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!data) return null;
  const total = Math.max(0, Math.floor((now - Date.parse(data.startedAt)) / 1000));
  const time = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return t("settings:uptime", { time });
}

/**
 * Settings' tabs (6.1.0 Step 15), each with the right its page had in the sidebar. `shown` puts it
 * in the row, `open` lets its address open: logs stay readable while logging is off, and without
 * an account the Users address still offers the first admin.
 */
function useSettingsTabs() {
  const { t } = useTranslation();
  const values = usePreferences().data?.values;
  const hub = useCan("hub.manage") && !!values?.hubEnabled;
  // The Tags tab (6.9.0 Step 5h): the right and the switch, like the hub line.
  const tags = useCan("tags.manage") && !!values?.tagsEnabled;
  // Integrations is for integrations.manage (ADR-0012, 6.3.0 Step 8g): an editor syncs and
  // reviews from the Sources tabs and Catalog → Sources.
  const integrations = useCan("integrations.manage");
  const users = useUsersShown();
  const logs = useCan("settings.logs");
  const accounting = useCan("costs", "manage") && !!values?.accountingEnabled;
  const emails = useCan("settings.emails");
  // The AI tab (6.9.0 Step 5d): the right and the switch, like the hub line.
  const ai = useCan("settings.ai") && !!values?.aiEnabled;
  return [
    { to: "/settings/hub", label: t("settings:tabs.hub"), shown: hub, open: hub },
    { to: "/settings/tags", label: t("settings:tabs.tags"), shown: tags, open: tags },
    {
      to: "/settings/integrations",
      label: t("settings:tabs.integrations"),
      shown: integrations,
      open: integrations,
    },
    { to: "/settings/users", label: t("settings:tabs.users"), shown: users, open: users },
    {
      to: "/settings/accounting",
      label: t("settings:tabs.accounting"),
      shown: accounting,
      open: accounting,
    },
    // The document templates left Accounting for it (6.5.0 Step 2): the same right and switch.
    {
      to: "/settings/documents",
      label: t("settings:tabs.documents"),
      shown: accounting,
      open: accounting,
    },
    { to: "/settings/emails", label: t("settings:tabs.emails"), shown: emails, open: emails },
    { to: "/settings/ai", label: t("settings:tabs.ai"), shown: ai, open: ai },
    {
      to: "/settings/data",
      label: t("settings:tabs.data"),
      shown: integrations,
      open: integrations,
    },
    {
      to: "/settings/logs",
      label: t("settings:tabs.logs"),
      shown: logs,
      open: logs,
    },
  ];
}

/** The Settings page: its title, a tab per part, and the open tab's page. */
export function SettingsShell() {
  const { t } = useTranslation();
  const me = useQuery(meQuery);
  const prefs = usePreferences();
  const tabs = useSettingsTabs();
  // Only the pathname: a re-render on every location change would make the `Navigate` below
  // navigate again on each one, and never stop.
  const path = useLocation({ select: (l) => l.pathname });
  if (!me.data || (!prefs.data && !prefs.isError)) return null;
  const current = tabs.find((tab) => path === tab.to || path.startsWith(`${tab.to}/`));
  // The tab's right is its route's (6.2.0 Step 3f): without it the guard shows "You can't open
  // this" and the shell never renders. What's left is the app's state: the hub, AI or accounts
  // switched off, or Integrations without integrations.manage; that lands on General.
  const denied = !!current && !current.open;
  if (denied) return <Navigate to="/settings" replace />;
  const general = !current;
  return (
    <>
      <PageHeader
        title={t("nav:items.settings.label")}
        description={general ? <ServerUptime /> : undefined}
        actions={general ? <ServerActions /> : undefined}
      />
      <RestoreBanner />
      <Tabs
        label={t("settings:tabs.label")}
        items={[
          { to: "/settings", label: t("settings:tabs.general"), exact: true },
          ...tabs
            .filter((tab) => tab.shown)
            .map((tab) => ({ to: tab.to as LinkProps["to"], label: tab.label })),
        ]}
      />
      <NestedPageHeader.Provider value>{!denied && <Outlet />}</NestedPageHeader.Provider>
    </>
  );
}
