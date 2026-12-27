import type { OrderDetail, Page, PrintDetail } from "@3d-maker-suite/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { Plus, Send, Unlink } from "lucide-react";
import { Fragment, useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArchiveActions, ArchivedBadge } from "../../components/ArchiveActions.tsx";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { FormField } from "../../components/FormField.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { ProjectRef } from "../../components/ProjectRef.tsx";
import { TagList } from "../../components/TagList.tsx";
import { Write } from "../../components/Write.tsx";
import { api } from "../../lib/api.ts";
import { useCan } from "../../lib/auth.ts";
import { useClient } from "../../lib/clients.ts";
import { quoteName, useMoney, useQuote } from "../../lib/cost.ts";
import { textLink } from "../../lib/cx.ts";
import { useSentEmails } from "../../lib/emails.ts";
import { useHasArchived, useUrlListQuery } from "../../lib/list.ts";
import {
  orderName,
  useOrder,
  useOrderSendInfo,
  useOrderStatusLabel,
  useSaveOrder,
} from "../../lib/orders.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { printName, usePrints } from "../../lib/prints.ts";
import { useTagsEnabled, useTagsOf } from "../../lib/tags.ts";
import { EmailsTable } from "../emails/EmailsTable.tsx";
import { Info, linkButton } from "../filament/SpoolDetailPage.tsx";
import { PrintsTable } from "../prints/PrintsPage.tsx";
import { useProjectLeftPrompt } from "./ProjectLeftPrompt.tsx";
import { SendOrderDialog } from "./SendOrderDialog.tsx";

/** Links or unlinks a print, then refreshes prints and orders. */
function useLinkPrint() {
  const qc = useQueryClient();
  return async (printId: string, orderId: string | null) => {
    await api("PATCH", `/api/prints/${printId}`, { orderId });
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["prints"] }),
      qc.invalidateQueries({ queryKey: ["orders"] }),
    ]);
  };
}

/** The order's prints, with a picker for prints of its projects that have no order yet. */
function OrderPrints({ order }: { order: OrderDetail }) {
  const { t } = useTranslation();
  const [query, setQuery] = useUrlListQuery("prints.");
  const prints = usePrints({ ...query, orderId: order.id });
  const hasArchived = useHasArchived(["prints", "list"], "/api/prints", { orderId: order.id });
  const link = useLinkPrint();
  const prompt = useProjectLeftPrompt();
  // Linking a print changes the print (prints write); dropping its project changes the order.
  const mayLink = useCan("prints");
  const mayChangeOrder = useCan("costs");
  // ponytail: the newest 100 prints of the order's projects; type a print number on its page past that.
  const candidates = useQuery({
    enabled: mayLink,
    queryKey: ["prints", "candidates", order.projectIds],
    queryFn: () =>
      api<Page<PrintDetail>>(
        "GET",
        `/api/prints?${new URLSearchParams({ projectId: order.projectIds.join(), pageSize: "100" })}`,
      ),
  }).data?.items.filter((p) => !p.orderId);
  const [pick, setPick] = useState("");

  return (
    <section aria-labelledby="order-prints">
      <h2 id="order-prints" className="mb-3 text-base font-semibold">
        {t("orders:detail.prints")}
      </h2>
      {mayLink && (
        <div className="mb-3 flex max-w-xl gap-2">
          <div className="min-w-0 flex-1">
            <Combobox
              key={order.printCount}
              aria-label={t("orders:detail.pickPrint")}
              value={pick}
              onChange={setPick}
              options={[
                { value: "", label: t("orders:detail.pickPrint") },
                ...(candidates ?? []).map((p) => ({ value: p.id, label: printName(t, p) })),
              ]}
            />
          </div>
          <Button
            disabled={!pick}
            onClick={async () => {
              await link(pick, order.id);
              setPick("");
            }}
          >
            <Plus className="size-4" aria-hidden />
            {t("orders:detail.addPrint")}
          </Button>
        </div>
      )}
      {prints.data &&
        (prints.data.total || Object.keys(query).length || hasArchived ? (
          <PrintsTable
            data={prints.data}
            query={query}
            onQueryChange={setQuery}
            actions={(p) =>
              mayLink && (
                <Button
                  variant="ghost"
                  aria-label={t("orders:detail.removePrint", { name: printName(t, p) })}
                  onClick={async () => {
                    const drop =
                      mayChangeOrder && (await prompt.confirm(order.id, p.projectId, p.id));
                    await link(p.id, null);
                    if (drop && p.projectId) await prompt.drop(order.id, p.projectId);
                  }}
                >
                  <Unlink className="size-4" aria-hidden />
                </Button>
              )
            }
          />
        ) : (
          <p className="text-muted">{t("orders:detail.printsNone")}</p>
        ))}
      {prompt.dialog}
    </section>
  );
}

