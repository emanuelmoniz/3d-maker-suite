import type { RichDoc, RichInline } from "@3d-maker-suite/core";
import { lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { loadNamespace } from "../../i18n.ts";
import { docToInline, inlineToDoc } from "./inline.ts";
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

const NO_BLOCKS = { headings: false, tables: false, images: false };

/**
 * A one-line value with variables (a details field, 6.5.0 Step 8): the same editor without
 * headings, tables or images. It keeps its own document, so a new paragraph stays where the cursor
 * is; the template gets the line, the paragraphs joined by hard breaks (`inline.ts`).
 */
export function LazyRichInlineEditor({
  value,
  onChange,
  ...rest
}: Omit<RichTextEditorProps, "value" | "onChange" | "features"> & {
  value: RichInline[];
  onChange: (value: RichInline[]) => void;
}) {
  const [doc, setDoc] = useState(() => inlineToDoc(value));
  // A value from outside (another section, a reset) starts the document again.
  const shown =
    JSON.stringify(docToInline(doc)) === JSON.stringify(value) ? doc : inlineToDoc(value);
  return (
    <LazyRichTextEditor
      {...rest}
      features={NO_BLOCKS}
      value={shown}
      onChange={(next: RichDoc) => {
        setDoc(next);
        onChange(docToInline(next));
      }}
    />
  );
}
