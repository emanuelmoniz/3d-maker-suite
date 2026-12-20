import { addressVars, companyVars } from "@3d-maker-suite/core";
import { useTranslation } from "react-i18next";
import { formatCurrency, formatDate } from "../../../lib/format.ts";
import { usePreferences } from "../../../lib/preferences.ts";

/** Sample values for the preview: the real company and app name, made-up alert and quote. */
export function useSampleVars(): Record<string, string> {
  const { t } = useTranslation();
  const p = usePreferences().data?.values;
  if (!p) return {};
  return {
    ...companyVars(p, t("common:appName")),
    "alert.title": t("emails:sample.alertTitle"),
    "alert.message": t("emails:sample.alertMessage"),
    "alert.severity": t("emails:sample.alertSeverity"),
    "alert.module": t("emails:sample.alertModule"),
    "alert.link": `${window.location.origin}/alerts`,
    "quote.number": `${new Date().getFullYear()}/042`,
    "quote.total": formatCurrency(123.45, p.currency),
    "quote.validUntil": formatDate(Date.now() + p.quoteValidityDays * 86_400_000),
    "quote.clientReference": t("emails:sample.clientReference"),
    "order.number": "007",
    "order.status": t("emails:sample.orderStatus"),
    "order.price": formatCurrency(123.45, p.currency),
    "client.name": t("emails:sample.clientName"),
    // The document templates' sample client (6.4.0 Step 23 added these to quote emails).
    "client.email": t("settings:documents.templates.sample.clientEmail"),
    ...addressVars("client", {
      addressLine1: t("settings:documents.templates.sample.clientAddressLine1"),
      addressLine2: t("settings:documents.templates.sample.clientAddressLine2"),
      postalCode: t("settings:documents.templates.sample.clientPostalCode"),
      city: t("settings:documents.templates.sample.clientCity"),
      country: t("settings:documents.templates.sample.clientCountry"),
    }),
    "project.names": t("emails:sample.projectNames"),
    "user.name": t("emails:sample.userName"),
  };
}
