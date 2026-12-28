import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AddDialog } from "./AddDialog.tsx";
import { Button } from "./Button.tsx";

/** An AddDialog holding a small form: fields, error, then Save and Cancel like a page form. */
export function FormDialog({
  open,
  title,
  hint,
  error,
  busy,
  submitLabel,
  submitDisabled,
  wide,
  before,
  onSubmit,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  /** Explains the dialog's title: (i) icon next to it. */
  hint?: string;
  error?: string;
  busy?: boolean;
  /** Default: Save. */
  submitLabel?: string;
  /** While what is filled in can't be sent; say why in the form. */
  submitDisabled?: boolean;
  /** Room for an editor beside its preview. */
  wide?: boolean;
  /** Content above the form: its own forms can't sit inside this one's. */
  before?: ReactNode;
  onSubmit: (f: FormData) => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <AddDialog open={open} title={title} hint={hint} wide={wide} onClose={onCancel}>
      {before && <div className="mb-4">{before}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(new FormData(e.currentTarget));
        }}
        className="grid gap-4"
      >
        {children}
        {error && (
          <p role="alert" className="text-bad">
            {error}
          </p>
        )}
        {/* Always in reach on a form longer than the dialog. */}
        <div className="sticky -bottom-5 -mb-5 flex gap-2 bg-surface pt-1 pb-5">
          <Button type="submit" variant="primary" busy={busy} disabled={submitDisabled}>
            {submitLabel ?? t("common:actions.save")}
          </Button>
          <Button onClick={onCancel}>{t("common:actions.cancel")}</Button>
        </div>
      </form>
    </AddDialog>
  );
}
