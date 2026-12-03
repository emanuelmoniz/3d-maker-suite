import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { Switch } from "../../components/Switch.tsx";
import { type BrandingKind, useBrandingUrl, useSaveBranding } from "../../lib/branding.ts";
import { usePreferences, useSavePreferences } from "../../lib/preferences.ts";
import { linkButton } from "../filament/SpoolDetailPage.tsx";

const APP_IMAGE = {
  accept: "image/png,image/jpeg,image/webp",
  remove: "settings:branding.reset",
  error: "settings:branding.error",
} as const;

const IMAGES = {
  logo: {
    ...APP_IMAGE,
    label: "settings:branding.logo.label",
    hint: "settings:branding.logo.hint",
    alt: "settings:branding.logo.alt",
  },
  favicon: {
    ...APP_IMAGE,
    label: "settings:branding.favicon.label",
    hint: "settings:branding.favicon.hint",
    alt: "settings:branding.favicon.alt",
  },
  "company-logo": {
    accept: "image/png,image/jpeg,image/svg+xml",
    remove: "settings:branding.company.removeLogo",
    error: "settings:branding.company.logoError",
    label: "settings:branding.company.logo.label",
    hint: "settings:branding.company.logo.hint",
    alt: "settings:branding.company.logo.alt",
  },
} as const;

const COMPANY_FIELDS = [
  { key: "companyName", label: "settings:branding.company.name", max: 120, type: "text" },
  { key: "companyAddress", label: "settings:branding.company.address", max: 500, type: "lines" },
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
      <span className="font-medium">{t(IMAGES[kind].label)}</span>
      <p className="text-muted">{t(IMAGES[kind].hint)}</p>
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
            accept={IMAGES[kind].accept}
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

/** Custom app name (empty = default), logo and favicon. */
function AppFields() {
  const { t } = useTranslation();
  const values = usePreferences().data?.values;
  const name = values?.appName ?? "";
  const showName = values?.brandShowName ?? true;
  const save = useSavePreferences();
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
            onBlur={(e) => {
              const next = e.target.value.trim();
              if (next !== name) save.mutate({ appName: next });
            }}
          />
        )}
      </FormField>
      <Switch
        label={t("settings:branding.showName")}
        checked={showName}
        disabled={save.isPending}
        onChange={(e) => save.mutate({ brandShowName: e.target.checked })}
      />
      <p className="-mt-2 text-muted">{t("settings:branding.showNameHint")}</p>
      <ImageField kind="logo" />
      <ImageField kind="favicon" />
    </>
  );
}

/** The company on quote documents and emails. Text commits on blur, re-keyed by the saved value. */
function CompanyFields() {
  const { t } = useTranslation();
  const values = usePreferences().data?.values;
  const save = useSavePreferences();
  return (
    <>
      {COMPANY_FIELDS.map(({ key, label, max, type }) => {
        const value = values?.[key] ?? "";
        return (
          <FormField key={key} label={t(label)}>
            {(p) => {
              const field = {
                ...p,
                defaultValue: value,
                maxLength: max,
                onBlur: (e: { target: { value: string } }) => {
                  const next = e.target.value.trim();
                  if (next !== value) save.mutate({ [key]: next });
                },
              };
              return type === "lines" ? (
                <textarea key={value} {...field} className={`${inputClass} h-24 py-2`} />
              ) : (
                <input key={value} {...field} type={type} className={inputClass} />
              );
            }}
          </FormField>
        );
      })}
      <ImageField kind="company-logo" />
      {save.isError && (
        <p role="alert" className="text-bad">
          {t("settings:saveError")}
        </p>
      )}
    </>
  );
}

export function BrandingFields() {
  const { t } = useTranslation();
  return (
    <>
      <h3 className="font-semibold">{t("settings:branding.app")}</h3>
      <AppFields />
      <h3 className="border-t border-border pt-4 font-semibold">
        {t("settings:branding.company.title")}
      </h3>
      <p className="-mt-2 text-muted">{t("settings:branding.company.hint")}</p>
      <CompanyFields />
    </>
  );
}
