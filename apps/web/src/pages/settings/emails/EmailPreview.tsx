import { Monitor, Smartphone } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { inputClass } from "../../../components/FormField.tsx";
import { HintIcon } from "../../../components/HintIcon.tsx";
import { cx } from "../../../lib/cx.ts";

/**
 * An email as it will be sent (6.5.0 Step 11): its subject, its HTML in a sandboxed frame (no
 * scripts, no forms, a page of its own that can't reach the app) at a desktop's or a phone's width,
 * so the phone's layout really shows, and with `text` its plain-text part.
 */
const WIDTHS = { desktop: 760, phone: 375 } as const;
type Width = keyof typeof WIDTHS;

export function EmailPreview({
  label,
  subject,
  html,
  text,
  unknown = [],
  note,
  className,
}: {
  /** The frame's name for screen readers: "Preview of Alert". */
  label: string;
  subject: string;
  html: string;
  /** The plain-text part, shown under the frame when given. */
  text?: string;
  /** Variables the email uses that its type doesn't have. */
  unknown?: readonly string[];
  /** Why the preview may not be what is saved (an invalid draft). */
  note?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const [width, setWidth] = useState<Width>("desktop");
  const textId = useId();
  const tab =
    "flex h-8 items-center gap-1.5 rounded-md border border-border px-3 aria-pressed:bg-surface-2 aria-pressed:font-medium";
  return (
    <section aria-label={label} className={cx("grid min-w-0 content-start gap-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{t("emails:preview")}</h2>
        <div className="flex gap-1">
          {(["desktop", "phone"] as const).map((w) => (
            /* design-ok: a tab-like toggle between the desktop and phone widths */
            <button
              key={w}
              type="button"
              className={tab}
              aria-pressed={width === w}
              onClick={() => setWidth(w)}
            >
              {w === "desktop" ? (
                <Monitor className="size-4" aria-hidden />
              ) : (
                <Smartphone className="size-4" aria-hidden />
              )}
              {t(w === "desktop" ? "emails:editor.desktop" : "emails:editor.phone")}
            </button>
          ))}
        </div>
      </div>
      {note && (
        <p role="status" className="text-warn">
          {note}
        </p>
      )}
      {unknown.length > 0 && (
        <p role="status" className="text-warn">
          {t("emails:unknown", { count: unknown.length, names: unknown.join(", ") })}
        </p>
      )}
      <p className="wrap-anywhere">
        <span className="text-muted">{t("emails:subject")}: </span>
        <span className="font-semibold">{subject}</span>
      </p>
      <div className="overflow-x-auto rounded-md border border-border bg-surface-2 p-2">
        <iframe
          // A new frame for each version: a frame whose `srcdoc` changes adds an entry to the
          // browser's history at each change, so Back would step through old previews first.
          key={html}
          // No scripts, no forms, no reaching the app: the email's own HTML is all that shows.
          sandbox=""
          srcDoc={html}
          title={label}
          data-width={width}
          className="mx-auto block h-144 max-w-full rounded-md border-0 bg-white"
          style={{ width: WIDTHS[width] }}
        />
      </div>
      {text !== undefined && (
        <div className="grid gap-1">
          <label htmlFor={textId} className="inline-flex items-center gap-1.5 font-medium">
            {t("emails:editor.plainText")}
            <HintIcon text={t("emails:editor.plainTextHint")} />
          </label>
          <textarea
            id={textId}
            readOnly
            className={cx(inputClass, "h-40 resize-y py-2 font-mono text-sm")}
            value={text}
          />
        </div>
      )}
    </section>
  );
}
