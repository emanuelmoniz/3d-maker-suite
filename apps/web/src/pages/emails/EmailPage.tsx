import { MAX_RECIPIENTS, type SentEmailDetail } from "@3d-maker-suite/core";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { Download, Send } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { EmailListInput, invalidAddresses } from "../../components/EmailListInput.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField } from "../../components/FormField.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { ApiError } from "../../lib/api.ts";
import { useCan } from "../../lib/auth.ts";
import { quoteName, useQuote } from "../../lib/cost.ts";
import { cx, textLink } from "../../lib/cx.ts";
import { attachmentUrl, useResendEmail, useSentEmail } from "../../lib/emails.ts";
import { formatBytes, formatDateTime, formatList } from "../../lib/format.ts";
import { orderName, useOrder, useOrderStatusLabel } from "../../lib/orders.ts";
import { Info } from "../filament/SpoolDetailPage.tsx";
import { EmailPreview } from "../settings/emails/EmailPreview.tsx";
import { TYPE_LABELS } from "./EmailsTable.tsx";

const card = "rounded-lg border border-border bg-surface p-4 sm:p-5";
/** A file's download, an icon only and named by its aria-label. */
const download =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface hover:bg-surface-2";

/** Sends the same message and files again (6.6.0 Step 27d): the recipients it went to, editable. */
function ResendDialog({
  email,
  onClose,
  onSent,
}: {
  email: SentEmailDetail;
  onClose: () => void;
  onSent: (id: string) => void;
}) {
  const { t } = useTranslation();
  const send = useResendEmail(email.id);
  const [to, setTo] = useState(email.to);
  const [cc, setCc] = useState(email.cc);
  const [bcc, setBcc] = useState(email.bcc);
  const [tried, setTried] = useState(false);
  const removed = email.attachments.filter((a) => a.removedAt !== null).map((a) => a.filename);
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
  const blocked = !!invalidAddresses(to, cc, bcc).length || count > MAX_RECIPIENTS;

  const error = (() => {
    if (!send.error) return undefined;
    const e = send.error;
    if (e instanceof ApiError && e.code === "send_failed")
      return t("costs:send.failed", { reason: e.detail });
    if (e instanceof ApiError && e.code === "smtp_missing") return t("costs:send.noSmtp");
    return t("costs:send.error");
  })();

  return (
    <FormDialog
      open
      title={t("emails:page.resendTitle")}
      submitLabel={t("costs:send.send")}
      submitDisabled={blocked}
      busy={send.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() => {
        setTried(true);
        if (!to.length || blocked) return;
        send.mutate(
          { to, cc, bcc, withoutAttachments: removed.length > 0 },
          { onSuccess: (row) => onSent(row.id) },
        );
      }}
    >
      <p className="text-muted">
        {t("emails:page.resendBody", { date: formatDateTime(email.sentAt) })}
      </p>
      {removed.length > 0 && (
        <p className="text-warn">
          {t("emails:page.resendWithout", { names: formatList(removed) })}
        </p>
      )}
      <FormField label={t("emails:recipients.to")} error={toError}>
        {(p) => <EmailListInput value={to} onChange={setTo} control={p} />}
      </FormField>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField label={t("emails:recipients.cc")} error={wrong(cc)}>
          {(p) => <EmailListInput value={cc} onChange={setCc} control={p} />}
        </FormField>
        <FormField label={t("emails:recipients.bcc")} error={wrong(bcc)}>
          {(p) => <EmailListInput value={bcc} onChange={setBcc} control={p} />}
        </FormField>
      </div>
    </FormDialog>
  );
}

/**
 * One sent email, as it was sent (6.6.0 Step 27d): what it went to, its files, its message, and
 * **Send again** to other people. A quote's or an order's email needs Quotes, orders and clients
 * Write to be sent again; the others need the Emails settings right (the server's rule, `reach`).
 */
