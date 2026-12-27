import { addressLines, type Discount, QUOTE_TARGETS } from "@3d-maker-suite/core";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArchiveActions, ArchivedBadge } from "../../components/ArchiveActions.tsx";
import { DISCOUNT_LABELS } from "../../components/DiscountFields.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { Write } from "../../components/Write.tsx";
import { useClient } from "../../lib/clients.ts";
import { useMoney } from "../../lib/cost.ts";
import { formatPercent } from "../../lib/format.ts";
import { Info, linkButton } from "../filament/SpoolDetailPage.tsx";
import { OrdersTable } from "../orders/OrdersTable.tsx";
import { QuotesTable } from "../quotes/QuotesTable.tsx";

export function ClientDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const money = useMoney();
  const { id } = useParams({ strict: false }) as { id: string };
  const { data: client, isError } = useClient(id);
  if (isError) return <ItemMissing back="/clients" />;
  if (!client) return null;
  const none = t("clients:detail.none");
  const discount = (d: Discount | undefined) =>
    !d?.on ? none : d.type === "percent" ? formatPercent(d.value) : money(d.value);
  return (
    <>
      <PageHeader
        title={client.name}
        backTo={{ to: "/clients" }}
        description={client.archivedAt && <ArchivedBadge />}
        actions={
          <Write can="costs">
            <Link to="/clients/$id/edit" params={{ id }} className={linkButton}>
              {t("clients:detail.edit")}
            </Link>
            <ArchiveActions
              path={`/api/clients/${id}`}
              name={client.name}
              archived={client.archivedAt !== null}
              onDeleted={() => navigate({ to: "/clients" })}
            />
          </Write>
        }
      />
      {/* The container gives the cards their space; none of them brings an outer margin. */}
      <div className="grid grid-cols-1 gap-6">
        <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <h2 className="mb-3 text-base font-semibold">{t("clients:detail.title")}</h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Info label={t("clients:form.mobile")}>{client.mobile}</Info>
            <Info label={t("clients:form.vat")}>{client.vat ?? none}</Info>
            <Info label={t("clients:form.email")}>{client.email ?? none}</Info>
            <Info label={t("clients:form.address")}>
              <span className="whitespace-pre-line">{addressLines(client).join("\n") || none}</span>
            </Info>
            {QUOTE_TARGETS.map((target) => (
              <Info key={target} label={t(DISCOUNT_LABELS[target])}>
                {discount(client.discounts?.[target])}
              </Info>
            ))}
            <Info label={t("clients:form.notes")}>
              <span className="whitespace-pre-line">{client.notes ?? none}</span>
            </Info>
          </dl>
        </section>
        <QuotesTable fixed={{ clientId: id }} title={t("costs:saved.title")} />
        <OrdersTable fixed={{ clientId: id }} title={t("orders:list.table")} />
      </div>
    </>
  );
}
