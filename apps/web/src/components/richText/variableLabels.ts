import { DOCUMENT_TYPES, lineVariable } from "@3d-maker-suite/core";
import type { TFunction } from "i18next";

/**
 * The words a variable chip shows (6.5.0 Step 7). i18n keys are written out in full so
 * `pnpm i18n:check` can see them. A variable not listed here shows its name. The email-only
 * ones (app, alert, project, user) came with the email editor (Step 11).
 */
const VARIABLE_LABELS: Record<string, string> = {
  "company.name": "editor:variables.company.name",
  "company.addressLine1": "editor:variables.company.addressLine1",
  "company.addressLine2": "editor:variables.company.addressLine2",
  "company.postalCode": "editor:variables.company.postalCode",
  "company.city": "editor:variables.company.city",
  "company.country": "editor:variables.company.country",
  "company.vat": "editor:variables.company.vat",
  "company.email": "editor:variables.company.email",
  "company.phone": "editor:variables.company.phone",
  "company.website": "editor:variables.company.website",
  "client.name": "editor:variables.client.name",
  "client.addressLine1": "editor:variables.client.addressLine1",
  "client.addressLine2": "editor:variables.client.addressLine2",
  "client.postalCode": "editor:variables.client.postalCode",
  "client.city": "editor:variables.client.city",
  "client.country": "editor:variables.client.country",
  "client.vat": "editor:variables.client.vat",
  "client.email": "editor:variables.client.email",
  "client.phone": "editor:variables.client.phone",
  "quote.number": "editor:variables.quote.number",
  "quote.date": "editor:variables.quote.date",
  "quote.validUntil": "editor:variables.quote.validUntil",
  "quote.total": "editor:variables.quote.total",
  "quote.notes": "editor:variables.quote.notes",
  "quote.clientReference": "editor:variables.quote.clientReference",
  "order.number": "editor:variables.order.number",
  "order.status": "editor:variables.order.status",
  "order.price": "editor:variables.order.price",
  "page.number": "editor:variables.page.number",
  "page.count": "editor:variables.page.count",
  "app.name": "editor:variables.app.name",
  "alert.title": "editor:variables.alert.title",
  "alert.message": "editor:variables.alert.message",
  "alert.severity": "editor:variables.alert.severity",
  "alert.module": "editor:variables.alert.module",
  "alert.link": "editor:variables.alert.link",
  "project.names": "editor:variables.project.names",
  "user.name": "editor:variables.user.name",
};

const GROUP_LABELS: Record<string, string> = {
  company: "editor:groups.company",
  client: "editor:groups.client",
  quote: "editor:groups.quote",
  order: "editor:groups.order",
  page: "editor:groups.page",
  line: "editor:groups.line",
  app: "editor:groups.app",
  alert: "editor:groups.alert",
  project: "editor:groups.project",
  user: "editor:groups.user",
};

/** A line's values in a lines table's text column (6.5.0 Step 9): the words of their columns. */
const LINE_LABELS: Record<string, string> = Object.fromEntries(
  Object.values(DOCUMENT_TYPES).flatMap((d) =>
    d.tables.lines.columns.map((c) => [lineVariable(c.key), c.label]),
  ),
);

export const variableLabel = (t: TFunction, name: string) => {
  const key = VARIABLE_LABELS[name] ?? LINE_LABELS[name];
  return key ? t(key) : name;
};

export const groupLabel = (t: TFunction, group: string) => {
  const key = GROUP_LABELS[group];
  return key ? t(key) : group;
};
