import type { EmailsImportResult } from "@3d-maker-suite/core";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { HintIcon } from "../../components/HintIcon.tsx";
import { ApiError } from "../../lib/api.ts";
import { textLink } from "../../lib/cx.ts";
import { useImportEmails } from "../../lib/emails.ts";

/** The import's refusals, as the dialog says them; anything else is the generic failure. */
const ERRORS: Record<string, string> = {
  invalid_file: "import:files.emails.invalid",
  zip_too_large: "import:files.emails.tooLarge",
  file_too_large: "import:files.emails.tooLarge",
};
const errorKey = (e: unknown) =>
  ERRORS[e instanceof ApiError ? (e.code ?? "") : ""] ?? "import:files.emails.failed";

/**
 * The Import tab's emails flow (6.7.0 Step 5c): the `.zip` a kind exports is uploaded as it
 * arrives, and the emails that aren't here are added — nothing is sent. Nothing is saved until
 * the confirm, and a backup is taken first.
 */
export function EmailsImport({ picker }: { picker?: ReactNode }) {
  const { t } = useTranslation();
  const [progress, setProgress] = useState(0);
  const importFile = useImportEmails(setProgress);
  const [picked, setPicked] = useState<File | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<EmailsImportResult | null>(null);

  const choose = (file: File) => {
    setDone(null);
    setPicked(file);
    setConfirming(true);
  };

  return (
    <>
      <div className="grid gap-4 rounded-lg border border-border bg-surface p-4">
        <div className="grid gap-2">
          <h3 className="font-medium">{t("import:import.step1")}</h3>
          <div className="flex flex-wrap items-end gap-3">{picker}</div>
        </div>
        <div className="grid gap-2 border-t border-border pt-4">
          <h3 className="font-medium">{t("import:import.step2")}</h3>
          <div className="flex items-center gap-1.5">
            <label className="inline-flex h-9 w-fit cursor-pointer items-center whitespace-nowrap rounded-md bg-accent px-3 font-medium text-accent-fg hover:opacity-90 focus-within:outline-2">
              {t("import:upload.choose")}
              <input
                type="file"
                accept=".zip"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) choose(file);
                  e.target.value = "";
                }}
              />
            </label>
            <HintIcon text={t("import:files.emails.uploadHint")} />
          </div>
        </div>
      </div>

      {done && (
        <p role="status" className="font-medium text-ok">
          {t("import:files.emails.done", {
            added: t("import:files.emails.added", { count: done.added }),
            skipped: t("import:files.emails.skipped", { count: done.skipped }),
          })}{" "}
          <Link to="/settings/emails" className={textLink}>
            {t("import:files.emails.view")}
          </Link>
        </p>
      )}

      <ConfirmDialog
        open={confirming}
        title={t("import:files.emails.confirmTitle")}
        confirmLabel={t("import:files.emails.confirm")}
        description={
          importFile.isError
            ? t(errorKey(importFile.error))
            : picked
              ? t("import:files.emails.confirmBody", { name: picked.name })
              : ""
        }
        busy={importFile.isPending}
        onCancel={() => {
          setConfirming(false);
          importFile.reset();
        }}
        onConfirm={() => {
          if (!picked) return;
          setProgress(0);
          importFile.mutate(picked, {
            onSuccess: (result) => {
              setConfirming(false);
              setDone(result);
              setPicked(null);
            },
          });
        }}
      >
        {importFile.isPending && picked && (
          <progress
            className="h-2 w-full accent-accent"
            aria-label={t("projects:files.uploading", { name: picked.name })}
            value={progress}
            max={1}
          />
        )}
      </ConfirmDialog>
    </>
  );
}
