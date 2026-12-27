import type { AiPreview, AiPrompt, AiRun } from "@3d-maker-suite/core";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { aiErrorText } from "../lib/ai.ts";
import { ApiError, api } from "../lib/api.ts";
import { Button } from "./Button.tsx";
import { Collapsible } from "./Collapsible.tsx";
import { FormDialog } from "./FormDialog.tsx";
import { FormField } from "./FormField.tsx";
import { Textarea } from "./Textarea.tsx";

/** What a run sends: the prompt on the screen, and the connection that showed it. */
export type AiPromptSend = { prompt: AiPrompt; connection: AiPreview["connection"] };

/**
 * The prompt of one AI task, shown before it goes (Step 4e). It asks the server for the preview
 * when it opens and holds `user` and `system` as editable text; nothing reaches the model until
 * **Send** hands `{ prompt, connection }` back. `initial` is an edited prompt to go on with.
 */
export function AiPromptDialog({
  open,
  title,
  request,
  initial,
  onSend,
  onClose,
}: {
  open: boolean;
  /** The task's label, from the caller's key. */
  title: string;
  request: AiRun | null;
  /** An edited prompt to go on with (the draft's **Edit prompt**), kept until the preview fills in. */
  initial?: AiPrompt;
  onSend: (v: AiPromptSend) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState<AiPreview | null>(null);
  const [user, setUser] = useState("");
  const [system, setSystem] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !request) return;
    let alive = true;
    setLoading(true);
    setError(null);
    api<AiPreview>("POST", "/api/ai/preview", request).then(
      (p) => {
        if (!alive) return;
        setPreview(p);
        // An edited prompt wins over the server's; without one, the text is what the preview says.
        setUser(initial?.user ?? p.user);
        setSystem(initial?.system ?? p.system);
        setLoading(false);
      },
      (e) => {
        if (!alive) return;
        setError(e instanceof ApiError ? (e.code ?? "unknown") : "unknown");
        setLoading(false);
      },
    );
    return () => {
      alive = false;
    };
  }, [open, request, initial]);

  const dirty = !!preview && (system !== preview.system || user !== preview.user);
  return (
    <FormDialog
      open={open}
      title={title}
      wide
      submitLabel={t("ai:prompt.send")}
      submitDisabled={loading || !!error || !user.trim()}
      error={error ? aiErrorText(error, t) : undefined}
      onSubmit={() =>
        preview && onSend({ prompt: { system, user }, connection: preview.connection })
      }
      onCancel={onClose}
    >
      <div className="grid gap-3">
        {preview && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted">
              {preview.connection.name} · {preview.connection.local ? t("ai:local") : t("ai:cloud")}
            </p>
            {dirty && (
              <Button
                variant="ghost"
                onClick={() => {
                  setUser(preview.user);
                  setSystem(preview.system);
                }}
              >
                {t("ai:prompt.reset")}
              </Button>
            )}
          </div>
        )}
        <FormField label={t("ai:prompt.text")} hint={t("ai:prompt.textHint")}>
          {(p) => (
            <Textarea {...p} size="editor" value={user} onChange={(e) => setUser(e.target.value)} />
          )}
        </FormField>
        <Collapsible
          title={t("ai:prompt.rules")}
          hint={t("ai:prompt.rulesHint")}
          className="mt-0"
          as="h3"
        >
          <Textarea
            size="xl"
            aria-label={t("ai:prompt.rules")}
            value={system}
            onChange={(e) => setSystem(e.target.value)}
          />
        </Collapsible>
      </div>
    </FormDialog>
  );
}
