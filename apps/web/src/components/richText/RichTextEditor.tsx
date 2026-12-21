import {
  type DocumentVariableGroup,
  LINK_SCHEME_SHOWN,
  type RichDoc,
  splitVariables,
} from "@3d-maker-suite/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import {
  type FormEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useBrandingUrl } from "../../lib/branding.ts";
import { cx } from "../../lib/cx.ts";
import {
  TEMPLATE_IMAGE_ACCEPT,
  templateImageUrl,
  useUploadTemplateImage,
} from "../../lib/templateImages.ts";
import { Button } from "../Button.tsx";
import { Combobox } from "../Combobox.tsx";
import { inputClass } from "../FormField.tsx";
import { toRichDoc } from "./clean.ts";
import {
  ALL_FEATURES,
  isAllowedHref,
  type RichTextFeatures,
  richTextExtensions,
} from "./extensions.ts";
import { Toolbar } from "./Toolbar.tsx";
import { createSuggestionStore, selectedVariable, type VariableItem } from "./Variable.ts";
import { variableLabel } from "./variableLabels.ts";
import "./richText.css";

/**
 * The rich-text editor of document and email templates (6.5.0 Step 7, ADR-0026): Tiptap 3 with
 * only what core's rich-text schema keeps, variables as chips. Loaded with the template editor
 * only, through `LazyRichTextEditor` (`index.tsx`).
 */

export interface RichTextEditorProps {
  value: RichDoc;
  /** Called with each change, cleaned and checked against core's schema. */
  onChange: (doc: RichDoc) => void;
  /** The document type's variables, by group (core `DOCUMENT_TYPES[type].variables`). */
  variables: readonly DocumentVariableGroup[];
  /** The text box's accessible name. */
  label: string;
  features?: RichTextFeatures;
  invalid?: boolean;
  className?: string;
}

