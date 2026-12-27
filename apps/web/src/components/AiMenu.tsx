import { AI_LANGUAGES, type AiTask } from "@3d-maker-suite/core";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAiStatus } from "../lib/ai.ts";
import { Button } from "./Button.tsx";
import { Combobox } from "./Combobox.tsx";
import { FormDialog } from "./FormDialog.tsx";
import { FormField } from "./FormField.tsx";
import { Menu } from "./Menu.tsx";

/** A task the page offers: its key's label comes from the caller, never built here. */
export type AiTaskItem = { task: AiTask; label: string };

/**
 * The AI button a page shows beside its AI actions: the tasks it is given, in its order. Renders
 * nothing while AI is off or has no connection. Translate asks the language first.
 */
export function AiMenu({
  label,
  tasks,
  onPick,
}: {
  /** The button's name, translated by the page ("AI Info" on the project page). */
  label: string;
  tasks: AiTaskItem[];
  onPick: (task: AiTask, language?: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const { enabled, connections } = useAiStatus();
  const [asking, setAsking] = useState(false);
  if (!enabled || !connections.length || !tasks.length) return null;
  const names = new Intl.DisplayNames([i18n.language], { type: "language" });
  return (
    <>
      <Menu
        label={label}
        text={
          <>
            <Sparkles className="size-4" aria-hidden />
            {label}
          </>
        }
      >
        {tasks.map(({ task, label }) => (
          <Button
            key={task}
            variant="ghost"
            className="justify-start"
            onClick={() => (task === "translate" ? setAsking(true) : onPick(task))}
          >
            {label}
          </Button>
        ))}
      </Menu>
      <FormDialog
        open={asking}
        title={t("ai:tasks.translate")}
        submitLabel={t("ai:tasks.translate")}
        onSubmit={(f) => {
          setAsking(false);
          onPick("translate", String(f.get("language")));
        }}
        onCancel={() => setAsking(false)}
      >
        <FormField label={t("ai:language")}>
          {(p) => (
            <Combobox
              {...p}
              name="language"
              options={AI_LANGUAGES.map((code) => ({ value: code, label: names.of(code) ?? code }))}
            />
          )}
        </FormField>
      </FormDialog>
    </>
  );
}