export default function EmailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data: email, error, isError } = useSentEmail(id);
  const maySettings = useCan("settings.emails");
  const mayWrite = useCan("costs", "write");
  const statusLabel = useOrderStatusLabel();
  const [sending, setSending] = useState(false);
  const [resent, setResent] = useState(false);
  const quote = useQuote(email?.quoteId ?? undefined).data;
  const order = useOrder(email?.orderId ?? "").data;
  const reasonId = useId();

  const back = maySettings ? "/settings/emails" : undefined;
  // Gone for good: the email's own page. Anything else the server refused: say it could not load.
  if (isError) {
    if (error instanceof ApiError && error.status === 404) return <ItemMissing back={back} />;
    return (
      <section className={card}>
        <p role="alert" className="text-bad">
          {t("emails:page.loadError")}
        </p>
      </section>
    );
  }
  if (!email) return null;

  const ofQuoteOrOrder = email.type === "quote" || email.type === "order";
  const mayResend = ofQuoteOrOrder ? mayWrite : maySettings;
  const from = email.fromAddress
    ? email.fromName
      ? `${email.fromName} <${email.fromAddress}>`
      : email.fromAddress
    : "";
  const item = email.itemLabel ?? "";
  const itemLink = email.quoteId ? (
    quote ? (
      <Link to="/quotes/$id" params={{ id: email.quoteId }} className={textLink}>
        {quoteName(t, quote)}
      </Link>
    ) : (
      item
    )
  ) : email.orderId ? (
    order ? (
      <Link to="/orders/$id" params={{ id: email.orderId }} className={textLink}>
        {orderName(t, order)}
      </Link>
    ) : (
      item
    )
  ) : (
    item
  );
  const contentGone = email.contentRemovedAt
    ? t("emails:page.contentRemoved", { date: formatDateTime(email.contentRemovedAt) })
    : t("emails:page.contentMissing");

  return (
    <>
      <PageHeader
        title={email.subject}
        backTo={
          maySettings
            ? { to: "/settings/emails" }
            : email.quoteId
              ? { to: "/quotes/$id", params: { id: email.quoteId } }
              : email.orderId
                ? { to: "/orders/$id", params: { id: email.orderId } }
                : undefined
        }
        actions={
          <>
            {mayResend && (
              <Button
                disabled={!email.hasContent}
                aria-describedby={email.hasContent ? undefined : reasonId}
                onClick={() => setSending(true)}
              >
                <Send className="size-4" aria-hidden />
                {t("emails:page.resend")}
              </Button>
            )}
            {mayResend && !email.hasContent && (
              <span id={reasonId} className="text-muted">
                {contentGone}
              </span>
            )}
          </>
        }
      />
      {resent && (
        <p role="status" className="mb-4 text-muted">
          {t("emails:page.resent")}
        </p>
      )}
      {/* The container gives the cards their space; none of them brings an outer margin. */}
      <div className="grid grid-cols-1 gap-6">
        <section className={card}>
          <dl className="grid gap-3 sm:grid-cols-3">
            <Info label={t("emails:page.type")}>{t(TYPE_LABELS[email.type])}</Info>
            <Info label={t("emails:page.sentAt")}>{formatDateTime(email.sentAt)}</Info>
            {email.userName && <Info label={t("emails:page.user")}>{email.userName}</Info>}
            {from && <Info label={t("emails:page.from")}>{from}</Info>}
            <Info label={t("emails:recipients.to")}>{email.to.join(", ")}</Info>
            {email.cc.length > 0 && (
              <Info label={t("emails:recipients.cc")}>{email.cc.join(", ")}</Info>
            )}
            {email.bcc.length > 0 && (
              <Info label={t("emails:recipients.bcc")}>{email.bcc.join(", ")}</Info>
            )}
            <Info label={t("emails:page.item")}>{itemLink}</Info>
            {email.orderStatus && (
              <Info label={t("emails:page.status")}>{statusLabel(email.orderStatus)}</Info>
            )}
            {email.templateName && (
              <Info label={t("emails:page.template")}>{email.templateName}</Info>
            )}
            <Info label={t("emails:page.size")}>
              {formatBytes(email.contentSize + email.attachmentSize)}
            </Info>
            {email.resentFromId && (
              <Info label={t("emails:page.resentFrom")}>
                <Link
                  to="/emails/$id"
                  params={{ id: email.resentFromId }}
                  className={cx(textLink, "wrap-anywhere")}
                >
                  {email.subject}
                </Link>
              </Info>
            )}
          </dl>
        </section>
        {email.attachments.length > 0 && (
          <section className={card}>
            <h2 className="mb-3 text-base font-semibold">{t("emails:page.attachments")}</h2>
            <ul className="grid gap-2">
              {email.attachments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-2">
                  <span className="wrap-anywhere font-medium">{a.filename}</span>
                  <span className="text-muted tabular-nums">{formatBytes(a.size)}</span>
                  {a.removedAt === null ? (
                    <a
                      href={attachmentUrl(email.id, a.id)}
                      download
                      aria-label={t("emails:page.download", { name: a.filename })}
                      className={download}
                    >
                      <Download className="size-4" aria-hidden />
                    </a>
                  ) : (
                    <span className="text-muted">{t("emails:history.removed")}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className={card}>
          {email.hasContent ? (
            <EmailPreview
              label={t("emails:page.message")}
              subject={email.subject}
              html={email.html ?? ""}
              text={email.text ?? undefined}
            />
          ) : (
            <p className="text-muted">{contentGone}</p>
          )}
        </section>
      </div>
      {sending && (
        <ResendDialog
          email={email}
          onClose={() => setSending(false)}
          onSent={(newId) => {
            setSending(false);
            setResent(true);
            // The new email's page, in place of this one: Back still goes to where it came from.
            navigate({ to: "/emails/$id", params: { id: newId }, replace: true });
          }}
        />
      )}
    </>
  );
}
