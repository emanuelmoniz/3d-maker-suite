import type { AiPreview, AiRun } from "@3d-maker-suite/core";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { runAi } from "../lib/ai.ts";
import { ApiError, api } from "../lib/api.ts";
import { AddDialog } from "./AddDialog.tsx";
import { Button } from "./Button.tsx";
import { Collapsible } from "./Collapsible.tsx";
import { Textarea } from "./Textarea.tsx";

/** One message per error code; anything else gets `ai:failed`. */
const ERRORS: Record<string, string> = {
  auth_required: "ai:errors.auth_required",
  rate_limited: "ai:errors.rate_limited",
  unreachable: "ai:errors.unreachable",
  api_changed: "ai:errors.api_changed",
  ai_busy: "ai:errors.ai_busy",
  ai_no_connection: "ai:errors.ai_no_connection",
  refused: "ai:errors.refused",
};

/**
 * The draft of one AI task: the answer arrives in the text as it comes, and can be edited once the
 * run ended. **Replace text** and **Add below** hand it back (`onApply`); nothing is saved here,
 * the page's Save bar saves the editor's text. Closing the dialog aborts the run.
 */
export function AiDraftDialog({
  open,
  title,
  request,
  onClose,
  onApply,
}: {
  open: boolean;
  /** The task's label, from the caller's key. */
  title: string;
  request: AiRun | null;
  onClose: () => void;
  onApply: (text: string, mode: "replace" | "append") => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [running, setRunning] = useState(false);
  const [cut, setCut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<AiPreview | null>(null);
  const [attempt, setAttempt] = useState(0);
  const stop = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open || !request) return;
    const ac = new AbortController();
    stop.current = ac;
    setText("");
    setCut(false);
    setError(null);
    setRunning(true);
    // The preview is exactly what the run sends; a failed one leaves the fold empty.
    api<AiPreview>("POST", "/api/ai/preview", request).then(setPreview, () => {});
    let got = "";
    runAi(
      request,
      (chunk) => {
        got += chunk;
        setText(got);
      },
      ac.signal,
    )
      .then((end) => {
        setRunning(false);
        setCut(end === "cut");
      })
      .catch((e) => {
        if (ac.signal.aborted) return; // Stop or close: what came stays
        setRunning(false);
        setError(e instanceof ApiError ? (e.code ?? "unknown") : "unknown");
      });
    return () => ac.abort();
  }, [open, request, attempt]);

  return (
    <AddDialog open={open} title={title} hint={t("ai:draft.check")} onClose={onClose}>
      <div className="grid gap-3">
        {preview && (
          <p className="text-sm text-muted">
            {preview.connection.name} · {preview.connection.local ? t("ai:local") : t("ai:cloud")}
          </p>
        )}
        <Textarea
          size="editor"
          aria-label={title}
          disabled={running}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {error && (
          <p role="alert" className="text-bad">
            {t(ERRORS[error] ?? "ai:failed")}
          </p>
        )}
        {cut && <p className="text-muted">{t("ai:draft.cut")}</p>}
        <Collapsible title={t("ai:draft.sent")} className="mt-0" as="h3">
          <div className="grid gap-2">
            <pre className="wrap-anywhere font-mono text-sm whitespace-pre-wrap text-muted">
              {preview?.system}
            </pre>
            <pre className="wrap-anywhere font-mono text-sm whitespace-pre-wrap text-muted">
              {preview?.user}
            </pre>
          </div>
        </Collapsible>
        {/* Always in reach on a dialog longer than the screen. */}
        <div className="sticky -bottom-5 -mb-5 flex gap-2 bg-surface pt-1 pb-5">
          {running ? (
            <Button
              onClick={() => {
                // Stop keeps what came: the abort rejects the run, and the catch keeps the text.
                stop.current?.abort();
                setRunning(false);
              }}
            >
              {t("ai:draft.stop")}
            </Button>
          ) : (
            <>
              <Button
                variant="primary"
                disabled={!text.trim()}
                onClick={() => onApply(text, "replace")}
              >
                {t("ai:draft.replace")}
              </Button>
              <Button disabled={!text.trim()} onClick={() => onApply(text, "append")}>
                {t("ai:draft.append")}
              </Button>
              <Button onClick={() => setAttempt((n) => n + 1)}>{t("ai:draft.again")}</Button>
            </>
          )}
          <Button onClick={onClose}>{t("common:actions.cancel")}</Button>
        </div>
      </div>
    </AddDialog>
  );
}
