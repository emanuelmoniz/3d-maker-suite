import {
  SENT_EMAIL_TYPES,
  type SentEmailSummary,
  type SentEmailType,
  sentEmailFilters,
} from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { DataTable, type ListQuery } from "../../components/DataTable.tsx";
import { cx, textLink } from "../../lib/cx.ts";
import { useSentEmails } from "../../lib/emails.ts";
import { formatBytes, formatDateTime, formatList, formatNumber } from "../../lib/format.ts";
import { useOrderStatusLabel } from "../../lib/orders.ts";

/** What each type is called, on the table and on an email's page. */
export const TYPE_LABELS: Record<SentEmailType, string> = {
  alert: "emails:types.alert",
  test: "emails:types.test",
  quote: "emails:types.quote",
  order: "emails:history.order",
};

/**
 * The email history (6.6.0 Step 27c): every email the app sent, or one quote's / order's
 * (`fixed`, whose Type and For columns are left out). The page holds the list query and passes it
 * in, so its statistics use the same one. A `title` goes above the table, as on `QuotesTable`; a
 * `fixed` table with none at all shows nothing.
 */
export function EmailsTable({
  fixed,
  title,
  query,
  onQueryChange,
}: {
  fixed?: { quoteId: string } | { orderId: string };
  /** Shown above the table; with `fixed`, the section is left out while there are no emails. */
  title?: string;
  query: ListQuery;
  onQueryChange: (q: ListQuery) => void;
}) {
  const { t } = useTranslation();
  const typeLabel = (type: SentEmailType) => t(TYPE_LABELS[type]);
  const statusLabel = useOrderStatusLabel();
  const { data } = useSentEmails({ ...query, ...fixed });
  if (!data) return null;
  if (!data.total && !Object.keys(query).length)
    return fixed ? null : <p className="text-muted">{t("emails:history.empty")}</p>;
  const table = (
    <DataTable<SentEmailSummary>
      label={t("emails:history.title")}
      rows={data.items}
      rowKey={(e) => e.id}
      server={{
        query,
        onQueryChange,
        total: data.total,
        filters: sentEmailFilters,
        defaultSort: "-sentAt",
        scope: fixed,
      }}
      columns={[
        {
          id: "sentAt",
          header: t("emails:history.columns.sentAt"),
          cell: (e) => formatDateTime(e.sentAt),
          sort: "sentAt",
          filter: "sentAt",
        },
        // An order's table names the status its email was about, translated (Step 28c).
        ...(fixed && "orderId" in fixed
          ? [
              {
                id: "orderStatus",
                header: t("emails:history.columns.orderStatus"),
                cell: (e: SentEmailSummary) => (e.orderStatus ? statusLabel(e.orderStatus) : ""),
              },
            ]
          : []),
        ...(fixed
          ? []
          : [
              {
                id: "type",
                header: t("emails:history.columns.type"),
                cell: (e: SentEmailSummary) => typeLabel(e.type),
                sort: "type",
                filter: "type",
                filterOptions: SENT_EMAIL_TYPES.map((v) => ({ value: v, label: typeLabel(v) })),
              },
            ]),
        {
          id: "subject",
          header: t("emails:history.columns.subject"),
          // The card's title and the bar's search: it opens the email's page, with what was sent and Send again.
          title: true,
          cell: (e) => (
            <Link to="/emails/$id" params={{ id: e.id }} className={cx(textLink, "wrap-anywhere")}>
              {e.subject}
            </Link>
          ),
          sort: "subject",
          filter: "subject",
        },
        {
          id: "to",
          header: t("emails:history.columns.to"),
          // Cc and Bcc count as "+n" over the To addresses; all of them in the title.
          cell: (e) => {
            const extra = e.cc.length + e.bcc.length;
            const all = formatList([...e.to, ...e.cc, ...e.bcc]);
            return (
              <span title={all} className="wrap-anywhere">
                {extra
                  ? t("emails:history.more", { to: e.to.join(", "), count: extra })
                  : e.to.join(", ")}
              </span>
            );
          },
          filter: "to",
        },
        ...(fixed
          ? []
          : [
              {
                id: "item",
                header: t("emails:history.columns.item"),
                // A link while the quote or order exists, else the label it had.
                cell: (e: SentEmailSummary) =>
                  e.quoteId ? (
                    <Link to="/quotes/$id" params={{ id: e.quoteId }} className={textLink}>
                      {e.itemLabel}
                    </Link>
                  ) : e.orderId ? (
                    <Link to="/orders/$id" params={{ id: e.orderId }} className={textLink}>
                      {e.itemLabel}
                    </Link>
                  ) : (
                    e.itemLabel
                  ),
                sort: "item",
                filter: "item",
              },
            ]),
        {
          id: "user",
          header: t("emails:history.columns.user"),
          cell: (e) => e.userName ?? "",
          sort: "user",
          filter: "user",
        },
        {
          id: "attachments",
          header: t("emails:history.columns.attachments"),
          numeric: true,
          cell: (e) =>
            e.attachmentsRemoved ? t("emails:history.removed") : formatNumber(e.attachmentCount),
        },
        {
          id: "size",
          header: t("emails:history.columns.size"),
          numeric: true,
          cell: (e) => formatBytes(e.contentSize + e.attachmentSize),
          sort: "size",
          filter: "size",
        },
      ]}
    />
  );

  return title ? (
    <section aria-labelledby="emails">
      <h2 id="emails" className="mb-2 text-base font-semibold">
        {title}
      </h2>
      {table}
    </section>
  ) : (
    table
  );
}
