import { DATE_FORMATS, type Preferences } from "@3d-maker-suite/core";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Combobox } from "../components/Combobox.tsx";
import { FormField, inputClass } from "../components/FormField.tsx";
import { SavePage, useAsk } from "../components/SaveBar.tsx";
import { cardGrid, Section } from "../components/Section.tsx";
import { Switch } from "../components/Switch.tsx";
import { useCan } from "../lib/auth.ts";
import { PrefsDraftContext, usePrefsDraft } from "../lib/preferences.ts";
import { ACCENTS, type Accent, useTheme } from "../lib/theme.ts";
import { ThemeToggle } from "../shell/ThemeToggle.tsx";
import { AboutSection } from "./settings/AboutSection.tsx";
import { BackupSection } from "./settings/BackupSection.tsx";
import { AppBrandingFields, CompanyBrandingFields } from "./settings/BrandingFields.tsx";
import {
  AccountingSwitch,
  AccountsSwitch,
  HubSwitch,
  ServerSection,
  StartAtLogin,
  ThisServer,
} from "./settings/ServerSection.tsx";

const ACCENT_LABELS = {
  teal: "settings:appearance.accents.teal",
  blue: "settings:appearance.accents.blue",
  violet: "settings:appearance.accents.violet",
  rose: "settings:appearance.accents.rose",
  amber: "settings:appearance.accents.amber",
} as const;

// Each code's label key, so the i18n check sees them; `CURRENCIES` orders the list.
const CURRENCY_LABELS = {
  EUR: "settings:general.currencies.EUR",
  USD: "settings:general.currencies.USD",
  GBP: "settings:general.currencies.GBP",
  CHF: "settings:general.currencies.CHF",
  CAD: "settings:general.currencies.CAD",
  AUD: "settings:general.currencies.AUD",
  JPY: "settings:general.currencies.JPY",
  CNY: "settings:general.currencies.CNY",
  SEK: "settings:general.currencies.SEK",
  NOK: "settings:general.currencies.NOK",
  DKK: "settings:general.currencies.DKK",
  PLN: "settings:general.currencies.PLN",
  CZK: "settings:general.currencies.CZK",
  HUF: "settings:general.currencies.HUF",
  RON: "settings:general.currencies.RON",
  BGN: "settings:general.currencies.BGN",
  TRY: "settings:general.currencies.TRY",
  BRL: "settings:general.currencies.BRL",
  MXN: "settings:general.currencies.MXN",
  INR: "settings:general.currencies.INR",
  KRW: "settings:general.currencies.KRW",
  SGD: "settings:general.currencies.SGD",
  HKD: "settings:general.currencies.HKD",
  TWD: "settings:general.currencies.TWD",
  NZD: "settings:general.currencies.NZD",
  ZAR: "settings:general.currencies.ZAR",
  ILS: "settings:general.currencies.ILS",
} as const;

// The currencies the picker offers. A saved currency outside this list (an older install, or an
// import) is offered too, by its code, so nothing is lost.
const CURRENCIES = [
  "EUR",
  "USD",
  "GBP",
  "CHF",
  "CAD",
  "AUD",
  "JPY",
  "CNY",
  "SEK",
  "NOK",
  "DKK",
  "PLN",
  "CZK",
  "HUF",
  "RON",
  "BGN",
  "TRY",
  "BRL",
  "MXN",
  "INR",
  "KRW",
  "SGD",
  "HKD",
  "TWD",
  "NZD",
  "ZAR",
  "ILS",
] as const;

/**
 * The General tab of Settings (`SettingsShell` holds the title and the tabs). Its preferences,
 * the server's address and start at login save together with one Save (6.4.0 Step 18b); theme,
 * accent, uploads and backups act at once.
 */
