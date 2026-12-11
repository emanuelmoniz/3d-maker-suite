import type { EmailImageResolver } from "@3d-maker-suite/core";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useBrandingUrl } from "./branding.ts";
import { templateImageUrl } from "./templateImages.ts";

/** An SVG without a size of its own shows at this one. */
const FALLBACK = { width: 200, height: 80 };

async function load(url: string) {
  const res = await fetch(url, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`image ${res.status}`);
  const blob = await res.blob();
  const src = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  const size = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve(
        img.naturalWidth && img.naturalHeight
          ? { width: img.naturalWidth, height: img.naturalHeight }
          : FALLBACK,
      );
    img.onerror = () => resolve(FALLBACK);
    img.src = src;
  });
  return { src, ...size };
}

/**
 * The images an email preview shows (6.5.0 Step 11): the company logo and, since Step 10, the
 * uploaded images in `sources` (those the content names, `uploadedImagesIn`), as data URLs fetched
 * here with the page's session, so the preview's sandboxed frame needs none. The sent email names
 * them by `cid:` instead (the server's `loadEmailImages`). An uploaded image has no alternative
 * text of its own: it is decoration, as in the sent email.
 */
export function useEmailImages(alt: string, sources: readonly string[] = []): EmailImageResolver {
  const url = useBrandingUrl("company-logo");
  const logo = useQuery({
    queryKey: ["branding", "email-logo", url],
    queryFn: () => load(url as string),
    enabled: !!url,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const uploads = useQueries({
    queries: sources.map((source) => ({
      queryKey: ["template-images", source],
      queryFn: () => load(templateImageUrl(source) as string),
      enabled: !!templateImageUrl(source),
      staleTime: Number.POSITIVE_INFINITY,
    })),
  });
  return (source) => {
    if (source === "companyLogo") return url && logo.data ? { ...logo.data, alt } : null;
    const data = uploads[sources.indexOf(source)]?.data;
    return data ? { ...data, alt: "" } : null;
  };
}
