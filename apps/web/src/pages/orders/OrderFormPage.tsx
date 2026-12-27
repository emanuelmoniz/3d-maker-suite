import type { OrderDetail, Quote } from "@3d-maker-suite/core";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Combobox } from "../../components/Combobox.tsx";
import { FormField, formGrid, fullRow, inputClass } from "../../components/FormField.tsx";
import { IconButton } from "../../components/IconButton.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { PickerWithAdd } from "../../components/PickerWithAdd.tsx";
import { SaveBar, useBack, useChanged, useFormDirty } from "../../components/SaveBar.tsx";
import { TagPicker } from "../../components/TagPicker.tsx";
import { Textarea } from "../../components/Textarea.tsx";
import { ApiError } from "../../lib/api.ts";
import { useClient, useClients } from "../../lib/clients.ts";
import { quoteName, useQuote, useQuotes } from "../../lib/cost.ts";
import { withOwn } from "../../lib/list.ts";
import { useOrder, useOrderStatusLabel, useSaveOrder } from "../../lib/orders.ts";
import { usePreferences } from "../../lib/preferences.ts";
import { projectName, useProjects } from "../../lib/projects.ts";
import { useTagEditor } from "../../lib/tags.ts";
import { NewClientDialog } from "../clients/NewClientDialog.tsx";

