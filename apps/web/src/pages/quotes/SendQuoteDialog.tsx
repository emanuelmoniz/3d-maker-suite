import {
  fillEmail,
  MAX_RECIPIENTS,
  type Quote,
  type QuoteSendInfo,
  renderEmail,
  senderNameSchema,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { Paperclip } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AddDialog } from "../../components/AddDialog.tsx";
import { EmailListInput, invalidAddresses } from "../../components/EmailListInput.tsx";
import { EmailMarkdownHint } from "../../components/EmailMarkdownHint.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { ApiError } from "../../lib/api.ts";
import { useCan } from "../../lib/auth.ts";
import { useQuoteSendInfo, useSendQuote } from "../../lib/cost.ts";
import { cx, textLink } from "../../lib/cx.ts";

const tab =
  "h-8 rounded-md border border-border px-3 aria-pressed:bg-surface-2 aria-pressed:font-medium";

type Filled = QuoteSendInfo["templates"][number];
type Recipients = Pick<Filled, "to" | "cc" | "bcc">;

const sameRecipients = (a: Recipients, b: Recipients) =>
  (["to", "cc", "bcc"] as const).every((k) => a[k].join("\n") === b[k].join("\n"));
/** Whether a template has something to show under Cc and Bcc. */
const hasCopies = (x: Filled) =>
  [x.cc, x.bcc, x.missing.cc, x.missing.bcc].some((list) => list.length > 0);

/**
 * Send quote (6.4.0 Step 23): the quote's PDF by email to To, Cc and Bcc, with a subject and message
 * filled from a `quote` email template and edited here. Opened only while the document is up to date.
 * To, Cc and Bcc start as the template's (6.5.0 Step 4); ones the person changed are only replaced
 * by another template's when they say so.
 */
export function SendQuoteDialog({ quote, onClose }: { quote: Quote; onClose: () => void }) {
  const { t } = useTranslation();
  const info = useQuoteSendInfo(quote.id, true);
  if (info.data) return <SendForm quote={quote} info={info.data} onClose={onClose} />;
  return (
    <AddDialog open title={t("costs:send.title")} onClose={onClose}>
      <p
        role={info.isError ? "alert" : "status"}
        className={info.isError ? "text-bad" : "text-muted"}
      >
        {t(info.isError ? "costs:send.loadError" : "costs:send.loading")}
      </p>
    </AddDialog>
  );
}

function SendForm({
  quote,
  info,
  onClose,
}: {
  quote: Quote;
  info: QuoteSendInfo;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const mayEditTemplates = useCan("settings.emails");
  const send = useSendQuote();
  const first = info.templates[0];
  const filled = first ? fillEmail(first, info.vars) : { subject: "", body: "" };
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
  const [body, setBody] = useState(filled.body);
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
    return names.length
      ? t("costs:send.noValue", { names: names.map((n) => `{{${n}}}`).join(", ") })
      : undefined;
  };
  const pick = (id: string) => {
    const x = info.templates.find((y) => y.id === id);
    if (!x) return;
    setTemplateId(id);
    const mine = { to, cc, bcc };
    if (!source || sameRecipients(mine, source) || sameRecipients(mine, x)) fillRecipients(x);
    else setAsking(true);
    const f = fillEmail(x, info.vars);
    setSubject(f.subject);
    setBody(f.body);
    setSenderName(x.senderName || info.from.name);
    setNameEdited(false);
  };
  const out = renderEmail({ subject, body }, {});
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
    if (e instanceof ApiError && e.code === "smtp_missing") return t("costs:send.noSmtp");
    return t("costs:send.error");
  })();

  return (
    <FormDialog
      open
      wide
      title={t("costs:send.title")}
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
            id: quote.id,
            to,
            cc,
            bcc,
            subject,
            body,
            templateId: templateId || null,
            ...(nameEdited && { senderName: senderName.trim() }),
          },
          { onSuccess: onClose },
        );
      }}
    >
      {!info.smtp && (
        <p role="status" className="rounded-md border border-warn p-3">
          {t("costs:send.noSmtp")}{" "}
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
                  ? t("emails:senderNameInvalid", { variable: "{{company.name}}" })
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
      <FormField label={t("costs:send.to")} error={toError} hint={noValue("to")}>
        {(p) => <EmailListInput value={to} onChange={setTo} control={p} />}
      </FormField>
      {copies ? (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <FormField label={t("costs:send.cc")} error={wrong(cc)} hint={noValue("cc")}>
            {(p) => <EmailListInput value={cc} onChange={setCc} control={p} />}
          </FormField>
          <FormField label={t("costs:send.bcc")} error={wrong(bcc)} hint={noValue("bcc")}>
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
              <select
                {...p}
                className={inputClass}
                value={templateId}
                onChange={(e) => pick(e.target.value)}
              >
                {info.templates.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.isDefault ? t("costs:send.defaultTemplate", { name: x.name }) : x.name}
                  </option>
                ))}
              </select>
            )}
          </FormField>
        </div>
        {mayEditTemplates && templateId && (
          <Link
            to={`/settings/emails?${new URLSearchParams({ edit: templateId })}`}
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
      <div className="grid gap-1">
        {/* Side by side from lg up; tabs below that, as in the template editor. */}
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
          <label htmlFor="send-quote-body" className="hidden font-medium lg:block">
            {t("costs:send.message")}
          </label>
          <h3 className="hidden font-medium lg:block">{t("emails:preview")}</h3>
          <textarea
            id="send-quote-body"
            aria-label={t("costs:send.message")}
            aria-describedby="send-quote-body-hint"
            className={cx(
              inputClass,
              "mt-1 h-64 resize-y py-2",
              view === "preview" && "hidden lg:block",
            )}
            value={body}
            maxLength={20_000}
            onChange={(e) => setBody(e.target.value)}
          />
          <section
            aria-label={t("emails:preview")}
            className={cx(
              "mt-1 grid h-64 content-start gap-2 overflow-auto rounded-md border border-border p-3",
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
        <EmailMarkdownHint id="send-quote-body-hint" />
      </div>
      <p className="flex items-center gap-2">
        <Paperclip className="size-4 shrink-0" aria-hidden />
        <span className="wrap-anywhere">{t("costs:send.attached", { name: info.attachment })}</span>
      </p>
    </FormDialog>
  );
}
