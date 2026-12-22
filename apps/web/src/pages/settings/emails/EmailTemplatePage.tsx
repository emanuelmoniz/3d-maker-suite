import {
  addEmailSection,
  BUILT_IN_EMAIL_TEMPLATES,
  canAddEmailSection,
  duplicateEmailSection,
  EMAIL_SECTION_TYPES,
  EMAIL_TEMPLATE_TYPES,
  EMAIL_VARIABLES,
  type EmailContent,
  type EmailSection,
  type EmailSectionType,
  type EmailTemplateInput,
  type EmailTemplateRow,
  type EmailTemplateType,
  emailTemplateSchema,
  emptyEmailContent,
  findEmailSection,
  isBuiltInTemplate,
  moveEmailSection,
  removeEmailSection,
  renderEmail,
  uploadedImagesIn,
} from "@3d-maker-suite/core";
import { useNavigate, useParams, useRouterState, useSearch } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ItemMissing } from "../../../components/ItemMissing.tsx";
import { PageHeader } from "../../../components/PageHeader.tsx";
import { SaveBar } from "../../../components/SaveBar.tsx";
import { cx } from "../../../lib/cx.ts";
import { useEmailImages } from "../../../lib/emailImages.ts";
import { useDefaultAccent, usePreferences } from "../../../lib/preferences.ts";
import { same } from "../../../lib/same.ts";
import { useEmailTemplateActions, useEmailTemplates } from "../../../lib/templates.ts";
import { type Selection, SortableSections, sectionSummary } from "../documents/SectionList.tsx";
import { EmailPreview } from "./EmailPreview.tsx";
import { EmailSectionSettings } from "./EmailSectionSettings.tsx";
import { EMAIL_SECTION_LABELS } from "./labels.ts";
import { MessageSettings, recipientProblems } from "./MessageSettings.tsx";
import { useSampleVars } from "./sampleVars.ts";

/**
 * An email template's editor (6.5.0 Step 11, ADR-0026): `/settings/emails/templates/new` and
 * `/$id`. The **Email** item (name, type, sender, recipients, subject, the card) and the message's
 * sections, the selected one's settings, and the live preview at a desktop's and a phone's width
 * with the plain-text part; stacked with an Edit / Preview switch on a phone. One Save stores it.
 */

export type EmailStartFrom = "builtIn" | "empty";

