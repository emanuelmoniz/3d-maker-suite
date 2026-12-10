import {
  addressVars,
  companyVars,
  EMAIL_TEMPLATE_TYPES,
  EMAIL_VARIABLES,
  type EmailTemplate,
  type EmailTemplateInput,
  type EmailTemplateType,
  isBuiltInTemplate,
  isTemplateRecipient,
  MAX_RECIPIENTS,
  renderEmail,
  senderNameSchema,
  TEMPLATE_RECIPIENTS,
} from "@3d-maker-suite/core";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { EmailListInput } from "../../components/EmailListInput.tsx";
import { EmailMarkdownHint } from "../../components/EmailMarkdownHint.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { useVariableInsert, VariableChips } from "../../components/VariableChips.tsx";
import { cx } from "../../lib/cx.ts";
import { formatCurrency, formatDate } from "../../lib/format.ts";
import { usePreferences } from "../../lib/preferences.ts";

// i18n keys are written out in full so `pnpm i18n:check` can see them.
export const TYPE_LABELS: Record<EmailTemplateType, string> = {
  alert: "emails:types.alert",
  test: "emails:types.test",
  quote: "emails:types.quote",
};

const RECIPIENT_LISTS = ["to", "cc", "bcc"] as const;
type RecipientList = (typeof RECIPIENT_LISTS)[number];
const LIST_LABELS: Record<RecipientList, string> = {
  to: "emails:recipients.to",
  cc: "emails:recipients.cc",
  bcc: "emails:recipients.bcc",
};

const tab =
  "h-8 rounded-md border border-border px-3 aria-pressed:bg-surface-2 aria-pressed:font-medium";

/** Sample values for the preview: the real company and app name, made-up alert and quote. */
function useSampleVars(): Record<string, string> {
  const { t } = useTranslation();
  const p = usePreferences().data?.values;
  if (!p) return {};
  return {
    ...companyVars(p, t("common:appName")),
    "alert.title": t("emails:sample.alertTitle"),
    "alert.message": t("emails:sample.alertMessage"),
    "alert.severity": t("emails:sample.alertSeverity"),
    "alert.module": t("emails:sample.alertModule"),
    "alert.link": `${window.location.origin}/alerts`,
    "quote.number": `${new Date().getFullYear()}/042`,
    "quote.total": formatCurrency(123.45, p.currency),
    "quote.validUntil": formatDate(Date.now() + p.quoteValidityDays * 86_400_000),
    "quote.clientReference": t("emails:sample.clientReference"),
    "client.name": t("emails:sample.clientName"),
    // The document templates' sample client (6.4.0 Step 23 added these to quote emails).
    "client.email": t("settings:documents.templates.sample.clientEmail"),
    ...addressVars("client", {
      addressLine1: t("settings:documents.templates.sample.clientAddressLine1"),
      addressLine2: t("settings:documents.templates.sample.clientAddressLine2"),
      postalCode: t("settings:documents.templates.sample.clientPostalCode"),
      city: t("settings:documents.templates.sample.clientCity"),
      country: t("settings:documents.templates.sample.clientCountry"),
    }),
    "project.names": t("emails:sample.projectNames"),
    "user.name": t("emails:sample.userName"),
  };
}

