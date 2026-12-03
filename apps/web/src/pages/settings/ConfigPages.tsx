import {
  DEVICE_FOLDER_MAX_MB_LIMIT,
  REVIEW_POLICIES,
  type ReviewPolicy,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { REVIEW_LEVEL_LABELS } from "../../components/ReviewLevelField.tsx";
import { cardGrid, Section } from "../../components/Section.tsx";
import { useAlertCoverage } from "../../lib/alerts.ts";
import { useCan } from "../../lib/auth.ts";
import { textLink } from "../../lib/cx.ts";
import { formatList, formatMegabytes, formatSize } from "../../lib/format.ts";
import { useVersionsUsage } from "../../lib/hub.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { usePrinters } from "../../lib/printers.ts";
import { useEmptyProjectTrash, useProjectTrash } from "../../lib/projects.ts";
import { ChannelCards } from "../alerts/ChannelsSection.tsx";
import { type ConfigCtx, ConfigPage } from "./ConfigPage.tsx";
import { LogSection } from "./LogSection.tsx";
import { ProjectRoots } from "./ProjectRoots.tsx";

type BoolKey =
  | "printerCountInCosts"
  | "includeMaintenanceCost"
  | "accessoryIncludeMaintenanceCost"
  | "accessoryCountInCosts";

export function CostsConfigPage() {
  const { t } = useTranslation();
  const lifetimes = useCan("printers", "manage");
  const check = ({ v, set }: ConfigCtx, key: BoolKey, label: string, hint: string) => (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={v[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      <span>
        <span className="font-medium">{label}</span>
        <span className="block text-muted">{hint}</span>
      </span>
    </label>
  );
  return (
    <ConfigPage module="quotes">
      {(ctx) => {
        const { saved, set, num } = ctx;
        return (
          <>
            <div className={cardGrid}>
              <Section title={t("settings:sections.costs")}>
                <FormField
                  label={t("settings:costs.currency")}
                  hint={t("settings:costs.currencyHint")}
                >
                  {(p) => (
                    <input
                      {...p}
                      className={inputClass}
                      key={`cur-${saved.currency}`}
                      defaultValue={saved.currency}
                      required
                      maxLength={3}
                      pattern="\s*[A-Za-z]{3}\s*"
                      onChange={(e) => set({ currency: e.target.value.trim().toUpperCase() })}
                    />
                  )}
                </FormField>
                <FormField label={t("settings:costs.energyCost")}>
                  {(p) => num("energyCostPerKwh", p)}
                </FormField>
                <FormField label={t("settings:costs.laborRate")}>
                  {(p) => num("laborRatePerHour", p)}
                </FormField>
                <FormField label={t("settings:costs.failureMargin")}>
                  {(p) => num("failureMarginPct", p)}
                </FormField>
                <FormField label={t("settings:costs.markup")}>
                  {(p) => num("markupPct", p)}
                </FormField>
              </Section>
              <Section title={t("settings:costs.printers")}>
                {check(
                  ctx,
                  "printerCountInCosts",
                  t("settings:costs.printerCount"),
                  t("settings:costs.printerCountHint"),
                )}
                {check(
                  ctx,
                  "includeMaintenanceCost",
                  t("settings:costs.maintenance"),
                  t("settings:costs.maintenanceHint"),
                )}
              </Section>
              <Section title={t("settings:costs.accessories")}>
                {check(
                  ctx,
                  "accessoryCountInCosts",
                  t("settings:costs.accessoryCount"),
                  t("settings:costs.accessoryCountHint"),
                )}
                {check(
                  ctx,
                  "accessoryIncludeMaintenanceCost",
                  t("settings:costs.maintenance"),
                  t("settings:costs.accessoryMaintenanceHint"),
                )}
              </Section>
            </div>
            {lifetimes && (
              <p className="text-muted">
                <Trans
                  i18nKey="settings:costs.lifetimes"
                  components={{ printers: <Link to="/printers/settings" className={textLink} /> }}
                />
              </p>
            )}
          </>
        );
      }}
    </ConfigPage>
  );
}

export function PrintsConfigPage() {
  const { t } = useTranslation();
  return (
    <ConfigPage module="prints">
      {({ v, saved, set, num }) => {
        const reasons = saved.failureReasons.join("\n");
        return (
          <div className={cardGrid}>
            <Section title={t("settings:sections.prints")}>
              <FormField label={t("settings:prints.pace")} hint={t("settings:prints.paceHint")}>
                {(p) => num("gramsPerHour", p)}
              </FormField>
              <FormField label={t("settings:prints.label")} hint={t("settings:prints.hint")}>
                {(p) => (
                  <textarea
                    {...p}
                    className={`${inputClass} h-24 py-2`}
                    key={`reasons-${reasons}`}
                    defaultValue={reasons}
                    onChange={(e) => set({ failureReasons: toLines(e.target.value) })}
                  />
                )}
              </FormField>
            </Section>
            <Section title={t("common:reviewLevel.label")}>
              <p className="text-muted">{t("common:reviewLevel.global")}</p>
              <FormField label={t("common:reviewLevel.label")}>
                {(p) => (
                  <Combobox
                    {...p}
                    value={v.printReview}
                    onChange={(x) => set({ printReview: x as ReviewPolicy })}
                    options={REVIEW_POLICIES.map((l) => ({
                      value: l,
                      label: t(REVIEW_LEVEL_LABELS[l]),
                    }))}
                  />
                )}
              </FormField>
            </Section>
          </div>
        );
      }}
    </ConfigPage>
  );
}

export function ProjectsConfigPage() {
  const { t } = useTranslation();
  const hubOn = !!usePreferences().data?.values.hubEnabled;
  return (
    <ConfigPage module="projects">
      {({ num }) => (
        <>
          <Section title={t("settings:projects.roots")} help={{ page: "Project-Folders" }}>
            <ProjectRoots />
          </Section>
          <div className={cardGrid}>
            <Section title={t("settings:projects.scanning")}>
              <FormField
                label={t("settings:projects.maxFiles")}
                hint={t("settings:projects.maxFilesHint")}
              >
                {(p) => num("projectScanMaxFiles", p)}
              </FormField>
              <FormField
                label={t("settings:projects.viewerMax")}
                hint={t("settings:projects.viewerMaxHint")}
              >
                {(p) => num("viewerMaxMb", p)}
              </FormField>
              <FormField
                label={t("settings:projects.uploadMax")}
                hint={t("settings:projects.uploadMaxHint")}
              >
                {(p) => num("projectUploadMaxMb", p)}
              </FormField>
            </Section>
            {hubOn && (
              <Section title={t("settings:projects.hubDevices")}>
                <FormField
                  label={t("settings:projects.deviceFolderMax")}
                  hint={t("settings:projects.deviceFolderMaxHint", {
                    max: DEVICE_FOLDER_MAX_MB_LIMIT,
                  })}
                >
                  {(p) => num("deviceFolderMaxMb", p)}
                </FormField>
              </Section>
            )}
            <Section title={t("settings:projects.trash")}>
              <ProjectTrash />
            </Section>
          </div>
        </>
      )}
    </ConfigPage>
  );
}

/** Deleted project files wait in a trash folder inside each project folder root until emptied here. */
function ProjectTrash() {
  const { t } = useTranslation();
  const trash = useProjectTrash().data;
  const empty = useEmptyProjectTrash();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="grid gap-2">
      <span className="text-muted">{t("settings:projects.trashHint")}</span>
      <div className="flex flex-wrap items-center gap-3">
        <span aria-live="polite">
          {trash &&
            (trash.items
              ? t("settings:projects.trashSize", {
                  count: trash.items,
                  size: formatMegabytes(trash.bytes),
                })
              : t("settings:projects.trashNone"))}
        </span>
        <Button
          variant="danger"
          disabled={!trash?.items}
          busy={empty.isPending}
          onClick={() => setConfirming(true)}
        >
          {t("settings:projects.trashEmpty")}
        </Button>
      </div>
      {empty.isError && (
        <p role="alert" className="text-bad">
          {t("settings:projects.trashError")}
        </p>
      )}
      <ConfirmDialog
        open={confirming}
        title={t("settings:projects.trashConfirmTitle")}
        description={t("settings:projects.trashConfirm")}
        confirmLabel={t("settings:projects.trashEmpty")}
        destructive
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          empty.mutate();
        }}
      />
    </div>
  );
}

