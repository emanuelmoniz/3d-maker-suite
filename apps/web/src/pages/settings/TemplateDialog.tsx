import {
  companyVars,
  EMAIL_TEMPLATE_TYPES,
  EMAIL_VARIABLES,
  type EmailTemplate,
  type EmailTemplateType,
  isBuiltInTemplate,
  renderEmail,
} from "@3d-maker-suite/core";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { cx } from "../../lib/cx.ts";
import { formatCurrency, formatDate } from "../../lib/format.ts";
import { usePreferences } from "../../lib/preferences.ts";

// i18n keys are written out in full so `pnpm i18n:check` can see them.
export const TYPE_LABELS: Record<EmailTemplateType, string> = {
  alert: "emails:types.alert",
  test: "emails:types.test",
  quote: "emails:types.quote",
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
    "quote.number": "Q-0042",
    "quote.name": t("emails:sample.quoteName"),
    "quote.total": formatCurrency(123.45, p.currency),
    "quote.validUntil": formatDate(Date.now() + p.quoteValidityDays * 86_400_000),
    "client.name": t("emails:sample.clientName"),
    "project.names": t("emails:sample.projectNames"),
    "user.name": t("emails:sample.userName"),
  };
}

/** Add or edit a template: fields, click-to-insert variables and a live preview (6.4.0 Step 19). */
export function TemplateDialog({
  template,
  onSave,
  onCancel,
}: {
  template: EmailTemplate | null;
  onSave: (t: Omit<EmailTemplate, "id" | "isDefault">) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [type, setType] = useState<EmailTemplateType>(template?.type ?? "alert");
  const [subject, setSubject] = useState(template?.subject ?? "");
  const [body, setBody] = useState(template?.body ?? "");
  const [view, setView] = useState<"write" | "preview">("write");
  const last = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const vars = useSampleVars();
  const known = Object.fromEntries(EMAIL_VARIABLES[type].map((v) => [v, vars[v] ?? ""]));
  const out = renderEmail({ subject, body }, known);
  const builtIn = !!template && isBuiltInTemplate(template.id);

  const insert = (name: string) => {
    const el = last.current ?? bodyRef.current;
    if (!el) return;
    el.setRangeText(`{{${name}}}`, el.selectionStart ?? 0, el.selectionEnd ?? 0, "end");
    (el === bodyRef.current ? setBody : setSubject)(el.value);
    el.focus();
  };

  return (
    <FormDialog
      open
      wide
      title={t(template ? "emails:editTemplate" : "emails:addTemplate")}
      onSubmit={(f) => onSave({ name: String(f.get("name")), type, subject, body })}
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
      <FormField label={t("emails:subject")}>
        {(p) => (
          <input
            {...p}
            className={inputClass}
            value={subject}
            maxLength={300}
            onFocus={(e) => {
              last.current = e.currentTarget;
            }}
            onChange={(e) => setSubject(e.target.value)}
          />
        )}
      </FormField>
      <div className="grid gap-1">
        <p className="font-medium">{t("emails:variables")}</p>
        <p className="text-muted">{t("emails:variablesHint")}</p>
        <div className="flex flex-wrap gap-1">
          {EMAIL_VARIABLES[type].map((v) => (
            <button
              key={v}
              type="button"
              className="rounded-md border border-border px-2 py-0.5 font-mono text-sm hover:bg-surface-2"
              aria-label={t("emails:insert", { name: v })}
              onClick={() => insert(v)}
            >
              {`{{${v}}}`}
            </button>
          ))}
        </div>
      </div>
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
            onFocus={(e) => {
              last.current = e.currentTarget;
            }}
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
        <p id="email-template-body-hint" className="text-muted">
          {t("emails:markdownHint")}
        </p>
      </div>
    </FormDialog>
  );
}
