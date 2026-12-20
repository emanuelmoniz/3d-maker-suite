import type { CleanEmailAction, SentEmailStats } from "@3d-maker-suite/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { Section } from "../../components/Section.tsx";
import { ApiError } from "../../lib/api.ts";
import { filtersOf, useCleanEmails, useSentEmailStats } from "../../lib/emails.ts";
import { formatBytes, formatDate, formatNumber } from "../../lib/format.ts";
import { useUrlListQuery } from "../../lib/list.ts";
import { EmailsTable } from "./EmailsTable.tsx";

/** Each clean action: its keys and the `cleanable` count it reads. */
const ACTIONS = [
  {
    action: "attachments",
    label: "emails:history.clean.attachments",
    body: "emails:history.clean.attachmentsBody",
    count: "attachments",
  },
  {
    action: "content",
    label: "emails:history.clean.content",
    body: "emails:history.clean.contentBody",
    count: "contents",
  },
  {
    action: "emails",
    label: "emails:history.clean.emails",
    body: "emails:history.clean.emailsBody",
    count: "emails",
  },
] as const satisfies readonly {
  action: CleanEmailAction;
  label: string;
  body: string;
  count: keyof NonNullable<SentEmailStats["cleanable"]>;
}[];

/**
 * The Email history section on Settings → Emails (6.6.0 Step 27c): the table, its statistics
 * (the table's filters, without page and sort), and the cleaning actions on every email the
 * filters match, on all pages. Each asks first with what it deletes and how many.
 */
export function EmailHistory() {
  const { t } = useTranslation();
  const [query, setQuery] = useUrlListQuery("emails.");
  const stats = useSentEmailStats(query);
  const clean = useCleanEmails(query);
  const [action, setAction] = useState<(typeof ACTIONS)[number] | null>(null);
  const hasFilters = Object.keys(filtersOf(query)).length > 0;
  const changed = clean.error instanceof ApiError && clean.error.code === "emails_changed";
  const s = stats.data;
  // A clean that went through: the dialog closes and the refreshed counts show.
  useEffect(() => {
    if (clean.isSuccess) {
      setAction(null);
      clean.reset();
    }
  }, [clean.isSuccess, clean]);

  const figure = (label: string, value: string) => (
    <div key={label}>
      <dt className="text-muted text-sm">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );

  return (
    <Section title={t("emails:history.title")} hint={t("emails:history.hint")}>
      <EmailsTable query={query} onQueryChange={setQuery} />
      {s && (
        <div className="grid gap-2">
          <h3 className="text-sm font-semibold">{t("emails:history.stats.title")}</h3>
          {hasFilters && <p className="text-sm text-muted">{t("emails:history.stats.filtered")}</p>}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
            {figure(t("emails:history.stats.emails"), formatNumber(s.emails))}
            {figure(t("emails:history.stats.attachments"), formatNumber(s.attachments))}
            {figure(t("emails:history.stats.contentSize"), formatBytes(s.contentSize))}
            {figure(t("emails:history.stats.attachmentSize"), formatBytes(s.attachmentSize))}
            {figure(t("emails:history.stats.total"), formatBytes(s.contentSize + s.attachmentSize))}
            {figure(t("emails:history.stats.oldest"), s.oldest ? formatDate(s.oldest) : "—")}
          </dl>
        </div>
      )}
      <div className="grid gap-2">
        <h3 className="text-sm font-semibold">{t("emails:history.clean.title")}</h3>
        <p className="text-sm text-muted">{t("emails:history.clean.hint")}</p>
        <div className="flex flex-wrap gap-2">
          {ACTIONS.map((a) => (
            <Button
              key={a.action}
              disabled={(s?.cleanable[a.count] ?? 0) === 0}
              onClick={() => {
                clean.reset();
                setAction(a);
              }}
            >
              {t(a.label, { count: s?.cleanable[a.count] ?? 0 })}
            </Button>
          ))}
        </div>
      </div>
      {action && s && (
        <ConfirmDialog
          open
          title={t(action.label, { count: s.cleanable[action.count] })}
          destructive
          busy={clean.isPending}
          description={[
            t(action.body, { count: s.cleanable[action.count] }),
            !hasFilters && t("emails:history.clean.all"),
            changed && t("emails:history.clean.changed"),
          ]
            .filter(Boolean)
            .join("\n")}
          onConfirm={() =>
            clean.mutate({ action: action.action, expected: s.cleanable[action.count] })
          }
          onCancel={() => {
            clean.reset();
            setAction(null);
          }}
        >
          {clean.isError && !changed && (
            <p role="alert" className="text-bad">
              {t("emails:history.clean.error")}
            </p>
          )}
        </ConfirmDialog>
      )}
    </Section>
  );
}
