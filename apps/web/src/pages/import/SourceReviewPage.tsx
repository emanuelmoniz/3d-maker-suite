import type { ImportResult, ReviewedType } from "@3d-maker-suite/core";
import { Link, useParams, useSearch } from "@tanstack/react-router";
import { Layers } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { EmptyState } from "../../components/EmptyState.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { useCan } from "../../lib/auth.ts";
import { textLink } from "../../lib/cx.ts";
import { useSourcePreview } from "../../lib/import.ts";
import { GoneRows } from "./GoneRows.tsx";
import { ReviewTable } from "./ReviewTable.tsx";
import { ZIP_TYPES } from "./SlicerZipPage.tsx";

// i18n keys are written out in full so `pnpm i18n:check` can see them.
export const TITLE: Record<ReviewedType, string> = {
  printers: "integrations:capabilities.printers",
  spools: "integrations:capabilities.spools",
  prints: "integrations:capabilities.prints",
  brands: "integrations:capabilities.brands",
  printerModels: "integrations:capabilities.printerModels",
  machinePresets: "integrations:capabilities.machinePresets",
  processPresets: "integrations:capabilities.processPresets",
  filamentBrands: "integrations:capabilities.filamentBrands",
  filamentMaterials: "integrations:capabilities.filamentMaterials",
  filamentPresets: "integrations:capabilities.filamentPresets",
  filamentNames: "integrations:capabilities.filamentNames",
  filamentColors: "integrations:capabilities.filamentColors",
  userMachinePresets: "integrations:capabilities.userMachinePresets",
  userProcessPresets: "integrations:capabilities.userProcessPresets",
  userFilamentPresets: "integrations:capabilities.userFilamentPresets",
};

/** The review of what one integration, or one uploaded slicer zip, offers for one type. */
export function SourceReviewPage() {
  const { t } = useTranslation();
  const { source, id, type } = useParams({ strict: false }) as {
    source: "integration" | "zip";
    id: string;
    type: ReviewedType;
  };
  // Prints: the range picked on the Integrations page (none = since the last sync). `waiting`:
  // opened for the rows a sync left, so only those; without it, everything the source has.
  const range = useSearch({ strict: false }) as { from?: string; to?: string; waiting?: string };
  const zip = source === "zip";
  const [done, setDone] = useState<ImportResult | null>(null);
  const preview = useSourcePreview(source, id, type, range);
  const manage = useCan("integrations.manage");
  const back = manage ? "/settings/integrations" : "/catalog/settings/sources";

  return (
    <>
      <PageHeader
        title={t(
          (zip && (ZIP_TYPES as Partial<Record<ReviewedType, string>>)[type]) || TITLE[type],
        )}
        hint={t("import:source.description")}
        // A zip goes back to the zip, where its other types wait; a slicer's sync to where it is
        // set up: Integrations for integrations.manage, else Catalog → Sources (6.3.0 Step 8g).
        backTo={zip ? { to: "/import/slicer-zip/$id", params: { id } } : { to: back }}
      />
      <div className="grid gap-4">
        {preview.isError && (
          <p role="alert" className="text-bad">
            {t(zip ? "import:zip.expired" : "import:source.error")}{" "}
            <Link to={zip ? "/import/slicer-zip" : back} className={textLink}>
              {t(
                zip
                  ? "import:zip.again"
                  : manage
                    ? "import:source.openIntegrations"
                    : "import:source.openSources",
              )}
            </Link>
          </p>
        )}
        {preview.data?.dir && (
          <p className="text-muted">{t("import:source.reading", { dir: preview.data.dir })}</p>
        )}
        {preview.isFetching && <p role="status">{t("import:source.loading")}</p>}
        {done && (
          <p role="status" className="font-medium text-ok">
            {t("import:done.summary", { created: done.created, updated: done.updated })}
          </p>
        )}
        {preview.data?.gone && (
          <GoneRows
            id={id}
            type={type}
            preview={{ ...preview.data, gone: preview.data.gone }}
            onKept={preview.data.rows.length ? undefined : setDone}
          />
        )}
        {preview.data &&
          (preview.data.rows.length ? (
            // Applying reads the source again: what is left comes back as a fresh review.
            <ReviewTable
              key={preview.data.uploadId}
              entity={preview.data.entity}
              preview={preview.data}
              onCancel={() => history.back()}
              onDone={setDone}
            />
          ) : (
            !preview.data.gone && (
              <EmptyState
                icon={Layers}
                title={t("import:source.emptyTitle")}
                description={t("import:source.emptyBody")}
              />
            )
          ))}
      </div>
    </>
  );
}