/**
 * The order's emails (6.6.0 Step 28c): with **Write**, one send button per status — the settings'
 * list, plus the order's own status when it isn't in that list any more; the current status's is
 * the primary one. Each opens its window, and sending changes nothing on the order. Under them,
 * for everyone who sees the order, the emails sent for it.
 */
function OrderEmails({ order }: { order: OrderDetail }) {
  const { t } = useTranslation();
  const statusLabel = useOrderStatusLabel();
  const [query, setQuery] = useUrlListQuery("emails.");
  const statuses = usePreferences().data?.values.orderStatuses ?? [];
  const mayWrite = useCan("costs");
  const [sending, setSending] = useState<string | null>(null);
  const id = useId();
  // The mail server's state, so the buttons are disabled without it; a reader doesn't ask.
  const smtp = useOrderSendInfo(order.id, order.status, mayWrite).data?.smtp;
  // The same query the table below holds, so both read one fetch.
  const emails = useSentEmails({ ...query, orderId: order.id }).data;
  const list = [...new Set([...statuses, order.status])];

  return (
    <section aria-labelledby="order-emails">
      <h2 id="order-emails" className="mb-3 flex items-center gap-1.5 text-base font-semibold">
        {t("orders:emails.title")}
        <HintIcon text={t("orders:emails.hint")} />
      </h2>
      {mayWrite && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {list.map((status) => (
            <Button
              key={status}
              variant={status === order.status ? "primary" : "secondary"}
              disabled={smtp === false}
              aria-describedby={smtp === false ? `${id}-no-smtp` : undefined}
              onClick={() => setSending(status)}
            >
              <Send className="size-4" aria-hidden />
              {t("orders:emails.send", { status: statusLabel(status) })}
            </Button>
          ))}
          {smtp === false && (
            <span id={`${id}-no-smtp`} className="text-muted">
              {t("orders:emails.noSmtp")}
            </span>
          )}
        </div>
      )}
      {emails?.total || Object.keys(query).length ? (
        <EmailsTable fixed={{ orderId: order.id }} query={query} onQueryChange={setQuery} />
      ) : (
        <p className="text-muted">{t("orders:emails.none")}</p>
      )}
      {sending && (
        <SendOrderDialog order={order} status={sending} onClose={() => setSending(null)} />
      )}
    </section>
  );
}

