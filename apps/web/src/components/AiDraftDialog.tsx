import type { AiPreview, AiPrompt, AiRun } from "@3d-maker-suite/core";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { aiErrorText, runAi } from "../lib/ai.ts";
import { ApiError } from "../lib/api.ts";
import { AddDialog } from "./AddDialog.tsx";
import { AiPromptDialog, type AiPromptSend } from "./AiPromptDialog.tsx";
import { Button } from "./Button.tsx";
import { Textarea } from "./Textarea.tsx";

/**
 * The draft of one AI task (Step 4e). It first shows the prompt in `AiPromptDialog`; **Send** runs
 * the task with exactly that prompt and the connection that showed it, and the answer arrives in
 * the text below. **Replace text** and **Add below** hand it back (`onApply`); nothing is saved
 * here, the page's Save bar saves the editor's text. Closing the dialog aborts the run.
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
  const [phase, setPhase] = useState<"prompt" | "draft">("prompt");
  const [sent, setSent] = useState<AiPromptSend | null>(null);
  const [initial, setInitial] = useState<AiPrompt | undefined>();
  const [text, setText] = useState("");
  const [running, setRunning] = useState(false);
  const [cut, setCut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const stop = useRef<AbortController | null>(null);

  // A new request starts from the beginning: the prompt window, no edit kept.
  useEffect(() => {
    setPhase("prompt");
    setSent(null);
    setInitial(undefined);
    setText("");
    setCut(false);
    setError(null);
  }, [request]);

  useEffect(() => {
    if (!open || phase !== "draft" || !request || !sent) return;
    const ac = new AbortController();
    stop.current = ac;
    setText("");
    setCut(false);
    setError(null);
    setRunning(true);
    let got = "";
    // The connection the person saw is the one that gets it, even if the default changed meanwhile.
    runAi(
      { ...request, prompt: sent.prompt, connectionId: sent.connection.id },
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
  }, [open, phase, request, sent, attempt]);

  if (!open || !request) return null;
  if (phase === "prompt") {
    return (
      <AiPromptDialog
        open={open}
        title={title}
        request={request}
        initial={initial}
        onSend={(v) => {
          setSent(v);
          setPhase("draft");
        }}
        onClose={onClose}
      />
    );
  }
  return (
    <AddDialog open={open} title={title} hint={t("ai:draft.check")} onClose={onClose}>
      <div className="grid gap-3">
        {sent && (
          <p className="text-sm text-muted">
            {sent.connection.name} · {sent.connection.local ? t("ai:local") : t("ai:cloud")}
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
            {aiErrorText(error, t)}
          </p>
        )}
        {cut && <p className="text-muted">{t("ai:draft.cut")}</p>}
        {/* Always in reach on a dialog longer than the screen. */}
        <div className="sticky -bottom-5 -mb-5 flex flex-wrap gap-2 bg-surface pt-1 pb-5">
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
              <Button
                onClick={() => {
                  // Back to the prompt window, with the sent prompt to go on with.
                  if (sent) setInitial(sent.prompt);
                  setPhase("prompt");
                }}
              >
                {t("ai:draft.editPrompt")}
              </Button>
            </>
          )}
          <Button onClick={onClose}>{t("common:actions.cancel")}</Button>
        </div>
      </div>
    </AddDialog>
  );
}
