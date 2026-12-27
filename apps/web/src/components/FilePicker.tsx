import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "./Button.tsx";
import { Combobox } from "./Combobox.tsx";

/**
 * The one way to add a file of a project: the label, the searchable `Combobox` and **Add** in a
 * row (the standard pick-and-add pattern). It keeps the picked path itself and clears it after
 * **Add**, and offers only the files given to it, so the caller passes the ones not added yet.
 */
export function FilePicker({
  files,
  onAdd,
  disabled,
}: {
  /** The files not added yet: the ones the picker offers. */
  files: { path: string; label: string }[];
  onAdd: (path: string) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [picked, setPicked] = useState("");
  return (
    <fieldset aria-labelledby={`${id}-label`} className="grid min-w-0 max-w-md gap-1.5">
      <label id={`${id}-label`} htmlFor={id} className="font-medium">
        {t("common:filePicker.label")}
      </label>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <Combobox
            id={id}
            options={files.map((f) => ({ value: f.path, label: f.label }))}
            value={picked}
            disabled={disabled}
            onChange={setPicked}
          />
        </div>
        <Button
          disabled={disabled || !picked}
          onClick={() => {
            onAdd(picked);
            setPicked("");
          }}
        >
          <Plus className="size-4" aria-hidden />
          {t("common:filePicker.add")}
        </Button>
      </div>
    </fieldset>
  );
}