export function OrderDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const money = useMoney();
  const statusLabel = useOrderStatusLabel();
  const { id } = useParams({ strict: false }) as { id: string };
  const search = useSearch({ strict: false }) as { ask?: string; new?: string };
  const { data: order, isError } = useOrder(id);
  const prefs = usePreferences().data;
  const statuses = prefs?.values.orderStatuses ?? [];
  const client = useClient(order?.clientId ?? "").data;
  const quote = useQuote(order?.quoteId ?? undefined).data;
  const tagsOf = useTagsOf("order");
  const tagsOn = useTagsEnabled();
  const save = useSaveOrder(id);
  const mayEdit = useCan("costs");
  const [ask, setAsk] = useState<{ status: string; isNew?: boolean }>();
  const [sending, setSending] = useState<string | null>(null);
  // The mail server's state of the asked status, so the question never shows without email set up.
  const smtpAsk = useOrderSendInfo(id, ask?.status ?? "", mayEdit && !!ask).data?.smtp;

  // `?ask=<status>` (`&new=1` for a new order) asks once when the page opens; the keys go off the
  // address, so a reload or Back doesn't ask again. A value that isn't the order's status is ignored.
  useEffect(() => {
    if (!order || !prefs || !search.ask) return;
    navigate({ to: "/orders/$id", params: { id }, search: {} as never, replace: true });
    const list = [...new Set([...(prefs.values.orderStatuses ?? []), order.status])];
    if (list.includes(search.ask)) setAsk({ status: search.ask, isNew: search.new === "1" });
  }, [order, prefs, search.ask, search.new, navigate]);

  if (isError) return <ItemMissing back="/orders" />;
  if (!order) return null;
  const none = t("orders:detail.none");
  const name = orderName(t, order);
  return (
    <>
      <PageHeader
        title={name}
        backTo={{ to: "/orders" }}
        description={order.archivedAt && <ArchivedBadge />}
        actions={
          <Write can="costs">
            <Link to="/orders/$id/edit" params={{ id }} className={linkButton}>
              {t("orders:detail.edit")}
            </Link>
            <ArchiveActions
              path={`/api/orders/${id}`}
              name={name}
              archived={order.archivedAt !== null}
              onDeleted={() => navigate({ to: "/orders" })}
            />
          </Write>
        }
      />
      {/* The container gives the cards their space; none of them brings an outer margin. */}
      <div className="grid grid-cols-1 gap-6">
        <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <div className="mb-4 max-w-xs">
            {/* Changing the status saves the order: costs write. */}
            {mayEdit ? (
              <FormField label={t("orders:form.status")}>
                {(p) => (
                  <Combobox
                    {...p}
                    value={order.status}
                    onChange={(status) =>
                      status !== order.status &&
                      save.mutate({ status }, { onSuccess: () => setAsk({ status }) })
                    }
                    options={[...new Set([...statuses, order.status])].map((s) => ({
                      value: s,
                      label: statusLabel(s),
                    }))}
                  />
                )}
              </FormField>
            ) : (
              <dl>
                <Info label={t("orders:form.status")}>{statusLabel(order.status)}</Info>
              </dl>
            )}
          </div>
          <dl className="grid gap-3 sm:grid-cols-3">
            <Info label={t("orders:detail.price")}>
              <span className="tabular-nums">{money(order.price)}</span>
            </Info>
            <Info label={t("orders:detail.printsCost", { count: order.printCount })}>
              <span className="tabular-nums">{money(order.printsCost)}</span>
            </Info>
            <Info label={t("orders:detail.margin")}>
              <span className={`tabular-nums ${order.price < order.printsCost ? "text-bad" : ""}`}>
                {money(order.price - order.printsCost)}
              </span>
            </Info>
            <Info label={t("orders:form.client")}>
              {client ? (
                <Link to="/clients/$id" params={{ id: client.id }} className={textLink}>
                  {client.name}
                </Link>
              ) : (
                none
              )}
            </Info>
            <Info label={t("orders:form.quote")}>
              {quote ? (
                <Link to="/quotes/$id" params={{ id: quote.id }} className={textLink}>
                  {quoteName(t, quote)}
                </Link>
              ) : (
                none
              )}
            </Info>
            <Info label={t("orders:form.projects")}>
              {order.projectIds.map((pid, i) => (
                <Fragment key={pid}>
                  {i > 0 && ", "}
                  <ProjectRef id={pid} />
                </Fragment>
              ))}
            </Info>
            {tagsOn && tagsOf(order.id).length > 0 && (
              <Info label={t("tags:column")}>
                <TagList tags={tagsOf(order.id)} />
              </Info>
            )}
            <div className="sm:col-span-3">
              <Info label={t("orders:form.notes")}>
                <span className="whitespace-pre-line">{order.notes ?? none}</span>
              </Info>
            </div>
          </dl>
        </section>
        <OrderEmails order={order} />
        <OrderPrints order={order} />
      </div>
      {ask && mayEdit && smtpAsk === true && (
        <ConfirmDialog
          open
          title={t("orders:emails.askTitle")}
          description={
            ask.isNew
              ? t("orders:emails.askNew", { order: name })
              : t("orders:emails.askStatus", {
                  order: name,
                  status: statusLabel(ask.status),
                })
          }
          confirmLabel={t("orders:emails.askSend")}
          cancelLabel={t("orders:emails.askLater")}
          onConfirm={() => {
            setSending(ask.status);
            setAsk(undefined);
          }}
          onCancel={() => setAsk(undefined)}
        />
      )}
      {sending && (
        <SendOrderDialog order={order} status={sending} onClose={() => setSending(null)} />
      )}
    </>
  );
}
