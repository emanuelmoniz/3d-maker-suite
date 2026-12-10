import type {
  DocumentFormat,
  DocumentLayout,
  DocumentPreviewInput,
  DocumentSectionType,
  DocumentTemplateType,
  DocumentZone,
} from "@3d-maker-suite/core";
import type { TFunction } from "i18next";

// i18n keys are written out in full so `pnpm i18n:check` can see them.
export const DOCUMENT_TYPE_LABELS: Record<DocumentTemplateType, string> = {
  quote: "settings:documents.templates.types.quote",
};
export const FORMAT_LABELS: Record<DocumentFormat, string> = {
  A4: "settings:documents.templates.formats.A4",
  LETTER: "settings:documents.templates.formats.LETTER",
};
export const LAYOUT_LABELS: Record<DocumentLayout, string> = {
  euEnvelope: "settings:documents.templates.layouts.euEnvelope",
  usEnvelope: "settings:documents.templates.layouts.usEnvelope",
  blank: "settings:documents.templates.layouts.blank",
};
export const ALIGN = ["left", "center", "right"] as const;
export const ALIGN_LABELS = {
  left: "settings:documents.editor.align.left",
  center: "settings:documents.editor.align.center",
  right: "settings:documents.editor.align.right",
} as const;
export const ZONE_LABELS: Record<DocumentZone, string> = {
  header: "settings:documents.editor.zones.header",
  body: "settings:documents.editor.zones.body",
  footer: "settings:documents.editor.zones.footer",
};
export const SECTION_LABELS: Record<DocumentSectionType, string> = {
  text: "settings:documents.sections.text",
  columns: "settings:documents.sections.columns",
  details: "settings:documents.sections.details",
  image: "settings:documents.sections.image",
  envelopeWindow: "settings:documents.sections.envelopeWindow",
  linesTable: "settings:documents.sections.linesTable",
  totals: "settings:documents.sections.totals",
  spacer: "settings:documents.sections.spacer",
  divider: "settings:documents.sections.divider",
  pageBreak: "settings:documents.sections.pageBreak",
};

/** The made-up client, projects and notes the preview shows, in the UI language. */
export const previewSample = (t: TFunction): DocumentPreviewInput["sample"] => ({
  client: {
    name: t("settings:documents.templates.sample.clientName"),
    addressLine1: t("settings:documents.templates.sample.clientAddressLine1"),
    addressLine2: t("settings:documents.templates.sample.clientAddressLine2"),
    postalCode: t("settings:documents.templates.sample.clientPostalCode"),
    city: t("settings:documents.templates.sample.clientCity"),
    country: t("settings:documents.templates.sample.clientCountry"),
    vat: t("settings:documents.templates.sample.clientVat"),
    email: t("settings:documents.templates.sample.clientEmail"),
    phone: t("settings:documents.templates.sample.clientPhone"),
  },
  projects: [
    t("settings:documents.templates.sample.project1"),
    t("settings:documents.templates.sample.project2"),
  ],
  notes: t("settings:documents.templates.sample.notes"),
});