/** The preview, a moment after the last edit. */
function useSettled<T>(value: T, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/** What the server keeps (id, default, dates) isn't part of an edit. */
function toDraft(row: EmailTemplateRow): EmailTemplateInput {
  const { id: _i, isDefault: _d, builtIn: _b, createdAt: _c, updatedAt: _u, ...rest } = row;
  return rest;
}

/** A new template: a copy of its type's built-in, or an empty message. */
export function newEmailDraft(type: EmailTemplateType, start: EmailStartFrom): EmailTemplateInput {
  const built = BUILT_IN_EMAIL_TEMPLATES.en.find((x) => x.type === type);
  if (!built) throw new Error(`No built-in email template of type ${type}`);
  const { id: _i, isDefault: _d, ...rest } = structuredClone(built);
  return {
    ...rest,
    name: "",
    ...(start === "empty" && { subject: "", content: emptyEmailContent() }),
  };
}

const sectionAt = (path: readonly PropertyKey[], content: EmailContent): Selection =>
  path[0] === "content" && path[1] === "sections"
    ? (content.sections[Number(path[2])]?.id ?? "page")
    : "page";

function Editor({ row, start }: { row: EmailTemplateRow | null; start: EmailStartFrom }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const actions = useEmailTemplateActions();
  const { type: wanted } = useSearch({ strict: false }) as { type?: string };
  const newType = EMAIL_TEMPLATE_TYPES.find((x) => x === wanted) ?? "alert";
  const stored = useMemo(
    () => (row ? toDraft(row) : newEmailDraft(newType, start)),
    [row, newType, start],
  );
  const [draft, setDraft] = useState(stored);
  const [makeDefault, setMakeDefault] = useState(false);
  const [selected, setSelected] = useState<Selection>("page");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [problem, setProblem] = useState<string | null>(null);
  const [nameMissing, setNameMissing] = useState(false);
  const justCreated = useRouterState({
    select: (s) => (s.location.state as { createdTemplate?: string }).createdTemplate,
  });
  const [saved, setSaved] = useState(!!row && justCreated === row.id);
  const plain = (x: object) => JSON.parse(JSON.stringify(x)) as object;
  const dirty = makeDefault || !same(plain(draft), plain(stored));
  const builtIn = !!row && isBuiltInTemplate(row.id);
  const busy = (row ? actions.patch : actions.create).isPending || actions.makeDefault.isPending;

  const section = selected === "page" ? undefined : findEmailSection(draft.content, selected);
  const current: Selection = section ? selected : "page";
  const nameOf = (s: EmailSection) => t(EMAIL_SECTION_LABELS[s.type]);
  const room = canAddEmailSection(draft.content);

  const change = (fn: (d: EmailTemplateInput) => EmailTemplateInput) => {
    setSaved(false);
    setProblem(null);
    setDraft(fn);
  };
  const content = (fn: (c: EmailContent) => EmailContent) =>
    change((d) => ({ ...d, content: fn(d.content) }));

  // The preview: drawn here, from the draft as it is (escaped, whatever it holds), with sample values.
  const settled = useSettled(draft);
  const sample = useSampleVars();
  const company = usePreferences().data?.values.companyName;
  const defaultAccent = useDefaultAccent();
  const images = useEmailImages(
    company || t("common:appName"),
    uploadedImagesIn(JSON.stringify(settled.content)),
  );
  const known = Object.fromEntries(EMAIL_VARIABLES[settled.type].map((v) => [v, sample[v] ?? ""]));
  const out = renderEmail(settled, known, { images, accent: defaultAccent });
  const valid = emailTemplateSchema.safeParse({ ...settled, id: "p", isDefault: false }).success;
  const name = draft.name.trim() || t("emails:editor.untitled");

  const submit = async () => {
    setSaved(false);
    const trimmed: EmailTemplateInput = { ...draft, name: draft.name.trim() };
    if (!trimmed.name) {
      setNameMissing(true);
      setSelected("page");
      setView("edit");
      setProblem(t("emails:editor.nameMissing"));
      return;
    }
    setNameMissing(false);
    const check = emailTemplateSchema.safeParse({ ...trimmed, id: "check", isDefault: false });
    if (!check.success || recipientProblems(trimmed).any) {
      const at = check.success
        ? "page"
        : sectionAt(check.error.issues[0]?.path ?? [], trimmed.content);
      const where = at === "page" ? undefined : findEmailSection(trimmed.content, at);
      setSelected(at);
      setView("edit");
      setProblem(
        where
          ? t("emails:editor.invalidSection", { name: nameOf(where) })
          : t("emails:editor.invalidEmail"),
      );
      return;
    }
    try {
      const out = row
        ? await actions.patch.mutateAsync({ id: row.id, ...trimmed })
        : await actions.create.mutateAsync(trimmed);
      if (makeDefault && !out.isDefault) await actions.makeDefault.mutateAsync(out.id);
      setMakeDefault(false);
      setDraft(trimmed);
      setSaved(true);
      if (!row)
        navigate({
          to: "/settings/emails/templates/$id",
          params: { id: out.id },
          replace: true,
          ignoreBlocker: true,
          state: (prev) => ({ ...prev, createdTemplate: out.id }) as never,
        });
    } catch {
      setProblem(t("settings:templateTable.errors.save"));
    }
  };

  const listActions = {
    add: (type: string) => {
      const out = addEmailSection(draft.content, type as EmailSectionType, section?.id);
      content(() => out.content);
      setSelected(out.id);
    },
    duplicate: (id: string) => {
      const out = duplicateEmailSection(draft.content, id);
      content(() => out.content);
      setSelected(out.id);
    },
    remove: (id: string) => content((c) => removeEmailSection(c, id)),
    move: (id: string, to: number) => content((c) => moveEmailSection(c, id, to)),
  };

  const switchClass =
    "h-8 rounded-md border border-border px-3 aria-pressed:bg-surface-2 aria-pressed:font-medium";
  return (
    <>
      <PageHeader
        title={row ? name : t("emails:editor.newTitle")}
        backTo={{ to: "/settings/emails" }}
      />
      <div className="mb-3 flex gap-1 lg:hidden">
        {/* design-ok: a tab-like toggle that switches the phone view */}
        <button
          type="button"
          className={switchClass}
          aria-pressed={view === "edit"}
          onClick={() => setView("edit")}
        >
          {t("settings:documents.editor.edit")}
        </button>
        {/* design-ok: a tab-like toggle that switches the phone view */}
        <button
          type="button"
          className={switchClass}
          aria-pressed={view === "preview"}
          onClick={() => setView("preview")}
        >
          {t("emails:preview")}
        </button>
      </div>
      <div className="grid gap-6">
        <div
          className={cx(
            "grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]",
            view === "preview" && "hidden lg:grid",
          )}
        >
          <nav aria-label={t("emails:editor.list")} className="grid content-start gap-4">
            {/* design-ok: the nav item that opens the email's own settings */}
            <button
              type="button"
              aria-pressed={current === "page"}
              onClick={() => setSelected("page")}
              className={cx(
                "flex min-h-10 items-center gap-2 rounded-md border px-3 text-left font-medium",
                current === "page" ? "border-accent bg-accent-soft" : "border-border bg-surface",
              )}
            >
              <Mail className="size-4 text-muted" aria-hidden />
              {t("emails:editor.email")}
            </button>
            <SortableSections<EmailSection>
              title={t("emails:editor.message")}
              addLabel={t("emails:editor.add")}
              group="message"
              sections={draft.content.sections}
              // At the limit (50), nothing more to add or copy.
              addable={room ? EMAIL_SECTION_TYPES : []}
              typeName={(x) => t(EMAIL_SECTION_LABELS[x as EmailSectionType])}
              nameOf={nameOf}
              summaryOf={sectionSummary}
              canDuplicate={() => room}
              canRemove={() => true}
              selected={current}
              onSelect={setSelected}
              actions={listActions}
            />
          </nav>
          {section ? (
            <EmailSectionSettings
              key={section.id}
              section={section}
              type={draft.type}
              accent={draft.content.page.accent ?? defaultAccent}
              onChange={(fn) =>
                content((c) => ({
                  ...c,
                  sections: c.sections.map((s) => (s.id === section.id ? fn(s) : s)),
                }))
              }
            />
          ) : (
            <MessageSettings
              draft={draft}
              builtIn={builtIn}
              isDefault={!!row?.isDefault}
              makeDefault={makeDefault}
              nameMissing={nameMissing && !draft.name.trim()}
              onChange={change}
              onMakeDefault={(on) => {
                setSaved(false);
                setMakeDefault(on);
              }}
            />
          )}
        </div>
        <EmailPreview
          className={cx(view === "edit" && "hidden lg:grid")}
          label={t("emails:editor.previewOf", { name })}
          subject={out.subject}
          html={out.html}
          text={out.text}
          unknown={out.unknown}
          note={valid ? undefined : t("emails:editor.previewInvalid")}
        />
      </div>
      <SaveBar
        className="mt-4"
        dirty={dirty}
        busy={busy}
        isNew={!row}
        onSave={() => void submit()}
        status={
          problem ? (
            <span className="text-bad">{problem}</span>
          ) : saved && !dirty ? (
            t("common:saveBar.saved")
          ) : undefined
        }
      />
    </>
  );
}

/** The route's page: the template the address names, or a new one from the start the user chose. */
export default function EmailTemplatePage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id?: string };
  const { start } = useSearch({ strict: false }) as { start?: string };
  const list = useEmailTemplates();
  const row = id ? list.data?.find((x) => x.id === id) : null;
  return (
    <>
      {list.isError && (
        <p role="alert" className="text-bad">
          {t("settings:loadError")}
        </p>
      )}
      {list.data && row === undefined && <ItemMissing back="/settings/emails" />}
      {(row || (!id && list.data)) && (
        <Editor
          key={row?.id ?? "new"}
          row={row ?? null}
          start={start === "empty" ? "empty" : "builtIn"}
        />
      )}
    </>
  );
}