/** Create (no `order`, optionally from a `quote`) or edit. */
function OrderForm({ order, quote }: { order?: OrderDetail; quote?: Quote }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const save = useSaveOrder(order?.id);
  const tags = useTagEditor("order", order?.id);
  const statusLabel = useOrderStatusLabel();
  const statuses = usePreferences().data?.values.orderStatuses ?? [];
  // ponytail: first 100 clients and quotes in the pickers, as QuotesTable.
  const clients = withOwn(
    useClients({ pageSize: "100" }).data?.items ?? [],
    useClient(order?.clientId ?? "").data,
  );
  const quotes = withOwn(
    withOwn(useQuotes({ pageSize: "100" }).data?.items ?? [], quote),
    useQuote(order?.quoteId ?? undefined).data,
  );
  const projects = useProjects().data?.items ?? [];
  const [clientId, setClientId] = useState(order?.clientId ?? quote?.clientId ?? "");
  const [quoteId, setQuoteId] = useState(order?.quoteId ?? quote?.id ?? "");
  const [projectIds, setProjectIds] = useState(order?.projectIds ?? quote?.projectIds ?? []);
  const [price, setPrice] = useState(
    order ? String(order.price / 100) : quote ? String(quote.quote.total / 100) : "",
  );
  const [newClient, setNewClient] = useState(false);
  const form = useFormDirty();
  const back = useBack();
  const picked = useChanged([clientId, quoteId, projectIds, price]);
  const code = save.error instanceof ApiError ? save.error.code : undefined;

  // A quote fills what is still empty: its client, its total; and adds its projects.
  const pickQuote = (id: string) => {
    setQuoteId(id);
    const q = quotes.find((x) => x.id === id);
    if (!q) return;
    if (!clientId && q.clientId) setClientId(q.clientId);
    setProjectIds([...new Set([...projectIds, ...q.projectIds])]);
    if (!price) setPrice(String(q.quote.total / 100));
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const number = String(f.get("number") ?? "");
    // mutateAsync, not mutate's onSuccess: the save refetches the row and the edit page remounts
    // this form (key=updatedAt), which drops mutate-level callbacks.
    save
      .mutateAsync({
        number: number ? Number(number) : undefined,
        clientId: clientId || null,
        quoteId: quoteId || null,
        projectIds,
        price: Math.round(Number(price) * 100),
        status: String(f.get("status")),
        notes: String(f.get("notes") ?? ""),
      })
      .then(async (saved) => {
        // The tags wait for the order itself (as PrintFormPage does).
        await tags.persist(saved.id);
        // A new order with a quote (`&new=1`: the order confirmation), or an edited one saved with
        // another status, asks on its page whether to email the client; the keys go off the address there.
        const search =
          !order && saved.quoteId
            ? ({ ask: saved.status, new: "1" } as never)
            : order && saved.status !== order.status
              ? ({ ask: saved.status } as never)
              : ({} as never);
        navigate({ to: "/orders/$id", params: { id: saved.id }, search, ignoreBlocker: true });
      })
      .catch(() => {}); // errors show via save.error
  };

  const statusOptions = [...new Set([...statuses, ...(order ? [order.status] : [])])].map((s) => ({
    value: s,
    label: statusLabel(s),
  }));
  return (
    <>
      <form ref={form.ref} onSubmit={onSubmit} className={formGrid}>
        <FormField
          label={t("orders:form.number")}
          hint={order ? undefined : t("orders:form.numberHint")}
          error={code === "order_number_taken" ? t("orders:form.numberTaken") : undefined}
        >
          {(p) => (
            <input
              {...p}
              name="number"
              type="number"
              min={1}
              step={1}
              className={inputClass}
              defaultValue={order?.number}
            />
          )}
        </FormField>
        <FormField label={t("orders:form.quote")}>
          {(p) => (
            <Combobox
              {...p}
              value={quoteId}
              onChange={pickQuote}
              options={[
                { value: "", label: t("orders:form.noQuote") },
                ...quotes.map((q) => ({ value: q.id, label: quoteName(t, q) })),
              ]}
            />
          )}
        </FormField>
        <FormField label={t("orders:form.client")}>
          {(p) => (
            <PickerWithAdd label={t("orders:form.newClient")} onAdd={() => setNewClient(true)}>
              <Combobox
                {...p}
                value={clientId}
                onChange={setClientId}
                options={[
                  { value: "", label: t("orders:form.noClient") },
                  ...clients.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </PickerWithAdd>
          )}
        </FormField>
        <FormField
          label={t("orders:form.projects")}
          hint={t("orders:form.projectsHint")}
          error={code === "order_project_in_use" ? t("orders:form.projectInUse") : undefined}
        >
          {(p) => (
            <div className="grid gap-2">
              {projectIds.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {projectIds.map((id) => {
                    const pr = projects.find((x) => x.id === id);
                    const name = pr ? projectName(t, pr) : t("projects:hidden");
                    return (
                      <li
                        key={id}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 py-0.5 pr-1 pl-3"
                      >
                        {name}
                        <IconButton
                          label={t("orders:form.removeProject", { name })}
                          onClick={() => setProjectIds(projectIds.filter((x) => x !== id))}
                        >
                          <X className="size-3" aria-hidden />
                        </IconButton>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Combobox
                // Remount after each pick so the box is empty again.
                key={projectIds.join()}
                {...p}
                defaultValue=""
                onChange={(id) => id && setProjectIds([...projectIds, id])}
                options={[
                  { value: "", label: t("orders:form.addProject") },
                  ...projects
                    .filter((x) => !x.archivedAt && !projectIds.includes(x.id))
                    .map((x) => ({ value: x.id, label: projectName(t, x) })),
                ]}
              />
            </div>
          )}
        </FormField>
        <FormField label={t("orders:form.price")}>
          {(p) => (
            <input
              {...p}
              type="number"
              min={0}
              step={0.01}
              required
              className={inputClass}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          )}
        </FormField>
        <FormField label={t("orders:form.status")}>
          {(p) => (
            <Combobox
              {...p}
              name="status"
              defaultValue={order?.status ?? statuses[0]}
              key={statusOptions.length}
              options={statusOptions}
            />
          )}
        </FormField>
        <TagPicker type="order" value={tags.value} onChange={tags.onChange} className={fullRow} />
        <FormField label={t("orders:form.notes")} wide>
          {(p) => <Textarea {...p} name="notes" defaultValue={order?.notes ?? ""} />}
        </FormField>
        {!projectIds.length && (
          <p className={`text-muted ${fullRow}`}>{t("orders:form.needsProject")}</p>
        )}
        {save.isError && code !== "order_number_taken" && code !== "order_project_in_use" && (
          <p role="alert" className={`text-bad ${fullRow}`}>
            {t("orders:form.saveError")}
          </p>
        )}
        <SaveBar
          className={fullRow}
          dirty={form.dirty || picked || tags.dirty}
          busy={save.isPending}
          isNew={!order}
          blocked={!projectIds.length}
          saveLabel={t("orders:form.save")}
          onCancel={back}
        />
      </form>
      {/* Outside the form: the dialog holds a form of its own. */}
      <NewClientDialog
        open={newClient}
        onClose={() => setNewClient(false)}
        onSaved={(c) => setClientId(c.id)}
      />
    </>
  );
}

/** `?quoteId=` starts the order from that quote (the quote page's "Create order"). */
export function OrderCreatePage() {
  const { t } = useTranslation();
  const { quoteId } = useSearch({ strict: false }) as { quoteId?: string };
  const quote = useQuote(quoteId);
  return (
    <>
      <PageHeader title={t("orders:form.addTitle")} backTo={{ to: "/orders" }} />
      {/* Waits for the quote: the form takes its values once, when it mounts. */}
      {(!quoteId || !quote.isPending) && <OrderForm quote={quote.data} />}
    </>
  );
}

export function OrderEditPage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data, isError } = useOrder(id);
  if (isError) return <ItemMissing back="/orders" />;
  if (!data) return null;
  return (
    <>
      <PageHeader
        title={t("orders:form.editTitle")}
        backTo={{ to: "/orders/$id", params: { id } }}
      />
      <OrderForm key={data.updatedAt} order={data} />
    </>
  );
}