/** ADR-0016: a condition kind no enabled user gets would be raised for nobody. */
function Uncovered() {
  const { t } = useTranslation();
  const kinds = useAlertCoverage().data ?? [];
  const roles = useCan("users.manage");
  if (!kinds.length) return null;
  return (
    <p role="status" className="text-warn">
      {t("settings:alerts.uncovered", {
        count: kinds.length,
        kinds: formatList(kinds.map((k) => t(`alerts:kindNames.${k}`))),
      })}{" "}
      {roles && (
        <Link to="/settings/roles" className={textLink}>
          {t("settings:alerts.editRoles")}
        </Link>
      )}
    </p>
  );
}

export function AlertsConfigPage() {
  const { t } = useTranslation();
  const emails = useCan("settings.emails");
  return (
    <ConfigPage module="alerts">
      {({ num }) => (
        <div className={cardGrid}>
          <Section title={t("settings:sections.alerts")}>
            <p className="text-muted">{t("settings:alerts.hint")}</p>
            {/* The mail server moved to Settings → Emails (6.4.0 Step 19). */}
            {emails && (
              <p className="text-muted">
                <Trans
                  i18nKey="settings:alerts.emailMoved"
                  components={{ emails: <Link to="/settings/emails" className={textLink} /> }}
                />
              </p>
            )}
            <Uncovered />
            <FormField label={t("settings:alerts.lowSpool")}>
              {(p) => num("lowSpoolGrams", p)}
            </FormField>
            <FormField label={t("settings:alerts.maintenanceLead")}>
              {(p) => num("maintenanceLeadDays", p)}
            </FormField>
            <FormField label={t("settings:alerts.maintenanceLeadHours")}>
              {(p) => num("maintenanceLeadHours", p)}
            </FormField>
            <FormField label={t("settings:alerts.maintenanceLeadPrints")}>
              {(p) => num("maintenanceLeadPrints", p)}
            </FormField>
          </Section>
          <ChannelCards only="ntfy" />
        </div>
      )}
    </ConfigPage>
  );
}

