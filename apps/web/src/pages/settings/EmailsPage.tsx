import {
  BUILT_IN_EMAIL_TEMPLATES,
  EMAIL_TEMPLATE_TYPES,
  type EmailTemplate,
  isBuiltInTemplate,
  withBuiltIns,
} from "@3d-maker-suite/core";
import { useSearch } from "@tanstack/react-router";
import { Copy, Pencil, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { SavePage } from "../../components/SaveBar.tsx";
import { cardGrid, Section } from "../../components/Section.tsx";
import { newId } from "../../lib/id.ts";
import { usePrefsDraft } from "../../lib/preferences.ts";
import { ChannelCards } from "../alerts/ChannelsSection.tsx";
import { TemplateDialog, TYPE_LABELS } from "./TemplateDialog.tsx";

const badge = "rounded-full border border-border px-2 text-xs text-muted";

/**
 * Settings → Emails (6.4.0 Step 19): the mail server, and the templates every email is built from.
 * Template edits wait for the page's Save, like the taxes list.
 */
export function EmailsPage() {
  const { t } = useTranslation();
  const prefs = usePrefsDraft();
  const [editing, setEditing] = useState<EmailTemplate | "new" | null>(null);
  const [removing, setRemoving] = useState<EmailTemplate | null>(null);
  // `?edit=<id>`: Edit template in a quote's Send window opens that template (6.4.0 Step 23), once.
  const { edit } = useSearch({ strict: false }) as { edit?: string };
  const opened = useRef(false);
  const loaded = prefs.values?.emailTemplates;
  useEffect(() => {
    if (opened.current || !edit || !loaded) return;
    opened.current = true;
    const x = withBuiltIns(loaded).find((y) => y.id === edit);
    if (x) setEditing(x);
  }, [edit, loaded]);

  if (prefs.query.isError)
    return (
      <p role="alert" className="text-bad">
        {t("settings:loadError")}
      </p>
    );
  if (!prefs.values) return null;
  const list = withBuiltIns(prefs.values.emailTemplates);
  const commit = (emailTemplates: EmailTemplate[]) => prefs.set({ emailTemplates });
  const current = editing === "new" ? null : editing;

  const duplicate = (x: EmailTemplate) =>
    commit([
      ...list,
      { ...x, id: newId(), name: t("emails:copyName", { name: x.name }), isDefault: false },
    ]);
  const makeDefault = (x: EmailTemplate) =>
    commit(list.map((y) => (y.type === x.type ? { ...y, isDefault: y.id === x.id } : y)));
  const reset = (x: EmailTemplate) => {
    const shipped = BUILT_IN_EMAIL_TEMPLATES.en.find((b) => b.id === x.id);
    if (shipped)
      commit(list.map((y) => (y.id === x.id ? { ...shipped, isDefault: x.isDefault } : y)));
  };

  return (
    <SavePage dirty={prefs.dirty} onSave={prefs.save}>
      {prefs.mutation.isError && (
        <p role="alert" className="text-bad">
          {t("settings:saveError")}
        </p>
      )}
      <div className={cardGrid}>
        <ChannelCards only="email" />
        <Section
          title={t("emails:templates")}
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus className="size-4" aria-hidden />
              {t("emails:addTemplate")}
            </Button>
          }
        >
          <p className="text-muted">{t("emails:templatesHint")}</p>
          {EMAIL_TEMPLATE_TYPES.map((type) => (
            <div key={type} className="grid gap-1">
              <h3 className="font-medium">{t(TYPE_LABELS[type])}</h3>
              <ul className="divide-y divide-border">
                {list
                  .filter((x) => x.type === type)
                  .map((x) => {
                    const builtIn = isBuiltInTemplate(x.id);
                    return (
                      <li key={x.id} className="flex flex-wrap items-center gap-2 py-2">
                        <span className="min-w-0 flex-1 wrap-anywhere">{x.name}</span>
                        {x.isDefault && <span className={badge}>{t("emails:default")}</span>}
                        {builtIn && <span className={badge}>{t("emails:builtIn")}</span>}
                        <Button
                          aria-label={t("emails:editNamed", { name: x.name })}
                          onClick={() => setEditing(x)}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button
                          aria-label={t("emails:duplicateNamed", { name: x.name })}
                          onClick={() => duplicate(x)}
                        >
                          <Copy className="size-4" aria-hidden />
                        </Button>
                        {!x.isDefault && (
                          <Button
                            aria-label={t("emails:makeDefaultNamed", { name: x.name })}
                            onClick={() => makeDefault(x)}
                          >
                            <Star className="size-4" aria-hidden />
                          </Button>
                        )}
                        {builtIn ? (
                          <Button
                            aria-label={t("emails:resetNamed", { name: x.name })}
                            onClick={() => reset(x)}
                          >
                            <RotateCcw className="size-4" aria-hidden />
                          </Button>
                        ) : (
                          <Button
                            aria-label={t("emails:removeNamed", { name: x.name })}
                            onClick={() => setRemoving(x)}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </Section>
      </div>

      {editing && (
        <TemplateDialog
          template={current}
          onCancel={() => setEditing(null)}
          onSave={(f) => {
            commit(
              current
                ? list.map((y) => (y.id === current.id ? { ...y, ...f } : y))
                : [...list, { ...f, id: newId(), isDefault: false }],
            );
            setEditing(null);
          }}
        />
      )}
      <ConfirmDialog
        open={!!removing}
        destructive
        title={t("emails:removeTitle", { name: removing?.name })}
        description={t("emails:removeBody")}
        confirmLabel={t("emails:remove")}
        onConfirm={() => {
          // A removed default hands its type back to the built-in (withBuiltIns).
          commit(withBuiltIns(list.filter((x) => x.id !== removing?.id)));
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </SavePage>
  );
}
