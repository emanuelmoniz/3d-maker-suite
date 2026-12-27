import type { AiPrompt } from "@3d-maker-suite/core";
import { Plus, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { aiLines, runAi, useAiStatus } from "../lib/ai.ts";
import { useCreateTag, useTags, useTagsEnabled } from "../lib/tags.ts";
import { AiPromptDialog, type AiPromptSend } from "./AiPromptDialog.tsx";
import { Button } from "./Button.tsx";
import { inputClass } from "./FormField.tsx";
import { IconButton } from "./IconButton.tsx";

/**
 * Controlled tag selector: toggle existing tags, or create one inline. Persisting is the caller's
 * job (`useSetTags`), so it works the same on create and edit forms, for any taggable type.
 * With a `projectId` and AI help on, **AI Tags** asks the model for names and lists them under the
 * tags; **Add** picks or makes one like the field below, **Dismiss** drops it, and the page's Save
 * saves the picks.
 */
export function TagPicker({
  value,
  onChange,
  className,
  projectId,
}: {
  value: string[];
  onChange: (tagIds: string[]) => void;
  /** E.g. `fullRow` in a `formGrid`. */
  className?: string;
  /** A saved row's id: with it and AI help on, the **AI Tags** button shows. */
  projectId?: string;
}) {
  const { t } = useTranslation();
  const tags = useTags().data ?? [];
  const create = useCreateTag();
  const [name, setName] = useState("");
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
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  const drop = (s: string) => setSuggestions((xs) => xs.filter((x) => x !== s));

  // What `add` does today, for the name field and a suggestion: pick the existing tag (same name in
  // any case), or make a new one and pick it. Nothing is saved here; the page's Save saves the picks.
  const add = (raw: string, onAdded?: () => void) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const existing = tags.find((x) => x.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      if (!value.includes(existing.id)) onChange([...value, existing.id]);
      setName("");
      onAdded?.();
      return;
    }
    create.mutate(
      { name: trimmed, color },
      {
        onSuccess: (tag) => {
          onChange([...value, tag.id]);
          setName("");
          onAdded?.();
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
    <fieldset className={className ? `grid gap-2 ${className}` : "grid gap-2"}>
      <legend className="mb-1.5 font-medium">{t("tags:picker.label")}</legend>
      {tags.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {tags.map((tag) => {
            const on = value.includes(tag.id);
            return (
              <li key={tag.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(tag.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 ${
                    on ? "border-accent bg-accent/15 font-medium" : "border-border bg-surface"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: tag.color }}
                  />
                  {tag.name}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted">{t("tags:picker.empty")}</p>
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
          {ran &&
            !busy &&
            !failed &&
            (suggestions.length ? (
              <div className="grid gap-1.5">
                <p className="font-medium">{t("ai:tags.title")}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {suggestions.map((s) => (
                    <li
                      key={s}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-surface py-1 pl-3"
                    >
                      {s}
                      <IconButton
                        label={t("ai:tags.add", { name: s })}
                        onClick={() => add(s, () => drop(s))}
                        disabled={create.isPending}
                      >
                        <Plus className="size-4" aria-hidden />
                      </IconButton>
                      <IconButton label={t("ai:tags.dismiss", { name: s })} onClick={() => drop(s)}>
                        <X className="size-4" aria-hidden />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-muted">{t("ai:tags.none")}</p>
            ))}
        </>
      )}
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={t("tags:picker.color")}
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="h-9 w-10 shrink-0 rounded-md border border-border bg-surface p-1"
        />
        <input
          aria-label={t("tags:picker.newName")}
          placeholder={t("tags:picker.newName")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          // Enter adds the tag; it must not submit the surrounding form.
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(name);
            }
          }}
          className={inputClass}
        />
        <Button
          className="shrink-0"
          onClick={() => add(name)}
          disabled={!name.trim() || create.isPending}
        >
          <Plus className="size-4" aria-hidden />
          {t("tags:picker.add")}
        </Button>
      </div>
      {create.isError && (
        <p role="alert" className="text-bad">
          {t("tags:picker.error")}
        </p>
      )}
    </fieldset>
  );
}
