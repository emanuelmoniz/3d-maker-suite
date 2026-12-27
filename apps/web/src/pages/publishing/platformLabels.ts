import type { PublicationStatus } from "@3d-maker-suite/core";
import type { BadgeTone } from "../../components/Badge.tsx";

// Literal keys so `pnpm i18n:check` sees them. A platform the labels don't name shows its own id.
export const PLATFORM_LABELS: Record<string, string> = {
  makerworld: "publishing:platforms.makerworld",
};

// The site a platform's form lives on, opened in a new tab. A platform the map doesn't name
// gets no Open button.
export const PLATFORM_SITES: Record<string, string> = {
  makerworld: "https://makerworld.com",
};

// Literal keys so `pnpm i18n:check` sees them. A platform option the labels don't name shows its own id.
export const OPTION_LABELS: Record<string, string> = {
  exclusive: "publishing:form.option.exclusive",
  aiModel: "publishing:form.option.aiModel",
};

// Literal keys so `pnpm i18n:check` sees them. A check the labels don't name shows its own id.
export const CHECK_LABELS: Record<string, string> = {
  titleFilled: "publishing:makerworld.checks.titleFilled",
  categoryFilled: "publishing:makerworld.checks.categoryFilled",
  licenceFilled: "publishing:makerworld.checks.licenceFilled",
  visibilityFilled: "publishing:makerworld.checks.visibilityFilled",
  descriptionFilled: "publishing:makerworld.checks.descriptionFilled",
  titleLength: "publishing:makerworld.checks.titleLength",
  tagLength: "publishing:makerworld.checks.tagLength",
  tagCount: "publishing:makerworld.checks.tagCount",
  modelFileType: "publishing:makerworld.checks.modelFileType",
  coverCount: "publishing:makerworld.checks.coverCount",
  photoCount: "publishing:makerworld.checks.photoCount",
  coverMatches: "publishing:makerworld.checks.coverMatches",
  photosReal: "publishing:makerworld.checks.photosReal",
  photosComplete: "publishing:makerworld.checks.photosComplete",
  profileFileType: "publishing:makerworld.checks.profileFileType",
  profilePhotoCount: "publishing:makerworld.checks.profilePhotoCount",
  profileTitleFilled: "publishing:makerworld.checks.profileTitleFilled",
  profileTitleWords: "publishing:makerworld.checks.profileTitleWords",
  profileColors: "publishing:makerworld.checks.profileColors",
  sourceLinkFilled: "publishing:makerworld.checks.sourceLinkFilled",
  remixLicence: "publishing:makerworld.checks.remixLicence",
  aiLabelled: "publishing:makerworld.checks.aiLabelled",
  exclusiveRules: "publishing:makerworld.checks.exclusiveRules",
  tagsFilled: "publishing:makerworld.checks.tagsFilled",
  printed: "publishing:makerworld.checks.printed",
  fileOrigin: "publishing:makerworld.checks.fileOrigin",
  coverRatio: "publishing:makerworld.checks.coverRatio",
  cloudSlice: "publishing:makerworld.checks.cloudSlice",
  extras: "publishing:makerworld.checks.extras",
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
