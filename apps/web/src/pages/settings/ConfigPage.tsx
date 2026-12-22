import { DEVICE_FOLDER_MAX_MB_LIMIT, type Preferences } from "@3d-maker-suite/core";
import { type LinkProps, Navigate, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { inputClass } from "../../components/FormField.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { SavePage } from "../../components/SaveBar.tsx";
import {
  ACCOUNT_TYPE,
  type SettingsModule,
  useSettingsAccess,
} from "../../components/SettingsLink.tsx";
import { Tabs } from "../../components/Tabs.tsx";
import { usePrefsDraft } from "../../lib/preferences.ts";
import { PresetsTab } from "../presets/LibraryTab.tsx";
import { AccountSources } from "./AccountSources.tsx";
import { CatalogSources } from "./CatalogSources.tsx";
import { ProjectConsumers, ProjectSources } from "./ProjectSources.tsx";
import { CatalogConsumers } from "./ReceiveSources.tsx";

/** Data types: their settings have General and Sources tabs (ADR-0021). */
const SOURCE_MODULES: SettingsModule[] = ["printers", "prints", "filament", "projects", "catalog"];

export type NumKey =
  | "energyCostPerKwh"
  | "printerLifetimeHours"
  | "accessoryLifetimeHours"
  | "gramsPerHour"
  | "laborRatePerHour"
  | "projectLaborRatePerHour"
  | "failureMarginPct"
  | "markupPct"
  | "lowSpoolGrams"
  | "maintenanceLeadDays"
  | "maintenanceLeadHours"
  | "maintenanceLeadPrints"
  | "projectScanMaxFiles"
  | "deviceFolderMaxMb"
  | "viewerMaxMb"
  | "projectUploadMaxMb";

export type ConfigCtx = {
  /** What is saved with this page's edits over it. */
  v: Preferences;
  /** What is saved: fields that keep their own text re-key by it. */
  saved: Preferences;
  /** Edits the page's draft; its Save sends it (6.4.0 Step 18b). */
  set: (patch: Partial<Preferences>) => void;
  /** Number input into the draft (uncontrolled, re-keyed by the saved value). */
  num: (key: NumKey, field: object) => ReactNode;
};

/**
 * Shell of a module config page: header with back link, load/save errors, and the General tab's
 * preferences as a draft with one Save bar.
 */
export function ConfigPage({
  module,
  children,
}: {
  module: SettingsModule;
  children: (ctx: ConfigCtx) => ReactNode;
}) {
  const { t } = useTranslation();
  const prefs = usePrefsDraft();
  const { data, isError } = prefs.query;
  const title = t("common:actions.moduleSettings", { module: t(`nav:items.${module}.label`) });
  // Hub management and Logs are tabs of Settings (6.1.0 Step 15); Catalog is a page again.
  // With Accounting off there is no Quotes page to go back to: its switch is on Settings.
  const noQuotes = module === "quotes" && data?.values.accountingEnabled === false;
  const backTo = {
    to: (noQuotes
      ? "/settings"
      : module === "hub" || module === "logs"
        ? `/settings/${module}`
        : `/${module}`) as LinkProps["to"],
  };
  const base = `/${module}/settings`;
  // Only the pathname: a re-render on every location change would make a `Navigate` below
  // navigate again on each one, and never stop.
  const path = useLocation({ select: (l) => l.pathname });
  const tab0 =
    path === `${base}/sources`
      ? "sources"
      : path === `${base}/consumers`
        ? "consumers"
        : path === `${base}/library`
          ? "library"
          : "general";
  const hasTabs = SOURCE_MODULES.includes(module);
  // An editor with a sync or review task gets only Sources and Consumers (ADR-0012, ADR-0021).
  // The route decides who opens which address (6.2.0 Step 3f); this only picks the tab.
  const { settings: allowed, loading } = useSettingsAccess(module);
  const tab = !hasTabs ? "general" : allowed || tab0 === "consumers" ? tab0 : "sources";
  const accountType = ACCOUNT_TYPE[module];

  if (loading) return null;
  if (isError)
    return (
      <>
        <PageHeader title={title} backTo={backTo} />
        <p role="alert" className="text-bad">
          {t("settings:loadError")}
        </p>
      </>
    );
  if (!data) return null;
  const hub = data.values.hubEnabled;
  // The library is the hub's: without the hub there is no tab.
  if (tab === "library" && !hub) return <Navigate to={base as LinkProps["to"]} replace />;
  // Only machines get projects; this server's own slicer can get the catalog without the hub.
  const consumers = module === "catalog" || (module === "projects" && hub);
  if (tab === "consumers" && !consumers) return <Navigate to={base as LinkProps["to"]} replace />;
  const saved = data.values;
  const v = prefs.values ?? saved;
  const set = prefs.set;
  // `key` must be passed directly in JSX; React warns when it arrives through a spread.
  const num = (key: NumKey, field: object) => (
    <input
      key={`${key}-${saved[key]}`}
      {...field}
      className={inputClass}
      type="number"
      min={
        key === "projectScanMaxFiles"
          ? 100
          : key === "viewerMaxMb" ||
              key === "projectUploadMaxMb" ||
              key === "deviceFolderMaxMb" ||
              key === "gramsPerHour"
            ? 1
            : 0
      }
      max={
        key === "projectScanMaxFiles"
          ? 100_000
          : key === "deviceFolderMaxMb"
            ? DEVICE_FOLDER_MAX_MB_LIMIT
            : undefined
      }
      step={
        key === "energyCostPerKwh" ||
        key === "laborRatePerHour" ||
        key === "projectLaborRatePerHour"
          ? 0.01
          : key.endsWith("Pct")
            ? 0.1
            : 1
      }
      required
      defaultValue={saved[key]}
      onChange={(e) => set({ [key]: e.target.valueAsNumber })}
    />
  );

  return (
    <>
      <PageHeader title={title} backTo={backTo} />
      {prefs.mutation.isError && (
        <p role="alert" className="mb-4 text-bad">
          {t("settings:saveError")}
        </p>
      )}
      {hasTabs && (
        <Tabs
          label={t("settings:tabs.label")}
          items={[
            ...(allowed
              ? [{ to: base as LinkProps["to"], label: t("settings:tabs.general"), exact: true }]
              : []),
            { to: `${base}/sources` as LinkProps["to"], label: t("settings:tabs.sources") },
            ...(consumers
              ? [
                  {
                    to: `${base}/consumers` as LinkProps["to"],
                    label: t("settings:tabs.consumers"),
                  },
                ]
              : []),
            ...(module === "catalog" && hub
              ? [{ to: `${base}/library` as LinkProps["to"], label: t("settings:tabs.library") }]
              : []),
          ]}
        />
      )}
      {tab === "sources" && accountType ? (
        <AccountSources type={accountType} />
      ) : tab === "sources" && module === "catalog" ? (
        <div className="grid gap-10">
          <CatalogSources />
        </div>
      ) : tab === "sources" && module === "projects" ? (
        <ProjectSources />
      ) : tab === "consumers" && module === "catalog" ? (
        <CatalogConsumers />
      ) : tab === "consumers" ? (
        <ProjectConsumers />
      ) : tab === "library" ? (
        <PresetsTab />
      ) : (
        <SavePage dirty={prefs.dirty} onSave={prefs.save}>
          {children({ v, saved, set, num })}
        </SavePage>
      )}
    </>
  );
}
