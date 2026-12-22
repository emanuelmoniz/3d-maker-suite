import { shownAccent } from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { api } from "./api.ts";
import { usePreferences } from "./preferences.ts";
import { useTheme } from "./theme.ts";

export type BrandingKind = "logo" | "favicon" | "company-logo";
type Branding = Record<BrandingKind, number | null>;

const useBranding = () =>
  useQuery({ queryKey: ["branding"], queryFn: () => api<Branding>("GET", "/api/branding") });

/** URL of the custom image (cache-busted by its version), or undefined when none is set. */
export const useBrandingUrl = (kind: BrandingKind) => {
  const v = useBranding().data?.[kind];
  return v == null ? undefined : `/api/branding/${kind}?v=${v}`;
};

export type PublicBranding = { appName: string; showName: boolean; logo: number | null };

/** Readable without a session: the sign-in page. Errors and loading both fall back to the defaults. */
export const usePublicBranding = () =>
  useQuery({
    queryKey: ["branding", "public"],
    queryFn: () => api<PublicBranding>("GET", "/api/branding/public"),
    retry: false,
  });

/**
 * Which mark the app shows, one rule for the sidebar, the sign-in card and the connector page
 * (which has its own copy in `apps/connector/src/status.ts`, keep them in step):
 * an uploaded logo always shows, with the name or alone; without one, icon + name, or the
 * horizontal logo when the name is hidden.
 */
export function brandMark({ logo, showName }: { logo: unknown; showName: boolean }) {
  if (logo) return showName ? "logo+name" : "logo";
  return showName ? "icon+name" : "wordmark";
}

/** Custom name, falling back to the translated default. */
export function useAppName() {
  const { t } = useTranslation();
  return usePreferences().data?.values.appName || t("common:appName");
}

export function useSaveBranding(kind: BrandingKind) {
  const qc = useQueryClient();
  const done = (data?: Branding) => {
    qc.setQueryData(["branding"], data ?? undefined);
    void qc.invalidateQueries({ queryKey: ["branding", "public"] });
  };
  return {
    upload: useMutation({
      mutationFn: (file: File) => api<Branding>("PUT", `/api/branding/${kind}`, file),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: () => api("DELETE", `/api/branding/${kind}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: ["branding"] }),
    }),
  };
}

/** The color painted into `public/icon.svg`. */
export const ICON_COLOR = "#4ba09d";

/** `icon.svg` with its color swapped, as a `data:` URL (a favicon can't take a CSS mask). */
export function tintedIcon(svg: string, color: string): string {
  return `data:image/svg+xml,${encodeURIComponent(
    svg.replaceAll(ICON_COLOR, color).replaceAll(ICON_COLOR.toUpperCase(), color),
  )}`;
}

/** The app's own icon in the accent the app shows; `/icon.svg` until it loads, or if the fetch fails. */
export function useAccentIcon(): string {
  const { accent, shown } = useTheme();
  const svg = useQuery({
    queryKey: ["brand-icon"],
    queryFn: () =>
      fetch("/icon.svg").then((r) =>
        r.ok ? r.text() : Promise.reject(new Error(String(r.status))),
      ),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  }).data;
  return svg ? tintedIcon(svg, shownAccent(accent, shown)) : "/icon.svg";
}

/** Keeps the tab's icon in sync with `href`. */
export function useFavicon(href: string) {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) return;
    link.removeAttribute("type");
    link.href = href;
  }, [href]);
}

/** Keeps the tab title and favicon in sync with the saved branding. */
export function useApplyBranding() {
  const name = useAppName();
  const favicon = useBrandingUrl("favicon");
  const accentIcon = useAccentIcon();
  useEffect(() => {
    document.title = name;
  }, [name]);
  useFavicon(favicon ?? accentIcon);
}