export function SettingsPage() {
  const { t } = useTranslation();
  /** The picker's options: named in the UI language ("settings:general.currencies.<code>"), plus
   * the saved code itself when it isn't listed, so an older value isn't lost. */
  const currencyOptions = (saved: string) => {
    const options: { value: string; label: string }[] = CURRENCIES.map((code) => ({
      value: code,
      label: t(CURRENCY_LABELS[code]),
    }));
    if (!CURRENCIES.includes(saved as (typeof CURRENCIES)[number]))
      options.unshift({ value: saved, label: saved });
    return options;
  };
  // A saved accounts switch reloads: off has no session, on sends everyone to the login.
  const reloadTo = useRef<string | null>(null);
  const prefs = usePrefsDraft((changed) => {
    if (changed.accountsEnabled !== undefined)
      reloadTo.current = changed.accountsEnabled ? "/login" : "/settings";
  });
  const accountsOff = useAsk();
  const { data, isError } = prefs.query;
  const can = {
    branding: useCan("settings.branding"),
    server: useCan("settings.server"),
    hub: useCan("hub.manage"),
    backup: useCan("settings.backup"),
    // Currency and the energy price are costs keys (costs.manage); they moved here from Quotes settings.
    costs: useCan("costs", "manage"),
  };
  const { accent, setAccent } = useTheme();

  if (isError)
    return (
      <p role="alert" className="text-bad">
        {t("settings:loadError")}
      </p>
    );
  if (!data || !prefs.values) return null;
  const v = prefs.values;
  const commit = prefs.set;

  return (
    <PrefsDraftContext.Provider value={prefs}>
      {prefs.mutation.isError && (
        <p role="alert" className="mb-4 text-bad">
          {t("settings:saveError")}
        </p>
      )}
      <SavePage
        dirty={prefs.dirty}
        onSave={prefs.save}
        beforeSave={() => (prefs.changed.accountsEnabled === false ? accountsOff.ask() : true)}
        afterSave={() => reloadTo.current && window.location.assign(reloadTo.current)}
      >
        <div className={cardGrid}>
          <Section title={t("settings:sections.general")}>
            <FormField label={t("settings:general.language")}>
              {(p) => (
                <Combobox {...p} value={v.language} options={[{ value: "en", label: "English" }]} />
              )}
            </FormField>
            <FormField label={t("settings:general.units")}>
              {(p) => (
                <Combobox
                  {...p}
                  value={v.units}
                  onChange={(x) => commit({ units: x as Preferences["units"] })}
                  options={[
                    { value: "metric", label: t("settings:general.unitsMetric") },
                    { value: "imperial", label: t("settings:general.unitsImperial") },
                  ]}
                />
              )}
            </FormField>
            <FormField label={t("settings:general.dateFormat")}>
              {(p) => (
                <Combobox
                  {...p}
                  value={v.dateFormat}
                  onChange={(x) => commit({ dateFormat: x as Preferences["dateFormat"] })}
                  options={DATE_FORMATS.map((f) => ({ value: f, label: f }))}
                />
              )}
            </FormField>
            <FormField label={t("settings:general.timeFormat")}>
              {(p) => (
                <Combobox
                  {...p}
                  value={v.timeFormat}
                  onChange={(x) => commit({ timeFormat: x as Preferences["timeFormat"] })}
                  options={[
                    { value: "24h", label: t("settings:general.time24h") },
                    { value: "12h", label: t("settings:general.time12h") },
                  ]}
                />
              )}
            </FormField>
            {can.costs && (
              <>
                <FormField
                  label={t("settings:general.currency")}
                  hint={t("settings:general.currencyHint")}
                >
                  {(p) => (
                    <Combobox
                      {...p}
                      value={v.currency}
                      onChange={(x) => commit({ currency: x })}
                      options={currencyOptions(v.currency)}
                    />
                  )}
                </FormField>
                <FormField label={t("settings:general.energyCost")}>
                  {(p) => (
                    <input
                      {...p}
                      className={inputClass}
                      key={`energy-${v.energyCostPerKwh}`}
                      type="number"
                      min={0}
                      step={0.01}
                      required
                      defaultValue={v.energyCostPerKwh}
                      onChange={(e) => commit({ energyCostPerKwh: e.target.valueAsNumber })}
                    />
                  )}
                </FormField>
              </>
            )}
            {can.server && (
              <div>
                <Switch
                  label={t("settings:general.tags")}
                  aria-describedby="tags-enabled-hint"
                  checked={v.tagsEnabled}
                  onChange={(e) => commit({ tagsEnabled: e.target.checked })}
                />
                <p id="tags-enabled-hint" className="text-muted">
                  {t("settings:general.tagsHint")}
                </p>
              </div>
            )}
            <AccountsSwitch confirm={accountsOff} />
            {can.hub && <HubSwitch />}
            <AccountingSwitch />
            <StartAtLogin />
            <div className="grid gap-1.5">
              <span className="font-medium">{t("settings:dataDir.label")}</span>
              <span className="text-muted wrap-anywhere">{data.dataDir}</span>
            </div>
          </Section>

          <Section title={t("settings:sections.appearance")}>
            <div className="grid gap-1.5">
              <span className="font-medium">{t("common:theme.label")}</span>
              <ThemeToggle className="w-40" />
            </div>
            <FormField label={t("settings:appearance.accent")}>
              {(p) => (
                <Combobox
                  {...p}
                  value={accent}
                  onChange={(x) => setAccent(x as Accent)}
                  options={ACCENTS.map((a) => ({ value: a, label: t(ACCENT_LABELS[a]) }))}
                />
              )}
            </FormField>
          </Section>

          {can.branding && (
            <Section title={t("settings:branding.title")} hint={t("settings:branding.everyone")}>
              <AppBrandingFields />
            </Section>
          )}

          {can.branding && (
            <Section
              title={t("settings:branding.company.title")}
              hint={t("settings:branding.company.hint")}
            >
              <CompanyBrandingFields />
            </Section>
          )}

          {can.server && (
            <Section title={t("settings:sections.server")} hint={t("settings:server.networkHint")}>
              <ServerSection />
            </Section>
          )}
          {can.server && <ThisServer />}

          {can.backup && (
            <Section title={t("settings:sections.backup")} hint={t("settings:backup.hint")}>
              <BackupSection />
            </Section>
          )}

          {can.server && (
            <Section title={t("settings:sections.about")} id="updates">
              <AboutSection />
            </Section>
          )}
        </div>
      </SavePage>
    </PrefsDraftContext.Provider>
  );
}
