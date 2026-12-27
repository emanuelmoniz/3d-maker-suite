import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "../lib/cx.ts";
import { Markdown, type MarkdownResolve } from "./Markdown.tsx";
import { Textarea } from "./Textarea.tsx";

const tab =
  "h-8 rounded-md border border-border px-3 aria-pressed:bg-surface-2 aria-pressed:font-medium";

/**
 * The write and preview panes of a markdown text (shared by the project's description editor and
 * the listing's description): side by side from lg up, tabs below that. The text is controlled.
 */
export function MarkdownEditor({
  value,
  onChange,
  resolve,
  label,
  plain,
  disabled,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Links and images of the text, as `Markdown` takes them. */
  resolve?: MarkdownResolve;
  /** The text's name: the editor's label and the preview's heading. */
  label: string;
  /** Not markdown (a `.txt`): the preview shows the text as typed. */
  plain?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const { t } = useTranslation();
  const editorId = useId();
  const [view, setView] = useState<"write" | "preview">("write");
  return (
    <div className="grid gap-1">
      {/* Side by side from lg up; tabs below that. */}
      <div className="flex gap-1 lg:hidden">
        {/* design-ok: a tab-like toggle between the editor and the preview */}
        <button
          type="button"
          className={tab}
          aria-pressed={view === "write"}
          onClick={() => setView("write")}
        >
          {t("projects:form.descriptionWrite")}
        </button>
        {/* design-ok: a tab-like toggle between the editor and the preview */}
        <button
          type="button"
          className={tab}
          aria-pressed={view === "preview"}
          onClick={() => setView("preview")}
        >
          {t("projects:form.descriptionPreview")}
        </button>
      </div>
      <div className="grid gap-x-3 lg:grid-cols-2">
        <label htmlFor={editorId} className="hidden font-medium lg:block">
          {label}
        </label>
        <h3 className="hidden font-medium lg:block">{t("projects:form.descriptionPreview")}</h3>
        <Textarea
          id={editorId}
          size="editor"
          aria-label={label}
          disabled={disabled}
          className={cx("mt-1 resize-y font-mono", view === "preview" && "hidden lg:block")}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
        <div className={cx("relative mt-1 min-h-96", view === "write" && "hidden lg:block")}>
          <section
            aria-label={t("projects:form.descriptionPreview")}
            className="h-96 overflow-auto rounded-md border border-border p-3 lg:absolute lg:inset-0 lg:h-auto"
          >
            {!value.trim() ? (
              <p className="text-muted">{t("projects:form.descriptionEmpty")}</p>
            ) : plain ? (
              <p className="whitespace-pre-line">{value}</p>
            ) : (
              <Markdown resolve={resolve}>{value}</Markdown>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
