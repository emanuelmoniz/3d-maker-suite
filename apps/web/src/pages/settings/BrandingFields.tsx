import { ACCENT_HEX } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { AccentField } from "../../components/AccentField.tsx";
import { Button } from "../../components/Button.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { Switch } from "../../components/Switch.tsx";
import { useMe } from "../../lib/auth.ts";
import { type BrandingKind, useBrandingUrl, useSaveBranding } from "../../lib/branding.ts";
import { useDefaultAccent, usePrefsDraftContext } from "../../lib/preferences.ts";
import { linkButton } from "../filament/SpoolDetailPage.tsx";

/** All branding images take the same types; the company logo goes into PDF quotes, which pdfkit
 * draws from PNG, JPEG and SVG only, so WebP is not accepted anywhere (6.4.1). */
const ACCEPT = "image/png,image/jpeg,image/svg+xml";

const IMAGES = {
  logo: {
    label: "settings:branding.logo.label",
    hint: "settings:branding.logo.hint",
    alt: "settings:branding.logo.alt",
    remove: "settings:branding.reset",
    error: "settings:branding.error",
  },
  favicon: {
    label: "settings:branding.favicon.label",
    hint: "settings:branding.favicon.hint",
    alt: "settings:branding.favicon.alt",
    remove: "settings:branding.reset",
    error: "settings:branding.error",
  },
  "company-logo": {
    label: "settings:branding.company.logo.label",
    hint: "settings:branding.company.logo.hint",
    alt: "settings:branding.company.logo.alt",
    remove: "settings:branding.company.removeLogo",
    error: "settings:branding.company.logoError",
  },
} as const;

const COMPANY_FIELDS = [
  { key: "companyName", label: "settings:branding.company.name", max: 120, type: "text" },
  {
    key: "companyAddressLine1",
    label: "settings:branding.company.addressLine1",
    max: 200,
    type: "text",
  },
  {
    key: "companyAddressLine2",
    label: "settings:branding.company.addressLine2",
    max: 200,
    type: "text",
  },
  {
    key: "companyPostalCode",
    label: "settings:branding.company.postalCode",
    max: 20,
    type: "text",
  },
  { key: "companyCity", label: "settings:branding.company.city", max: 100, type: "text" },
  { key: "companyCountry", label: "settings:branding.company.country", max: 100, type: "text" },
  { key: "companyEmail", label: "settings:branding.company.email", max: 254, type: "email" },
  { key: "companyPhone", label: "settings:branding.company.phone", max: 60, type: "tel" },
  { key: "companyWebsite", label: "settings:branding.company.website", max: 200, type: "text" },
  { key: "companyVat", label: "settings:branding.company.vat", max: 40, type: "text" },
] as const;

function ImageField({ kind }: { kind: BrandingKind }) {
  const { t } = useTranslation();
  const url = useBrandingUrl(kind);
  const { upload, remove } = useSaveBranding(kind);
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-1.5">
        <span className="font-medium">{t(IMAGES[kind].label)}</span>
        <HintIcon text={t(IMAGES[kind].hint)} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {url && (
          <img
            src={url}
            alt={t(IMAGES[kind].alt)}
            className="size-10 rounded-md border border-border object-contain"
          />
        )}
        <label className={`${linkButton} cursor-pointer focus-within:outline-2`}>
          {t("settings:branding.upload")}
          <input
            type="file"
            accept={ACCEPT}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload.mutate(file);
              e.target.value = "";
            }}
          />
        </label>
        {url && (
          <Button variant="ghost" onClick={() => remove.mutate()}>
            {t(IMAGES[kind].remove)}
          </Button>
        )}
      </div>
      {(upload.isError || remove.isError) && (
        <p role="alert" className="text-bad">
          {t(IMAGES[kind].error)}
        </p>
      )}
    </div>
  );
}

/** Custom app name (empty = default) and show-name, saved with the page; logo and favicon upload at once. */
export function AppBrandingFields() {
  const { t } = useTranslation();
  const { values, saved, set } = usePrefsDraftContext();
  const name = saved?.appName ?? "";
  const showName = values?.brandShowName ?? true;
  return (
    <>
      <FormField label={t("settings:branding.name")} hint={t("settings:branding.nameHint")}>
        {(p) => (
          <input
            {...p}
            className={inputClass}
            key={`name-${name}`}
            defaultValue={name}
            maxLength={60}
            placeholder={t("common:appName")}
            onChange={(e) => set({ appName: e.target.value.trim() })}
          />
        )}
      </FormField>
      <div className="flex items-center gap-1.5">
        <Switch
          label={t("settings:branding.showName")}
          checked={showName}
          onChange={(e) => set({ brandShowName: e.target.checked })}
        />
        <HintIcon text={t("settings:branding.showNameHint")} />
      </div>
      <ImageField kind="logo" />
      <ImageField kind="favicon" />
    </>
  );
}

/** The company on quote documents and emails, saved with the page; re-keyed by the saved value. */
export function CompanyBrandingFields() {
  const { t } = useTranslation();
  const { values, saved, set } = usePrefsDraftContext();
  // The company's accent (6.7.0 Step 3): only with accounts, where each person's own accent in
  // Appearance can't be "the" accent an email or document takes.
  const me = useMe();
  const defaultHex = useDefaultAccent();
  const defaultAccentName =
    Object.keys(ACCENT_HEX).find((name) => ACCENT_HEX[name] === defaultHex) ?? defaultHex;
  return (
    <>
      {COMPANY_FIELDS.map(({ key, label, max, type }) => {
        const value = saved?.[key] ?? "";
        return (
          <FormField key={key} label={t(label)}>
            {(p) => (
              <input
                {...p}
                key={value}
                type={type}
                className={inputClass}
                defaultValue={value}
                maxLength={max}
                onChange={(e) => set({ [key]: e.target.value.trim() })}
              />
            )}
          </FormField>
        );
      })}
      {me && (
        <AccentField
          label={t("settings:branding.company.accent")}
          hint={t("settings:branding.company.accentHint")}
          value={values?.companyAccent ?? defaultAccentName}
          onChange={(a) => set({ companyAccent: a })}
        />
      )}
      <ImageField kind="company-logo" />
    </>
  );
}
