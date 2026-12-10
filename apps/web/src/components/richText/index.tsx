import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { loadNamespace } from "../../i18n.ts";
import type { RichTextEditorProps } from "./RichTextEditor.tsx";

/**
 * The only way in to the rich-text editor (6.5.0 Step 7): Tiptap and the editor's words load
 * when it is first shown, not with the app.
 */

const RichTextEditor = lazy(async () => {
  const [module] = await Promise.all([import("./RichTextEditor.tsx"), loadNamespace("editor")]);
  return module;
});

export type { RichTextEditorProps };

export function LazyRichTextEditor(props: RichTextEditorProps) {
  const { t } = useTranslation();
  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="grid min-h-40 place-items-center rounded-md border border-border bg-surface text-muted"
        >
          {t("common:loading")}
        </div>
      }
    >
      <RichTextEditor {...props} />
    </Suspense>
  );
}
