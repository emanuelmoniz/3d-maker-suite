import type { EmailSectionType, EmailTemplateType } from "@3d-maker-suite/core";

// i18n keys are written out in full so `pnpm i18n:check` can see them.
export const EMAIL_TYPE_LABELS: Record<EmailTemplateType, string> = {
  alert: "emails:types.alert",
  test: "emails:types.test",
  quote: "emails:types.quote",
  order_accepted: "emails:types.order_accepted",
  order_in_progress: "emails:types.order_in_progress",
  order_done: "emails:types.order_done",
  order_canceled: "emails:types.order_canceled",
  order: "emails:types.order",
};

/** An email's sections: the documents' words, and the button (6.5.0 Step 11). */
export const EMAIL_SECTION_LABELS: Record<EmailSectionType, string> = {
  text: "settings:documents.sections.text",
  columns: "settings:documents.sections.columns",
  image: "settings:documents.sections.image",
  button: "emails:sections.button",
  divider: "settings:documents.sections.divider",
  spacer: "settings:documents.sections.spacer",
};

export const RECIPIENT_LISTS = ["to", "cc", "bcc"] as const;
export type RecipientList = (typeof RECIPIENT_LISTS)[number];
export const LIST_LABELS: Record<RecipientList, string> = {
  to: "emails:recipients.to",
  cc: "emails:recipients.cc",
  bcc: "emails:recipients.bcc",
};
