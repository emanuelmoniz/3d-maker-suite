import { UPLOADED_IMAGE } from "@3d-maker-suite/core";
import { useMutation } from "@tanstack/react-query";
import { api } from "./api.ts";
import { useBrandingUrl } from "./branding.ts";

/**
 * Images for document and email templates (6.5.0 Step 10): the company logo, or one uploaded here.
 * An upload is stored at once and named by the source the server answers (`image:<name>`); the
 * template names it, and saving the template keeps it.
 */

/** The types pdfkit draws, like the company logo's (ADR-0025). */
export const TEMPLATE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/svg+xml"] as const;
export const TEMPLATE_IMAGE_ACCEPT = TEMPLATE_IMAGE_TYPES.join(",");

/** Where the browser loads an uploaded image; null for any other source. */
export const templateImageUrl = (source: string) =>
  UPLOADED_IMAGE.test(source) ? `/api/template-images/${source.slice("image:".length)}` : null;

/** Where an image of a template is shown from: the logo's address, an upload's, or none yet. */
export function useImageUrl(source: string): string | null {
  const logo = useBrandingUrl("company-logo");
  return source === "companyLogo" ? (logo ?? null) : templateImageUrl(source);
}

/** Uploads a picture; resolves to its source. A type the documents can't draw is refused here. */
export function useUploadTemplateImage() {
  return useMutation({
    mutationFn: async (file: File) => {
      if (!(TEMPLATE_IMAGE_TYPES as readonly string[]).includes(file.type))
        throw new Error("unsupported image type");
      return (await api<{ source: string }>("POST", "/api/template-images", file)).source;
    },
  });
}
