import { EMAIL_TEMPLATE_TYPES, type EmailTemplateType } from "@3d-maker-suite/core";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { SavePage } from "../../components/SaveBar.tsx";
import { Section } from "../../components/Section.tsx";
import { usePrefsDraft } from "../../lib/preferences.ts";
import { useEmailTemplateActions, useEmailTemplates } from "../../lib/templates.ts";
import { ChannelCards } from "../alerts/ChannelsSection.tsx";
import { EmailHistory } from "../emails/EmailHistory.tsx";
import { SelectField } from "./documents/fields.tsx";
import type { EmailStartFrom } from "./emails/EmailTemplatePage.tsx";
import { EMAIL_TYPE_LABELS } from "./emails/labels.ts";
import { TemplatesTable } from "./TemplatesTable.tsx";

const START_LABELS = {
  builtIn: "emails:start.builtIn",
  empty: "emails:start.empty",
} as const;
const START_HINTS = {
  builtIn: "emails:start.builtInHint",
  empty: "emails:start.emptyHint",
} as const;

/** A new template: its type, and whether it starts as a copy of the built-in or empty. */
function NewTemplateDialog({ onCancel }: { onCancel: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [type, setType] = useState<EmailTemplateType>("alert");
  const [start, setStart] = useState<EmailStartFrom>("builtIn");
  return (
    <FormDialog
      open
      title={t("emails:addTemplate")}
      submitLabel={t("emails:start.submit")}
      onCancel={onCancel}
      onSubmit={() =>
        navigate({ to: "/settings/emails/templates/new", search: { type, start } as never })
      }
    >
      <SelectField
        label={t("emails:type")}
        value={type}
        options={EMAIL_TEMPLATE_TYPES.map((x) => ({ value: x, label: t(EMAIL_TYPE_LABELS[x]) }))}
        onChange={setType}
      />
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-medium">{t("emails:start.title")}</legend>
        {(["builtIn", "empty"] as const).map((x) => (
          <label
            key={x}
            className="flex cursor-pointer gap-3 rounded-md border border-border p-3 has-checked:border-accent has-checked:bg-accent-soft"
          >
            <input
              type="radio"
              name="start"
              value={x}
              checked={start === x}
              onChange={() => setStart(x)}
              className="mt-1 accent-accent"
            />
            <span className="grid gap-0.5">
              <span className="font-medium">
                {t(START_LABELS[x], { type: t(EMAIL_TYPE_LABELS[type]) })}
              </span>
              <span className="text-muted">{t(START_HINTS[x])}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </FormDialog>
  );
}

/**
 * Settings → Emails (6.4.0 Step 19): the templates every email is built from, a table whose every
 * change saves at once (6.5.0 Step 2), and the mail server below them, which waits for the page's
 * Save (moved below the table in 6.6.0 Step 1). A template opens in its editor page (6.5.0 Step 11).
 */
export function EmailsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const prefs = usePrefsDraft();
  const list = useEmailTemplates();
  const actions = useEmailTemplateActions();
  const [adding, setAdding] = useState(false);
  // `?edit=<id>`, the address Edit template had before the editor page: it opens the page.
  const { edit } = useSearch({ strict: false }) as { edit?: string };
  useEffect(() => {
    if (edit)
      navigate({ to: "/settings/emails/templates/$id", params: { id: edit }, replace: true });
  }, [edit, navigate]);

  if (prefs.query.isError || list.isError)
    return (
      <p role="alert" className="text-bad">
        {t("settings:loadError")}
      </p>
    );
  if (!prefs.values || !list.data) return null;

  return (
    <SavePage dirty={prefs.dirty} onSave={prefs.save}>
      {prefs.mutation.isError && (
        <p role="alert" className="text-bad">
          {t("settings:saveError")}
        </p>
      )}
      <Section
        title={t("emails:templates")}
        hint={t("emails:templatesHint")}
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            {t("emails:addTemplate")}
          </Button>
        }
      >
        <TemplatesTable
          label={t("emails:templates")}
          rows={list.data}
          types={EMAIL_TEMPLATE_TYPES}
          typeLabel={(type) => t(EMAIL_TYPE_LABELS[type as EmailTemplateType])}
          actions={actions}
          removeBody={t("emails:removeBody")}
          onEdit={(x) => navigate({ to: "/settings/emails/templates/$id", params: { id: x.id } })}
          columns={[
            {
              id: "subject",
              header: t("settings:templateTable.columns.subject"),
              cell: (x) => <span className="wrap-anywhere">{x.subject}</span>,
              sortValue: (x) => x.subject.toLowerCase(),
              filterValue: (x) => x.subject,
            },
          ]}
        />
      </Section>
      <ChannelCards only="email" wide />
      <EmailHistory />
      {adding && <NewTemplateDialog onCancel={() => setAdding(false)} />}
    </SavePage>
  );
}