export function PrintersConfigPage() {
  const { t } = useTranslation();
  const printers = usePrinters({ archived: false }).data?.items ?? [];
  const catalog = useCan("catalog", "read");
  return (
    <ConfigPage module="printers">
      {({ v, saved, set, num }) => {
        return (
          <>
            <div className={cardGrid}>
              <Section title={t("settings:sections.printers")}>
                <FormField
                  label={t("settings:printers.default")}
                  hint={t("settings:printers.defaultHint")}
                >
                  {(p) => (
                    <Combobox
                      {...p}
                      value={v.defaultPrinterId ?? ""}
                      onChange={(x) => set({ defaultPrinterId: x || null })}
                      options={[
                        { value: "", label: t("settings:printers.defaultNone") },
                        ...printers.map((pr) => ({ value: pr.id, label: pr.name })),
                      ]}
                    />
                  )}
                </FormField>
                <FormField label={t("settings:printers.label")} hint={t("settings:printers.hint")}>
                  {(p) => (
                    <LinesInput
                      {...p}
                      lines={saved.printerStates}
                      onLines={(printerStates) => set({ printerStates })}
                    />
                  )}
                </FormField>
                <FormField
                  label={t("settings:printers.lifetime")}
                  hint={t("settings:printers.lifetimeHint")}
                >
                  {(p) => num("printerLifetimeHours", p)}
                </FormField>
              </Section>
              <Section title={t("settings:sections.accessories")}>
                <FormField
                  label={t("settings:printers.accessoryLifetime")}
                  hint={t("settings:printers.accessoryLifetimeHint")}
                >
                  {(p) => num("accessoryLifetimeHours", p)}
                </FormField>
              </Section>
            </div>
            {catalog && (
              <p className="text-muted">
                <Trans
                  i18nKey="catalog:moved"
                  components={{
                    catalog: <Link to="/catalog/printers" className={textLink} />,
                  }}
                />
              </p>
            )}
          </>
        );
      }}
    </ConfigPage>
  );
}

/** One value per line: blank lines and repeats dropped. */
const toLines = (text: string) => [
  ...new Set(
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean),
  ),
];

/** One value per line into the draft, never left empty. `lines`: what is saved. */
function LinesInput({
  lines,
  onLines,
  ...p
}: {
  lines: string[];
  onLines: (lines: string[]) => void;
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}) {
  const text = lines.join("\n");
  return (
    <textarea
      {...p}
      className={`${inputClass} h-24 py-2`}
      key={text}
      defaultValue={text}
      required
      onChange={(e) => onLines(toLines(e.target.value))}
    />
  );
}

