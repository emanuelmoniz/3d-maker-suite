import { Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/Button.tsx";
import {
  TEMPLATE_IMAGE_ACCEPT,
  useImageUrl,
  useUploadTemplateImage,
} from "../../../lib/templateImages.ts";

/** A file picker that looks like a button, as the branding uploads do. */
const uploadButton =
  "inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-border bg-surface px-3 font-medium hover:bg-surface-2 focus-within:outline-2";

/**
 * Which picture an image shows (6.5.0 Step 10): the company logo, or one uploaded here (PNG, JPEG
 * or SVG, the logo's rules). The upload is stored at once; the template names it from then on.
 */
export function ImageSourceField({
  value,
  hint,
  onChange,
}: {
  value: string;
  /** Where the logo comes from, or what the picture is for. */
  hint: string;
  onChange: (source: string) => void;
}) {
  const { t } = useTranslation();
  const url = useImageUrl(value);
  const upload = useUploadTemplateImage();
  const logo = value === "companyLogo";
  return (
    <fieldset className="grid gap-1.5 sm:col-span-2">
      <legend className="mb-1.5 font-medium">{t("settings:documents.editor.image.source")}</legend>
      <div className="flex flex-wrap items-center gap-3">
        {url ? (
          <img
            src={url}
            alt={t(
              logo
                ? "settings:documents.editor.page.logoAlt"
                : "settings:documents.editor.image.uploadedAlt",
            )}
            className="h-12 max-w-40 rounded-sm border border-border bg-white object-contain p-1"
          />
        ) : (
          <span className="text-muted">{t("settings:documents.editor.page.noLogo")}</span>
        )}
        <label className={uploadButton}>
          <Upload className="size-4" aria-hidden />
          {t("settings:documents.editor.image.upload")}
          <input
            type="file"
            accept={TEMPLATE_IMAGE_ACCEPT}
            className="sr-only"
            disabled={upload.isPending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload.mutate(file, { onSuccess: onChange });
            }}
          />
        </label>
        {!logo && (
          <Button variant="ghost" onClick={() => onChange("companyLogo")}>
            {t("settings:documents.editor.image.useLogo")}
          </Button>
        )}
      </div>
      {upload.isError && (
        <p role="alert" className="text-bad">
          {t("settings:documents.editor.image.uploadError")}
        </p>
      )}
      <p className="text-muted">{hint}</p>
    </fieldset>
  );
}