export default function RichTextEditor({
  value,
  onChange,
  variables,
  label,
  features = ALL_FEATURES,
  invalid,
  className,
}: RichTextEditorProps) {
  const { t } = useTranslation();
  const ids = useId();
  const hintId = `${ids}-hint`;
  const textId = `${ids}-text`;
  const listId = `${ids}-variables`;
  const logoUrl = useBrandingUrl("company-logo") ?? null;
  const items = useMemo<VariableItem[]>(
    () =>
      variables.flatMap((g) =>
        g.names.map((name) => ({ name, label: variableLabel(t, name), group: g.group })),
      ),
    [variables, t],
  );

  // The extensions read these when they draw, so they never need making again.
  const live = useRef({ items, logoUrl, t, onChange });
  live.current = { items, logoUrl, t, onChange };
  const [store] = useState(createSuggestionStore);
  const [views] = useState(() => new Set<() => void>());
  const last = useRef(JSON.stringify(value));
  const [issues, setIssues] = useState<string[] | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const toolbar = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const upload = useUploadTemplateImage();

  const editor = useEditor({
    extensions: richTextExtensions({
      features,
      variables: {
        items: () => live.current.items,
        unknownLabel: (name) => live.current.t("editor:variable.unknown", { name }),
        store,
        views,
      },
      logo: {
        url: (src) => (src === "companyLogo" ? live.current.logoUrl : templateImageUrl(src)),
        label: (src) =>
          live.current.t(src === "companyLogo" ? "editor:logo.label" : "editor:image.label"),
        views,
      },
    }),
    content: value,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        id: textId,
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        "aria-describedby": hintId,
        class: "rich-text-content",
      },
      handleKeyDown: (_view, event) => {
        if (event.altKey && event.key === "F10") {
          toolbar.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: e }) => {
      const r = toRichDoc(e.getJSON());
      if (!r.ok) {
        setIssues(r.issues);
        return;
      }
      setIssues(null);
      const json = JSON.stringify(r.doc);
      if (json === last.current) return;
      last.current = json;
      live.current.onChange(r.doc);
    },
  });

  // A value from outside (a reset, another template) replaces the text; the editor's own doesn't.
  useEffect(() => {
    const json = JSON.stringify(value);
    if (json === last.current || editor.isDestroyed) return;
    last.current = json;
    editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  // New words (the language, the variables) or a new logo: the chips and the logo again.
  useEffect(() => {
    for (const redraw of views) redraw();
  }, [views, items, logoUrl]);

  // Every render: the view may mount after the first one.
  useEffect(() => {
    if (editor.isDestroyed) return;
    editor.view.dom.setAttribute("aria-invalid", invalid || issues ? "true" : "false");
  });

  const suggestion = useSyncExternalStore(store.subscribe, store.get);
  const optionId = (i: number) => `${listId}-${i}`;
  useEffect(() => {
    if (editor.isDestroyed) return;
    const dom = editor.view.dom;
    if (suggestion.open && suggestion.items.length) {
      dom.setAttribute("aria-controls", listId);
      dom.setAttribute("aria-activedescendant", optionId(suggestion.index));
    } else {
      dom.removeAttribute("aria-controls");
      dom.removeAttribute("aria-activedescendant");
    }
  });

  const selection = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      variable: selectedVariable(e),
      image: e.isActive("image")
        ? {
            width: (e.getAttributes("image").width as number | null) ?? null,
            align: (e.getAttributes("image").align as Align | null) ?? null,
          }
        : undefined,
    }),
  });

  return (
    <div
      className={cx(
        "rich-text overflow-hidden rounded-md border bg-surface",
        invalid || issues ? "border-bad" : "border-border focus-within:border-accent",
        className,
      )}
    >
      <div ref={toolbar}>
        <Toolbar
          editor={editor}
          textId={textId}
          variables={items}
          features={features}
          onLink={() => setLinkOpen(true)}
          onUploadImage={() => picker.current?.click()}
        />
      </div>
      {features.images && (
        <input
          ref={picker}
          type="file"
          accept={TEMPLATE_IMAGE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file)
              upload.mutate(file, {
                onSuccess: (src) => editor.chain().focus().insertImage(src).run(),
              });
          }}
        />
      )}
      {upload.isError && (
        <p role="alert" className="border-b border-border px-3 py-2 text-sm text-bad">
          {t("editor:image.uploadError")}
        </p>
      )}
      <p id={hintId} className="sr-only">
        {t("editor:toolbarHint")}
      </p>
      {linkOpen && (
        <LinkForm editor={editor} variables={items} onClose={() => setLinkOpen(false)} />
      )}
      {selection.variable && (
        <FallbackField
          key={`${selection.variable.name}:${selection.variable.fallback}`}
          initial={selection.variable.fallback}
          onSave={(fallback) =>
            editor
              .chain()
              .updateAttributes("variable", { fallback: fallback || null })
              .run()
          }
        />
      )}
      {selection.image !== undefined && (
        <ImageFields
          key={`${selection.image.width}:${selection.image.align}`}
          initial={selection.image}
          onSave={(attrs) => editor.chain().updateAttributes("image", attrs).run()}
        />
      )}
      <EditorContent editor={editor} />
      {issues && (
        <p role="alert" className="border-t border-border px-3 py-2 text-sm text-bad">
          {t("editor:tooLarge", { issues: issues.join(" · ") })}
        </p>
      )}
      {suggestion.open &&
        suggestion.element &&
        createPortal(
          <div
            id={listId}
            role="listbox"
            aria-label={t("editor:variable.list")}
            className="grid max-h-72 min-w-56 gap-0.5 overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-lg"
          >
            {suggestion.items.length === 0 && (
              <p className="px-2 py-1.5 text-sm text-muted">{t("editor:variable.none")}</p>
            )}
            {suggestion.items.map((item, i) => (
              <div
                key={item.name}
                id={optionId(i)}
                role="option"
                tabIndex={-1}
                aria-selected={i === suggestion.index}
                className="flex cursor-pointer items-baseline justify-between gap-3 rounded-md px-2 py-1.5 aria-selected:bg-accent-soft aria-selected:text-accent"
                // The text keeps the focus: a click picks without taking it.
                onMouseDown={(e) => {
                  e.preventDefault();
                  suggestion.pick?.(item);
                }}
              >
                <span>{item.label}</span>
                <span className="font-mono text-xs text-muted">{item.name}</span>
              </div>
            ))}
          </div>,
          suggestion.element,
        )}
    </div>
  );
}

const BAR = "flex flex-wrap items-end gap-2 border-b border-border bg-surface-2 px-2 py-2";