/** Add or edit a template: fields, click-to-insert variables and a live preview (6.4.0 Step 19). */
export function TemplateDialog({
  template,
  busy,
  error,
  onSave,
  onCancel,
}: {
  template: EmailTemplate | null;
  busy?: boolean;
  /** Why the last save failed. */
  error?: string;
  onSave: (t: EmailTemplateInput) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [type, setType] = useState<EmailTemplateType>(template?.type ?? "alert");
  const [subject, setSubject] = useState(template?.subject ?? "");
  const [senderName, setSenderName] = useState(template?.senderName ?? "");
  const [body, setBody] = useState(template?.body ?? "");
  const [view, setView] = useState<"write" | "preview">("write");
  // A list not set yet is the type's default (6.5.0 Step 4): a new template, or one moved to a
  // type that has recipients.
  const [lists, setLists] = useState<Partial<Record<RecipientList, string[]>>>(
    template && TEMPLATE_RECIPIENTS[template.type]
      ? { to: template.to, cc: template.cc, bcc: template.bcc }
      : {},
  );
  const offers = TEMPLATE_RECIPIENTS[type];
  const recipients = {
    to: offers ? (lists.to ?? [...offers.to]) : [],
    cc: offers ? (lists.cc ?? []) : [],
    bcc: offers ? (lists.bcc ?? []) : [],
  };
  const invalid = (list: string[]) =>
    list.filter((a) => !isTemplateRecipient(a, offers?.variables ?? []));
  const tooMany = RECIPIENT_LISTS.reduce((n, k) => n + recipients[k].length, 0) > MAX_RECIPIENTS;
  const recipientsWrong = tooMany || RECIPIENT_LISTS.some((k) => invalid(recipients[k]).length);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const { track, insert } = useVariableInsert(bodyRef, (el, value) =>
    (el === bodyRef.current ? setBody : setSubject)(value),
  );
  const vars = useSampleVars();
  const known = Object.fromEntries(EMAIL_VARIABLES[type].map((v) => [v, vars[v] ?? ""]));
  const out = renderEmail({ subject, body }, known);
  const builtIn = !!template && isBuiltInTemplate(template.id);
  const nameWrong = !senderNameSchema.safeParse(senderName).success;

  return (
    <FormDialog
      open
      wide
      title={t(template ? "emails:editTemplate" : "emails:addTemplate")}
      error={error}
      busy={busy}
      submitDisabled={nameWrong || recipientsWrong}
      onSubmit={(f) =>
        onSave({ name: String(f.get("name")), type, subject, body, senderName, ...recipients })
      }
      onCancel={onCancel}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t("emails:name")}>
          {(p) => (
            <input
              {...p}
              name="name"
              className={inputClass}
              defaultValue={template?.name}
              required
              pattern=".*\S.*"
              maxLength={100}
            />
          )}
        </FormField>
        <FormField label={t("emails:type")} hint={builtIn ? t("emails:typeBuiltIn") : undefined}>
          {(p) => (
            <select
              {...p}
              className={inputClass}
              value={type}
              disabled={builtIn}
              onChange={(e) => setType(e.target.value as EmailTemplateType)}
            >
              {EMAIL_TEMPLATE_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(TYPE_LABELS[x])}
                </option>
              ))}
            </select>
          )}
        </FormField>
      </div>
      <FormField
        label={t("emails:senderName")}
        hint={t("emails:senderNameHint", { variable: "{{company.name}}" })}
        error={
          nameWrong ? t("emails:senderNameInvalid", { variable: "{{company.name}}" }) : undefined
        }
      >
        {(p) => (
          <input
            {...p}
            className={inputClass}
            value={senderName}
            maxLength={100}
            autoComplete="off"
            onChange={(e) => setSenderName(e.target.value)}
          />
        )}
      </FormField>
      {offers && (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          {RECIPIENT_LISTS.map((k) => {
            const bad = invalid(recipients[k]);
            return (
              <div key={k} className={cx(k === "to" && "sm:col-span-2")}>
                <FormField
                  label={t(LIST_LABELS[k])}
                  hint={k === "to" ? t("emails:recipients.hint") : undefined}
                  error={
                    bad.length
                      ? t("emails:recipients.invalid", { count: bad.length, list: bad.join(", ") })
                      : k === "to" && tooMany
                        ? t("emails:recipients.tooMany", { max: MAX_RECIPIENTS })
                        : undefined
                  }
                >
                  {(p) => (
                    <EmailListInput
                      value={recipients[k]}
                      onChange={(v) => setLists((x) => ({ ...x, [k]: v }))}
                      control={p}
                      variables={offers.variables}
                      field={t(LIST_LABELS[k])}
                    />
                  )}
                </FormField>
              </div>
            );
          })}
        </div>
      )}
      <FormField label={t("emails:subject")}>
        {(p) => (
          <input
            {...p}
            className={inputClass}
            value={subject}
            maxLength={300}
            onFocus={track}
            onChange={(e) => setSubject(e.target.value)}
          />
        )}
      </FormField>
      <VariableChips
        names={EMAIL_VARIABLES[type]}
        title={t("emails:variables")}
        hint={t("emails:variablesHint")}
        insertLabel={(name) => t("emails:insert", { name })}
        onInsert={insert}
      />
      {out.unknown.length > 0 && (
        <p role="status" className="text-warn">
          {t("emails:unknown", { count: out.unknown.length, names: out.unknown.join(", ") })}
        </p>
      )}
      <div className="grid gap-1">
        {/* Side by side from lg up; tabs below that. */}
        <div className="flex gap-1 lg:hidden">
          <button
            type="button"
            className={tab}
            aria-pressed={view === "write"}
            onClick={() => setView("write")}
          >
            {t("emails:write")}
          </button>
          <button
            type="button"
            className={tab}
            aria-pressed={view === "preview"}
            onClick={() => setView("preview")}
          >
            {t("emails:preview")}
          </button>
        </div>
        <div className="grid gap-x-3 lg:grid-cols-2">
          <label htmlFor="email-template-body" className="hidden font-medium lg:block">
            {t("emails:message")}
          </label>
          <h3 className="hidden font-medium lg:block">{t("emails:preview")}</h3>
          <textarea
            ref={bodyRef}
            id="email-template-body"
            aria-label={t("emails:message")}
            aria-describedby="email-template-body-hint"
            className={cx(
              inputClass,
              "mt-1 h-72 resize-y py-2 font-mono",
              view === "preview" && "hidden lg:block",
            )}
            value={body}
            maxLength={20_000}
            onFocus={track}
            onChange={(e) => setBody(e.target.value)}
          />
          <section
            aria-label={t("emails:preview")}
            className={cx(
              "mt-1 grid h-72 content-start gap-2 overflow-auto rounded-md border border-border p-3",
              view === "write" && "hidden lg:grid",
            )}
          >
            <p className="font-semibold wrap-anywhere">{out.subject}</p>
            <div
              className="grid gap-2 wrap-anywhere [&_a]:text-accent [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6"
              // micromark's output escapes raw HTML and drops unsafe links; the email sends the same HTML
              dangerouslySetInnerHTML={{ __html: out.html }}
            />
          </section>
        </div>
        <EmailMarkdownHint id="email-template-body-hint" />
      </div>
    </FormDialog>
  );
}
