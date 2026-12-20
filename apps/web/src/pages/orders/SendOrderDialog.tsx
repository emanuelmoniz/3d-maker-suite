import type { Order } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { AddDialog } from "../../components/AddDialog.tsx";
import { SendEmailDialog } from "../../components/SendEmailDialog.tsx";
import { useOrderSendInfo, useOrderStatusLabel, useSendOrderEmail } from "../../lib/orders.ts";

/**
 * The window for one status's email (6.6.0 Step 28c): the quote's window with the order's values.
 * The status's name replaces the `order.status` variable before the texts are filled, so a template
 * that names the status shows its translated name, and sending changes nothing on the order.
 */
export function SendOrderDialog({
  order,
  status,
  onClose,
}: {
  order: Order;
  status: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const statusLabel = useOrderStatusLabel();
  const label = statusLabel(status);
  const info = useOrderSendInfo(order.id, status);
  const send = useSendOrderEmail();
  if (info.data)
    return (
      <SendEmailDialog
        title={t("orders:emails.windowTitle", { status: label })}
        info={{ ...info.data, vars: { ...info.data.vars, "order.status": label } }}
        send={{
          mutate: (values, options) => send.mutate({ ...values, id: order.id, status }, options),
          isPending: send.isPending,
          error: send.error,
        }}
        texts={{
          noValue: (names) => t("orders:emails.noValue", { names }),
          noSmtp: t("orders:emails.noSmtp"),
        }}
        onClose={onClose}
      />
    );
  return (
    <AddDialog open title={t("orders:emails.windowTitle", { status: label })} onClose={onClose}>
      <p
        role={info.isError ? "alert" : "status"}
        className={info.isError ? "text-bad" : "text-muted"}
      >
        {t(info.isError ? "costs:send.loadError" : "costs:send.loading")}
      </p>
    </AddDialog>
  );
}
