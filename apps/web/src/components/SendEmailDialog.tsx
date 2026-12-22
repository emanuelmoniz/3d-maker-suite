import {
  type EmailContent,
  type EmailSection,
  emptyEmailContent,
  fillEmailContent,
  fillTemplate,
  MAX_RECIPIENTS,
  type QuoteSendInfo,
  type RichDoc,
  renderEmail,
  senderNameSchema,
  uploadedImagesIn,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { Paperclip } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../lib/api.ts";
import { useCan } from "../lib/auth.ts";
import { cx, textLink } from "../lib/cx.ts";
import { useEmailImages } from "../lib/emailImages.ts";
import { useDefaultAccent } from "../lib/preferences.ts";
import { EmailPreview } from "../pages/settings/emails/EmailPreview.tsx";
import { Combobox } from "./Combobox.tsx";
import { EmailListInput, invalidAddresses } from "./EmailListInput.tsx";
import { FormDialog } from "./FormDialog.tsx";
import { FormField, inputClass } from "./FormField.tsx";
import { HintIcon } from "./HintIcon.tsx";
import { LazyRichTextEditor } from "./richText/index.tsx";

const tab =
  "h-8 rounded-md border border-border px-3 aria-pressed:bg-surface-2 aria-pressed:font-medium";

type Filled = QuoteSendInfo["templates"][number];
type Recipients = Pick<Filled, "to" | "cc" | "bcc">;

const sameRecipients = (a: Recipients, b: Recipients) =>
  (["to", "cc", "bcc"] as const).every((k) => a[k].join("\n") === b[k].join("\n"));
/** Whether a template has something to show under Cc and Bcc. */
const hasCopies = (x: Filled) =>
  [x.cc, x.bcc, x.missing.cc, x.missing.bcc].some((list) => list.length > 0);

/** A template's subject and message with the values in, as the window starts them. */
const filledOf = (x: Filled | undefined, vars: Record<string, string>) =>
  x
    ? {
        subject: fillTemplate(x.subject, vars)
          .text.replace(/\s*\r?\n\s*/g, " ")
          .trim(),
        content: fillEmailContent(x.content, vars).content,
      }
    : { subject: "", content: emptyEmailContent() };

/** The parts of a message that can be written here: each text section and each column. */
type Part = { key: string; doc: RichDoc; set: (doc: RichDoc) => (s: EmailSection) => EmailSection };
function partsOf(content: EmailContent): { id: string; parts: Part[] }[] {
  return content.sections.flatMap((s) => {
    if (s.type === "text")
      return [
        {
          id: s.id,
          parts: [
            {
              key: s.id,
              doc: s.content,
              set: (doc) => (x) => ({ ...x, content: doc }) as EmailSection,
            },
          ],
        },
      ];
    if (s.type === "columns")
      return [
        {
          id: s.id,
          parts: s.columns.map((c, i) => ({
            key: `${s.id}-${i}`,
            doc: c.content,
            set: (doc: RichDoc) => (x: EmailSection) =>
              x.type === "columns"
                ? {
                    ...x,
                    columns: x.columns.map((col, j) => (j === i ? { ...col, content: doc } : col)),
                  }
                : x,
          })),
        },
      ];
    return [];
  });
}

/** What the window opens with: a quote's send info; an order's is the same, without the attachment. */
export type SendInfo = Omit<QuoteSendInfo, "attachment"> & { attachment?: string };

/** What the window sends: the recipients, subject, message and the template picked. */
export type SendBody = {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  content: EmailContent;
  templateId: string | null;
  /** Only when the person changed the sender name, for this send. */
  senderName?: string;
};

/** The send, bound to its target: the window's values go in, the caller adds what the target needs (an order, its status). */
export type SendAction = {
  mutate: (values: SendBody, options?: { onSuccess?: () => void }) => void;
  isPending: boolean;
  error: unknown;
};

/** The texts that name what is sent, in the words of the target: a quote says "quote", an order "order". */
export type SendTexts = {
  /** "Left out, no value on this quote: {{names}}", with the names joined. */
  noValue: (names: string) => string;
  /** "Email isn't set up, so the quote can't be sent." */
  noSmtp: string;
};

/**
 * The send window (6.4.0 Step 23), shared by a quote and an order's status (6.6.0 Step 28c): the
 * email filled from a template and edited here, then sent. Since 6.5.0 Step 11 the message is the
 * template's sections with the values filled in: each text section and column is written here in
 * the rich-text editor; buttons, images and the layout stay the template's. What is sent is the
 * content as edited, drawn as the preview shows it. To, Cc and Bcc start as the template's
 * (6.5.0 Step 4); ones the person changed are only replaced by another template's when they say so.
 * A quote sends with its PDF attached; an order's email has none, so that line is left out.
 */
export function SendEmailDialog({
  title,
  info,
  send,
  texts,
  onClose,
}: {
  title: string;
  info: SendInfo;
  send: SendAction;
  texts: SendTexts;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const mayEditTemplates = useCan("settings.emails");
  const first = info.templates[0];
  const filled = filledOf(first, info.vars);
  const [to, setTo] = useState(first?.to ?? []);
  const [cc, setCc] = useState(first?.cc ?? []);
  const [bcc, setBcc] = useState(first?.bcc ?? []);
  // Once shown, Cc and Bcc stay: removing the last address must not take its field away.
  const [copies, setCopies] = useState(!!first && hasCopies(first));
  // The template the recipients came from, and whether the window asks about the picked one's.
  const [filledFrom, setFilledFrom] = useState(first?.id ?? "");
  const [asking, setAsking] = useState(false);
  const [templateId, setTemplateId] = useState(first?.id ?? "");
  const [subject, setSubject] = useState(filled.subject);
  const [content, setContent] = useState(filled.content);
  // Counts the fills, so the editors start again from a template picked anew.
  const [fills, setFills] = useState(0);
  const [view, setView] = useState<"write" | "preview">("write");
  const [tried, setTried] = useState(false);
  // The sender name starts as the template's, else the mail server's; changed here, it is for this send only.
  const [senderName, setSenderName] = useState(first?.senderName || info.from.name);
  const [nameEdited, setNameEdited] = useState(false);
  const [renaming, setRenaming] = useState(false);

  const source = info.templates.find((y) => y.id === filledFrom);
  const picked = info.templates.find((y) => y.id === templateId);
  const fillRecipients = (x: Filled) => {
    setTo(x.to);
    setCc(x.cc);
    setBcc(x.bcc);
    if (hasCopies(x)) setCopies(true);
    setFilledFrom(x.id);
    setAsking(false);
  };
  const noValue = (k: keyof Recipients) => {
    const names = source?.missing[k] ?? [];
    return names.length ? texts.noValue(names.map((n) => `{{${n}}}`).join(", ")) : undefined;
  };
  const pick = (id: string) => {
    const x = info.templates.find((y) => y.id === id);
    if (!x) return;
    setTemplateId(id);
    const mine = { to, cc, bcc };
    if (!source || sameRecipients(mine, source) || sameRecipients(mine, x)) fillRecipients(x);
    else setAsking(true);
    const f = filledOf(x, info.vars);
    setSubject(f.subject);
    setContent(f.content);
    setFills((n) => n + 1);
    setSenderName(x.senderName || info.from.name);
    setNameEdited(false);
  };
  const images = useEmailImages(
    info.vars["company.name"] || info.vars["app.name"] || t("common:appName"),
    uploadedImagesIn(JSON.stringify(content)),
  );
  const out = renderEmail({ subject, content }, {}, { images, accent: useDefaultAccent() });
  const sections = partsOf(content);
  const partCount = sections.reduce((n, x) => n + x.parts.length, 0);
  const change = (id: string, f: (s: EmailSection) => EmailSection) =>
    setContent((c) => ({ ...c, sections: c.sections.map((s) => (s.id === id ? f(s) : s)) }));
  const count = to.length + cc.length + bcc.length;
  const wrong = (list: string[]) => {
    const bad = invalidAddresses(list);
    return bad.length
      ? t("common:email.invalid", { count: bad.length, addresses: bad.join(", ") })
      : undefined;
  };
  const toError =
    wrong(to) ??
    (tried && !to.length ? t("costs:send.noTo") : undefined) ??
    (count > MAX_RECIPIENTS ? t("costs:send.tooMany", { max: MAX_RECIPIENTS }) : undefined);
  const nameWrong = !senderNameSchema.safeParse(senderName).success;
  const blocked =
    !info.smtp ||
    nameWrong ||
    !!invalidAddresses(to, cc, bcc).length ||
    count > MAX_RECIPIENTS ||
    !subject.trim();

  const error = (() => {
    if (!send.error) return undefined;
    const e = send.error;
    if (e instanceof ApiError && e.code === "send_failed")
      return t("costs:send.failed", { reason: e.detail });
    if (e instanceof ApiError && e.code === "document_stale") return t("costs:send.stale");
    if (e instanceof ApiError && e.code === "smtp_missing") return texts.noSmtp;
    return t("costs:send.error");
  })();

  return (
    <FormDialog
      open
      wide
      title={title}
      submitLabel={t("costs:send.send")}
      submitDisabled={blocked}
      busy={send.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() => {
        setTried(true);
        if (!to.length || blocked) return;
        send.mutate(
          {
            to,
            cc,
            bcc,
            subject,
            content,
            templateId: templateId || null,
            ...(nameEdited && { senderName: senderName.trim() }),
          },
          { onSuccess: onClose },
        );
      }}
    >
      {!info.smtp && (
        <p role="status" className="rounded-md border border-warn p-3">
          {texts.noSmtp}{" "}
          <Link to="/settings/emails" className={textLink}>
            {t("costs:send.openEmails")}
          </Link>
        </p>
      )}
      {info.from.address && (
        <div className="grid gap-2">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-medium">{t("costs:send.from")}</span>
            <span className="wrap-anywhere">
              {senderName.trim()
                ? `${senderName.trim()} <${info.from.address}>`
                : info.from.address}
            </span>
            {!renaming && (
              <button type="button" className={textLink} onClick={() => setRenaming(true)}>
                {t("costs:send.changeName")}
              </button>
            )}
          </p>
          {renaming && (
            <FormField
              label={t("costs:send.senderName")}
              hint={t("costs:send.senderNameHint")}
              error={
                nameWrong
                  ? t("emails:senderNameInvalid", {
                      app: "{{app.name}}",
                      company: "{{company.name}}",
                    })
                  : undefined
              }
            >
              {(p) => (
                <input
                  {...p}
                  className={inputClass}
                  value={senderName}
                  maxLength={100}
                  autoComplete="off"
                  onChange={(e) => {
                    setSenderName(e.target.value);
                    setNameEdited(true);
                  }}
                />
              )}
            </FormField>
          )}
        </div>
      )}
      <FormField label={t("costs:send.to")} error={toError} note={noValue("to")}>
        {(p) => <EmailListInput value={to} onChange={setTo} control={p} />}
      </FormField>
      {copies ? (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <FormField label={t("costs:send.cc")} error={wrong(cc)} note={noValue("cc")}>
            {(p) => <EmailListInput value={cc} onChange={setCc} control={p} />}
          </FormField>
          <FormField label={t("costs:send.bcc")} error={wrong(bcc)} note={noValue("bcc")}>
            {(p) => <EmailListInput value={bcc} onChange={setBcc} control={p} />}
          </FormField>
        </div>
      ) : (
        <button type="button" className={cx(textLink, "w-fit")} onClick={() => setCopies(true)}>
          {t("costs:send.copies")}
        </button>
      )}
      {asking && picked && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-warn p-3"
        >
          <span>{t("costs:send.recipientsAsk", { name: picked.name })}</span>
          <button type="button" className={textLink} onClick={() => fillRecipients(picked)}>
            {t("costs:send.useRecipients")}
          </button>
          <button type="button" className={textLink} onClick={() => setAsking(false)}>
            {t("costs:send.keepRecipients")}
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1">
          <FormField label={t("costs:send.template")} hint={t("costs:send.templateHint")}>
            {(p) => (
              <Combobox
                {...p}
                value={templateId}
                onChange={pick}
                options={info.templates.map((x) => ({
                  value: x.id,
                  label: x.isDefault ? t("costs:send.defaultTemplate", { name: x.name }) : x.name,
                }))}
              />
            )}
          </FormField>
        </div>
        {mayEditTemplates && templateId && (
          <Link
            to="/settings/emails/templates/$id"
            params={{ id: templateId }}
            className={cx(textLink, "mb-8")}
          >
            {t("costs:send.editTemplate")}
          </Link>
        )}
      </div>
      <FormField label={t("costs:send.subject")}>
        {(p) => (
          <input
            {...p}
            className={inputClass}
            value={subject}
            maxLength={300}
            required
            onChange={(e) => setSubject(e.target.value)}
          />
        )}
      </FormField>
      <div className="grid gap-2">
        {/* Side by side from lg up; tabs below that, as in the template editor. */}
        <div className="flex gap-1 lg:hidden">
          <button
            type="button"
            className={tab}
            aria-pressed={view === "write"}
            onClick={() => setView("write")}
          >
            {t("costs:send.write")}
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
        <div className="grid items-start gap-x-4 gap-y-3 lg:grid-cols-2">
          <section
            aria-label={t("costs:send.message")}
            className={cx("grid min-w-0 gap-3", view === "preview" && "hidden lg:grid")}
          >
            <h2 className="text-base font-semibold">
              {t("costs:send.message")} <HintIcon text={t("costs:send.messageHint")} />
            </h2>
            {partCount === 0 && <p className="text-muted">{t("costs:send.noText")}</p>}
            {sections.map(({ id, parts }, n) =>
              parts.map((part, i) => (
                <LazyRichTextEditor
                  key={`${templateId}-${fills}-${part.key}`}
                  value={part.doc}
                  variables={[]}
                  label={
                    parts.length > 1
                      ? t("costs:send.column", { part: n + 1, column: i + 1 })
                      : t("costs:send.part", { part: n + 1, count: sections.length })
                  }
                  onChange={(doc) => change(id, part.set(doc))}
                />
              )),
            )}
          </section>
          <EmailPreview
            label={t("emails:preview")}
            subject={out.subject}
            html={out.html}
            className={cx(view === "write" && "hidden lg:grid")}
          />
        </div>
      </div>
      {/* Only a quote sends with its PDF; an order's email has no attachment (Step 28c). */}
      {info.attachment && (
        <p className="flex items-center gap-2">
          <Paperclip className="size-4 shrink-0" aria-hidden />
          <span className="wrap-anywhere">
            {t("costs:send.attached", { name: info.attachment })}
          </span>
        </p>
      )}
    </FormDialog>
  );
}
