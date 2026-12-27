import type { PublicationStatus } from "@3d-maker-suite/core";
import type { BadgeTone } from "../../components/Badge.tsx";

// Literal keys so `pnpm i18n:check` sees them. A platform the labels don't name shows its own id.
export const PLATFORM_LABELS: Record<string, string> = {
  makerworld: "publishing:platforms.makerworld",
};

// Literal keys so `pnpm i18n:check` sees them. A platform option the labels don't name shows its own id.
export const OPTION_LABELS: Record<string, string> = {
  exclusive: "publishing:form.option.exclusive",
  aiModel: "publishing:form.option.aiModel",
};

export const STATUS_LABELS: Record<PublicationStatus, string> = {
  preparing: "publishing:status.preparing",
  ready: "publishing:status.ready",
  published: "publishing:status.published",
  changed: "publishing:status.changed",
};

/** The status's badge tone: preparing is neutral, ready is ok, published is accent, changed is warn. */
export const STATUS_TONES: Record<PublicationStatus, BadgeTone> = {
  preparing: "neutral",
  ready: "ok",
  published: "accent",
  changed: "warn",
};
