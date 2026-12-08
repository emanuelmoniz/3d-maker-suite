import { EMAIL_TEMPLATE_TYPES, type EmailTemplateRow } from "@3d-maker-suite/core";
import { useSearch } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { SavePage } from "../../components/SaveBar.tsx";
import { cardGrid, Section } from "../../components/Section.tsx";
import { usePrefsDraft } from "../../lib/preferences.ts";
import { useEmailTemplateActions, useEmailTemplates } from "../../lib/templates.ts";
import { ChannelCards } from "../alerts/ChannelsSection.tsx";
import { TemplateDialog, TYPE_LABELS } from "./TemplateDialog.tsx";
import { TemplatesTable } from "./TemplatesTable.tsx";

/**
 * Settings → Emails (6.4.0 Step 19): the mail server, which waits for the page's Save, and the
 * templates every email is built from, a table whose every change saves at once (6.5.0 Step 2).
 */
export function EmailsPage() {
  const { t } = useTranslation();
  const prefs = usePrefsDraft();
  const list = useEmailTemplates();
  const actions = useEmailTemplateActions();
  const [editing, setEditing] = useState<EmailTemplateRow | "new" | null>(null);
  // `?edit=<id>`: Edit template in a quote's Send window opens that template (6.4.0 Step 23), once.
  const { edit } = useSearch({ strict: false }) as { edit?: string };
  const opened = useRef(false);
  const loaded = list.data;
  useEffect(() => {
    if (opened.current || !edit || !loaded) return;
    opened.current = true;
    const x = loaded.find((y) => y.id === edit);
    if (x) setEditing(x);
  }, [edit, loaded]);

  if (prefs.query.isError || list.isError)
    return (
      <p role="alert" className="text-bad">
        {t("settings:loadError")}
      </p>
    );
  if (!prefs.values || !list.data) return null;
  const current = editing === "new" ? null : editing;
  const save = current ? actions.patch : actions.create;

  return (
    <SavePage dirty={prefs.dirty} onSave={prefs.save}>
      {prefs.mutation.isError && (
        <p role="alert" className="text-bad">
          {t("settings:saveError")}
        </p>
      )}
      <div className={cardGrid}>
        <ChannelCards only="email" />
      </div>
      <Section
        title={t("emails:templates")}
        action={
          <Button
            onClick={() => {
              save.reset();
              setEditing("new");
            }}
          >
            <Plus className="size-4" aria-hidden />
            {t("emails:addTemplate")}
          </Button>
        }
      >
        <p className="text-muted">{t("emails:templatesHint")}</p>
        <TemplatesTable
          label={t("emails:templates")}
          rows={list.data}
          types={EMAIL_TEMPLATE_TYPES}
          typeLabel={(type) => t(TYPE_LABELS[type as keyof typeof TYPE_LABELS])}
          actions={actions}
          removeBody={t("emails:removeBody")}
          onEdit={(x) => {
            actions.patch.reset();
            setEditing(x);
          }}
          columns={[
            {
              id: "subject",
              header: t("settings:templateTable.columns.subject"),
              cell: (x) => <span className="wrap-anywhere">{x.subject}</span>,
              sortValue: (x) => x.subject.toLowerCase(),
            },
          ]}
        />
      </Section>

      {editing && (
        <TemplateDialog
          template={current}
          busy={save.isPending}
          error={save.isError ? t("settings:templateTable.errors.save") : undefined}
          onCancel={() => setEditing(null)}
          onSave={(f) =>
            (current
              ? actions.patch.mutateAsync({ id: current.id, ...f })
              : actions.create.mutateAsync(f)
            ).then(
              () => setEditing(null),
              () => undefined,
            )
          }
        />
      )}
    </SavePage>
  );
}