function LinkForm({
  editor,
  variables,
  onClose,
}: {
  editor: ReturnType<typeof useEditor>;
  /** The document's variables, by name; an address may hold one (`{{company.website}}`). */
  variables: VariableItem[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [href, setHref] = useState(
    () => (editor.getAttributes("link").href as string | undefined) ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    onClose();
    editor.commands.focus();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = href.trim();
    if (!isAllowedHref(value)) {
      setError(t("editor:link.invalid"));
      return;
    }
    // A variable the document doesn't have would be sent as written: refuse it.
    const unknown = [...value.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].find(
      (m) => !variables.some((v) => v.name === m[1]),
    );
    if (unknown) {
      setError(t("editor:link.unknown", { name: `{{${unknown[1]}}}` }));
      return;
    }
    // Nothing selected: the address goes in as its own text, a variable as its chip, linked.
    // The link is under the cursor only when the cursor is inside linked text; right after an
    // inserted link the marks at the cursor still say link, but a new Link inserts instead of
    // rewriting it (6.6.0 Step 29).
    const selection = editor.state.selection;
    const onLink = selection.empty
      ? selection.$from.textOffset > 0 &&
        selection.$from.marks().some((m) => m.type.name === "link")
      : editor.isActive("link");
    if (selection.empty && !onLink) {
      // A mail or phone link shows only the address or the number (6.6.0 Step 29); the link keeps
      // the scheme, and alone (`mailto:`) the address goes in as today.
      const shown = value.replace(LINK_SCHEME_SHOWN, "");
      editor
        .chain()
        .focus()
        .insertContent(
          splitVariables({
            type: "text",
            text: shown || value,
            marks: [{ type: "link", attrs: { href: value } }],
          }),
        )
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: value }).run();
    }
    onClose();
  };
  return (
    <form className={BAR} onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && close()}>
      <label className="grid min-w-60 flex-1 gap-1 text-sm" htmlFor={`${id}-href`}>
        {t("editor:link.address")}
        <input
          id={`${id}-href`}
          className={inputClass}
          // biome-ignore lint/a11y/noAutofocus: the form opens for this field
          autoFocus
          value={href}
          aria-invalid={error !== null}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            setHref(e.target.value);
            setError(null);
          }}
        />
      </label>
      <Button type="submit" variant="primary">
        {t("editor:link.apply")}
      </Button>
      {editor.isActive("link") && (
        <Button
          onClick={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            onClose();
          }}
        >
          {t("editor:link.remove")}
        </Button>
      )}
      <Button variant="ghost" onClick={close}>
        {t("editor:link.cancel")}
      </Button>
      <p id={`${id}-hint`} className={cx("basis-full text-sm", error ? "text-bad" : "text-muted")}>
        {error ??
          (variables.length
            ? t("editor:link.hint", { example: "{{company.website}}" })
            : t("editor:link.hintPlain"))}
      </p>
    </form>
  );
}

function FallbackField({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const [v, setV] = useState(initial);
  return (
    <div className={BAR}>
      <label className="grid min-w-48 flex-1 gap-1 text-sm" htmlFor={id}>
        {t("editor:variable.fallback")}
        <input
          id={id}
          className={inputClass}
          maxLength={60}
          value={v}
          aria-describedby={`${id}-hint`}
          onChange={(e) => setV(e.target.value)}
          onBlur={() => onSave(v.trim())}
          onKeyDown={(e) => e.key === "Enter" && onSave(v.trim())}
        />
      </label>
      <p id={`${id}-hint`} className="basis-full text-sm text-muted">
        {t("editor:variable.fallbackHint")}
      </p>
    </div>
  );
}

type Align = "left" | "center" | "right";

/** A selected image's width (mm, empty: its own size) and alignment (6.5.0 Step 10). */
function ImageFields({
  initial,
  onSave,
}: {
  initial: { width: number | null; align: Align | null };
  onSave: (attrs: { width?: number | null; align?: Align | null }) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [v, setV] = useState(initial.width == null ? "" : String(initial.width));
  const save = () => {
    const n = Number.parseFloat(v);
    onSave({ width: v.trim() && Number.isFinite(n) ? Math.min(300, Math.max(5, n)) : null });
  };
  return (
    <div className={BAR}>
      <label className="grid gap-1 text-sm" htmlFor={`${id}-align`}>
        {t("editor:image.align")}
        <Combobox
          id={`${id}-align`}
          value={initial.align ?? "left"}
          onChange={(v) => onSave({ align: v as Align })}
          options={[
            { value: "left", label: t("editor:align.left") },
            { value: "center", label: t("editor:align.center") },
            { value: "right", label: t("editor:align.right") },
          ]}
        />
      </label>
      <label className="grid w-40 gap-1 text-sm" htmlFor={id}>
        {t("editor:logo.width")}
        <input
          id={id}
          type="number"
          min={5}
          max={300}
          className={inputClass}
          value={v}
          aria-describedby={`${id}-hint`}
          onChange={(e) => setV(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => e.key === "Enter" && save()}
        />
      </label>
      <p id={`${id}-hint`} className="basis-full text-sm text-muted">
        {t("editor:logo.widthHint")}
      </p>
    </div>
  );
}