export function OrdersConfigPage() {
  const { t } = useTranslation();
  return (
    <ConfigPage module="orders">
      {({ saved, set }) => (
        <div className={cardGrid}>
          <Section title={t("settings:sections.orders")}>
            <FormField label={t("settings:orders.label")} hint={t("settings:orders.hint")}>
              {(p) => (
                <LinesInput
                  {...p}
                  lines={saved.orderStatuses}
                  onLines={(orderStatuses) => set({ orderStatuses })}
                />
              )}
            </FormField>
          </Section>
        </div>
      )}
    </ConfigPage>
  );
}

/** Logs settings (6.1.0 Step 16): on/off, what is kept and for how long. */
export function LogsConfigPage() {
  const { t } = useTranslation();
  return (
    <ConfigPage module="logs">
      {(ctx) => (
        <div className={cardGrid}>
          <Section title={t("settings:sections.logs")} help={{ page: "Logs", section: "logs-tab" }}>
            <LogSection {...ctx} />
          </Section>
        </div>
      )}
    </ConfigPage>
  );
}

/** Hub management settings: the sync (mass delete guard) and file versions. */
export function HubConfigPage() {
  const { t } = useTranslation();
  const usage = useVersionsUsage().data;
  return (
    <ConfigPage module="hub">
      {({ v: values, saved, set }) => {
        const { hubVersions: versions, hubDefaultSyncMode: syncMode } = values;
        const number = (key: "hubDeleteGuard" | "hubVersionsKeep", max: number) => (p: object) => (
          <input
            key={saved[key]}
            {...p}
            className={inputClass}
            type="number"
            required
            min={1}
            max={max}
            step={1}
            defaultValue={saved[key]}
            onChange={(e) => set({ [key]: e.target.valueAsNumber })}
          />
        );
        return (
          <div className={cardGrid}>
            <Section
              title={t("hub:settings.title")}
              help={{ page: "Hub-Management", section: "devices" }}
            >
              <FormField
                label={t("hub:settings.deleteGuard")}
                hint={t("hub:settings.deleteGuardHint")}
              >
                {number("hubDeleteGuard", 10_000)}
              </FormField>
              <FormField
                label={t("hub:settings.defaultSyncMode")}
                hint={t("hub:settings.defaultSyncModeHint")}
              >
                {(p) => (
                  <Combobox
                    {...p}
                    value={syncMode}
                    onChange={(x) =>
                      (x === "all" || x === "selected") && set({ hubDefaultSyncMode: x })
                    }
                    options={[
                      { value: "selected", label: t("hub:settings.newMachines.selected") },
                      { value: "all", label: t("hub:settings.newMachines.all") },
                    ]}
                  />
                )}
              </FormField>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={versions}
                  onChange={(e) => set({ hubVersions: e.target.checked })}
                />
                <span className="font-medium">{t("hub:settings.versions")}</span>
              </label>
              <p className="text-muted">{t("hub:settings.versionsHint")}</p>
              {versions && (
                <FormField
                  label={t("hub:settings.versionsKeep")}
                  hint={t("hub:settings.versionsKeepHint")}
                >
                  {number("hubVersionsKeep", 100)}
                </FormField>
              )}
              {usage && (versions || usage.files > 0) && (
                <p className="text-muted">
                  {t("hub:settings.usage", { count: usage.files, size: formatSize(usage.bytes) })}
                </p>
              )}
            </Section>
          </div>
        );
      }}
    </ConfigPage>
  );
}

export function FilamentConfigPage() {
  const { t } = useTranslation();
  return (
    <ConfigPage module="filament">
      {({ num }) => (
        <div className={cardGrid}>
          <Section title={t("settings:sections.filament")}>
            <FormField label={t("settings:alerts.lowSpool")}>
              {(p) => num("lowSpoolGrams", p)}
            </FormField>
          </Section>
        </div>
      )}
    </ConfigPage>
  );
}

// Nothing to set by hand yet: the tabs are here so their Sources and Library have a home.
export function CatalogConfigPage() {
  const { t } = useTranslation();
  return (
    <ConfigPage module="catalog">
      {() => <p className="text-muted">{t("settings:catalog.nothing")}</p>}
    </ConfigPage>
  );
}
