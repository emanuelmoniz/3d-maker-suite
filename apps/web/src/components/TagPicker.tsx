import type { TaggableType } from "@3d-maker-suite/core";
import { Plus, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { aiLines, runAi, useAiStatus } from "../lib/ai.ts";
import { ApiError } from "../lib/api.ts";
import { cx } from "../lib/cx.ts";
import { useCreateTag, useTags, useTagsEnabled, useTagsFor } from "../lib/tags.ts";
import { AiPromptDialog, type AiPromptSend } from "./AiPromptDialog.tsx";
import { Button } from "./Button.tsx";
import { Combobox } from "./Combobox.tsx";
import { inputClass } from "./FormField.tsx";
import { IconButton } from "./IconButton.tsx";
import { TagChip } from "./TagList.tsx";

/**
 * Controlled tag editor for one taggable type: the item's own tags as pills (an **x** takes one off
 * the item), and one searchable field that finds an existing tag (**Add**), offers `Create "name"`
 * for a new one, or `Use "name" here too` for a tag not allowed here. Persisting is the caller's job
 * (`useTagEditor`), so it works the same on create and edit forms. With a `projectId` and AI on,
 * **AI Tags** asks the model for names and lists them under the row; **Add** does what the field does,
 * **Dismiss** drops it, and the page's Save saves the picks.
 */
export function TagPicker({
  type,
  value,
  onChange,
  className,
  projectId,
}: {
  /** The kind of item being edited: the field lists only the tags allowed for it. */
  type: TaggableType;
  value: string[];
  onChange: (tagIds: string[]) => void;
  /** E.g. `fullRow` in a `formGrid`. */
  className?: string;
  /** A saved row's id: with it and AI on, the **AI Tags** button shows. */
  projectId?: string;
}) {
  const { t } = useTranslation();
  const tags = useTags().data ?? [];
  const allowed = useTagsFor(type);
  const create = useCreateTag();
  // The field holds a plain name: what is typed (every keystroke), picked from the list, or kept on blur.
  const [field, setField] = useState("");
  // Bumped when an action consumes the name: the field's typed text and open list clear.
  const [reset, setReset] = useState(0);
  const [color, setColor] = useState("#3b82f6");
  const on = useTagsEnabled();
  const { enabled, connections } = useAiStatus();
  const ai = !!projectId && enabled && connections.length > 0;
  // The prompt window's request: a stable object, so its preview is fetched once per opening.
  const request = useMemo(
    () => (projectId ? { task: "projectTags" as const, projectId } : null),
    [projectId],
  );
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [ran, setRan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);

  const drop = (s: string) => setSuggestions((xs) => xs.filter((x) => x !== s));

  const lower = field.trim().toLowerCase();
  // Names compare in any case: an allowed tag, any tag, or a name nobody uses.
  const matchAllowed = lower ? allowed.find((x) => x.name.toLowerCase() === lower) : undefined;
  const matchAny = lower ? tags.find((x) => x.name.toLowerCase() === lower) : undefined;
  const creating = !!lower && !matchAny;
  const atLimit = value.length >= 50;

  // After an action: the field clears its typed text and closes its list.
  const clear = () => {
    setField("");
    setReset((n) => n + 1);
  };

  // What the row's button and a suggestion do: pick the tag (allowed, or one not allowed here —
  // the server allows it for this kind on Save), or make a new one for this kind and pick it.
  // Nothing is saved here; the page's Save saves the picks.
  const act = (raw: string, onDone?: () => void) => {
    const trimmed = raw.trim();
    if (!trimmed || atLimit) return;
    const needle = trimmed.toLowerCase();
    const match =
      allowed.find((x) => x.name.toLowerCase() === needle) ??
      tags.find((x) => x.name.toLowerCase() === needle);
    if (match) {
      if (!value.includes(match.id)) onChange([...value, match.id]);
      onDone?.();
      return;
    }
    create.mutate(
      { name: trimmed, color, entityTypes: [type] },
      {
        onSuccess: (tag) => {
          if (!value.includes(tag.id)) onChange([...value, tag.id]);
          onDone?.();
        },
      },
    );
  };

  // What **Send** in the prompt window does: close it and run the task with exactly that prompt,
  // on the connection it showed.
  const suggest = ({ prompt, connection }: AiPromptSend) => {
    setPromptOpen(false);
    setBusy(true);
    setFailed(false);
    let got = "";
    runAi({ task: "projectTags", projectId, prompt, connectionId: connection.id }, (chunk) => {
      got += chunk;
    })
      .then(() => {
        // Tags already picked are left out, compared in any case.
        const picked = new Set(
          value.map((id) => tags.find((x) => x.id === id)?.name.toLowerCase() ?? ""),
        );
        setSuggestions(aiLines(got).filter((s) => !picked.has(s.toLowerCase())));
        setRan(true);
      })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  if (!on) return null;
  return (
    <fieldset className={cx("grid min-w-0 gap-2", className)}>
      <legend className="mb-1.5 font-medium">{t("tags:picker.label")}</legend>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((id) => {
            const tag = tags.find((x) => x.id === id);
            return tag ? (
              // A long tag is cut: the item may shrink below the name's width.
              <li key={id} className="min-w-0">
                <TagChip tag={tag} onRemove={() => onChange(value.filter((v) => v !== id))} />
              </li>
            ) : null;
          })}
        </ul>
      )}
      {ai && (
        <>
          <Button className="justify-self-start" busy={busy} onClick={() => setPromptOpen(true)}>
            {/* While busy the button shows its spinner where the icon goes. */}
            {!busy && <Sparkles className="size-4" aria-hidden />}
            {t("ai:buttons.tags")}
          </Button>
          <AiPromptDialog
            open={promptOpen}
            title={t("ai:tasks.projectTags")}
            request={request}
            onSend={suggest}
            onClose={() => setPromptOpen(false)}
          />
          {failed && (
            <p role="alert" className="text-bad">
              {t("ai:failed")}
            </p>
          )}
        </>
      )}
      {/* Enter in the closed field presses the button (the open list picks its own match). */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the guard only delegates Enter to the row's button; the input keeps focus */}
      <div
        className="flex gap-2"
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.defaultPrevented) {
            e.preventDefault();
            act(field, clear);
          }
        }}
      >
        <Combobox
          free
          value={field}
          onChange={setField}
          onTyped={setField}
          resetKey={reset}
          placeholder={t("tags:picker.search")}
          aria-label={t("tags:picker.search")}
          disabled={atLimit}
          className={cx(inputClass, "min-w-0 flex-1")}
          options={allowed
            .filter((x) => !value.includes(x.id))
            .map((x) => ({ value: x.name, label: x.name, color: x.color }))}
          freeLabel={(name) => {
            const n = name.toLowerCase();
            if (allowed.some((x) => x.name.toLowerCase() === n)) return t("tags:picker.add");
            return tags.some((x) => x.name.toLowerCase() === n)
              ? t("tags:picker.useHere", { name })
              : t("tags:picker.createNamed", { name });
          }}
        />
        <input
          type="color"
          aria-label={t("tags:picker.color")}
          value={matchAllowed ? matchAllowed.color : color}
          onChange={(e) => setColor(e.target.value)}
          disabled={!!matchAllowed || atLimit}
          className="h-9 w-10 shrink-0 rounded-md border border-border bg-surface p-1"
        />
        <Button
          className="shrink-0"
          onClick={() => act(field, clear)}
          disabled={!field.trim() || create.isPending || atLimit}
        >
          <Plus className="size-4" aria-hidden />
          {creating ? t("tags:picker.create") : t("tags:picker.add")}
        </Button>
      </div>
      {ran &&
        !busy &&
        !failed &&
        (suggestions.length ? (
          <div className="grid gap-1.5">
            <p className="font-medium">{t("ai:tags.title")}</p>
            <ul className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => {
                const existing = tags.find((x) => x.name.toLowerCase() === s.toLowerCase());
                return (
                  <li key={s} className="inline-flex items-center gap-1">
                    {existing ? (
                      <TagChip tag={existing} />
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-0.5 text-xs">
                        {s}
                      </span>
                    )}
                    <IconButton
                      label={t("ai:tags.add", { name: s })}
                      onClick={() => act(s, () => drop(s))}
                      disabled={create.isPending || atLimit}
                    >
                      <Plus className="size-4" aria-hidden />
                    </IconButton>
                    <IconButton label={t("ai:tags.dismiss", { name: s })} onClick={() => drop(s)}>
                      <X className="size-4" aria-hidden />
                    </IconButton>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="text-muted">{t("ai:tags.none")}</p>
        ))}
      {create.isError && (
        <p role="alert" className="text-bad">
          {create.error instanceof ApiError && create.error.code === "duplicate_tag"
            ? t("tags:picker.taken")
            : t("tags:picker.error")}
        </p>
      )}
    </fieldset>
  );
}
